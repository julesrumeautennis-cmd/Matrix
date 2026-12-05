import { z } from 'zod';
import { type AgentReport, type LocalProfile, situation, stream } from './contracts';
import tables from './life-tables.json';
import { agentBackground, populationGroups, type PopulationGroup } from './guided';
import { cancerHazard, cancerHorizon, includesCancer } from './cancer';
import institutions from './college-scorecard.json';

export const references = {
  mortality: 'https://www.cdc.gov/nchs/data/nvsr/nvsr75/nvsr75-05.pdf',
  marriage: 'https://www.cdc.gov/nchs/nsfg/key-statistics/m.html',
  divorce: 'https://www.bgsu.edu/ncfmr/resources/data/family-profiles/FP-25-24.html',
  school: 'https://collegescorecard.ed.gov/data/documentation/',
  clinical: 'https://eprognosis.ucsf.edu/lee.php',
  cancer: 'https://seer.cancer.gov/statistics-network/explorer/archive.html',
};
export const schools: Record<string, (typeof institutions)[number]> = Object.fromEntries(
  institutions.map((school) => [school.id, school]),
);
export function findSchools(query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return institutions
    .filter((s) => {
      const text = `${s.name} ${s.city} ${s.state} ${s.id}`.toLowerCase();
      return terms.every((term) => text.includes(term));
    })
    .slice(0, 12);
}
export function selectedTable(
  reference: LocalProfile['reference'],
  group: PopulationGroup = 'all',
) {
  const key = group === 'all' ? reference : (`${group}-${reference}` as const);
  return tables[key];
}
export function populationLabel(p: LocalProfile) {
  return (
    populationGroups[p.mortalityGroup ?? 'all'] +
    (p.reference === 'total' ? '' : ' · ' + p.reference + ' population')
  );
}
export function distribution(
  age: number,
  category: LocalProfile['reference'],
  group?: PopulationGroup,
) {
  let alive = 1;
  return selectedTable(category, group)
    .qx.slice(age)
    .map((qx, index) => {
      const survival = alive,
        mass = survival * qx;
      alive = survival * (1 - qx);
      return { age: age + index, qx, survival, mass, after: alive };
    });
}
export function quantile(curve: ReturnType<typeof distribution>, percentile: number) {
  return curve.find((row) => 1 - row.after >= percentile)!.age;
}
const marriageKnots = [18, 20, 25, 30, 35, 40];
const firstMarriage = {
  women: [0.02, 0.08, 0.34, 0.56, 0.71, 0.76],
  men: [0.01, 0.04, 0.24, 0.5, 0.66, 0.75],
};
export function marriageHazard(age: number, reference: LocalProfile['familyReference']) {
  const i = marriageKnots.findIndex((end, k) => k > 0 && age < end);
  if (reference === 'none' || age < 18 || i < 1) return 0;
  const probs = firstMarriage[reference];
  return (
    Math.log((1 - probs[i - 1]!) / (1 - probs[i]!)) / (marriageKnots[i]! - marriageKnots[i - 1]!)
  );
}
const divorceBands = [
  [25, 19.2],
  [35, 18.7],
  [45, 18.3],
  [55, 16.7],
  [65, 11.4],
  [Infinity, 6.1],
] as const;
function nextEvent(start: number, end: number, hazard: (age: number) => number, random: number) {
  let exposure = -Math.log1p(-random);
  for (let time = start; time < end;) {
    const age = Math.floor(time),
      next = Math.min(age + 1, end),
      rate = hazard(age);
    if (rate > 0 && exposure < (next - time) * rate) return time + exposure / rate;
    exposure -= (next - time) * rate;
    time = next;
  }
  return null;
}
export function history(profile: LocalProfile, seed: number, id: number) {
  const rows = distribution(profile.age, profile.reference, profile.mortalityGroup);
  const u = stream(seed, id, 1)();
  const row = rows.find((r) => u < 1 - r.after) ?? rows[rows.length - 1]!;
  // Inside a closed one-year cell, assume a constant hazard. The final interval stays open.
  const stop =
    row.age === 100 ? 100 : row.age + Math.log((1 - u) / row.survival) / Math.log1p(-row.qx);
  const marriage =
    profile.status === 'never married'
      ? nextEvent(
          profile.age,
          Math.min(stop, 40),
          (age) => marriageHazard(age, profile.familyReference),
          stream(seed, id, 2)(),
        )
      : null;
  const alreadyMarried = profile.status === 'married';
  const start = alreadyMarried ? profile.age : marriage;
  const divorce =
    start === null
      ? null
      : nextEvent(
          start,
          stop,
          (age) => divorceBands.find(([hi]) => age < hi)![1] / 1000,
          stream(seed, id, 4)(),
        );
  const firstCancer = includesCancer(profile)
    ? nextEvent(
        profile.age,
        Math.min(cancerHorizon, stop),
        (age) => cancerHazard(profile.reference, age),
        stream(seed, id, 6)(),
      )
    : null;
  return {
    id,
    firstCancer,
    deathAge: row.age,
    marriage,
    divorce,
    secondAge: Math.min(
      row.age,
      profile.age + situation(seed, id, agentBackground(profile.guided)).gap,
    ),
  };
}
export function candidateSeats(p: LocalProfile) {
  return p.people.flatMap((v, i) =>
    v.candidate &&
    v.influence === 'current' &&
    v.age !== null &&
    v.age >= 18 &&
    ['friend', 'best friend', 'partner', 'colleague', 'other'].includes(v.role)
      ? [i]
      : [],
  );
}
export function lifeHistories(p: LocalProfile, report: AgentReport) {
  const candidates = candidateSeats(p);
  return report.worlds.map((world) => {
    const h = history(p, report.seed, world.id);
    let partner: string | null = null;
    if (h.marriage !== null) {
      const draw = [
        { label: 'Someone new', weight: 2 },
        ...candidates.map((i) => {
          const turn = world.turns[i]!;
          const weight =
            1 + Number(turn.offer === 0) + Number(h.secondAge <= h.marriage! && turn.reply === 0);
          return { label: p.people[i]!.name, weight };
        }),
      ];
      let ticket = stream(report.seed, h.id, 5)() * draw.reduce((a, b) => a + b.weight, 0);
      partner = draw.find((item) => (ticket -= item.weight) < 0)!.label;
    }
    return { ...h, partner, turns: world.turns };
  });
}
export const clinicalQuestions = {
  lowerBmi: 'BMI below 25 kg/m²',
  diabetes: 'Diabetes diagnosed by a clinician',
  cancer: 'Cancer, excluding minor skin cancers',
  lung: 'Chronic lung disease that limits usual activities',
  heart: 'Congestive heart failure',
  smoke: 'Currently smokes cigarettes',
  bathing: 'Difficulty bathing or showering without help',
  money: 'Difficulty managing money without help',
  walking: 'Difficulty walking several blocks',
  pushing: 'Difficulty pulling or pushing large objects',
};
export const Clinical = z
  .object({
    communityUS: z.literal(true),
    sex: z.enum(['female', 'male']),
    lowerBmi: z.boolean(),
    diabetes: z.boolean(),
    cancer: z.boolean(),
    lung: z.boolean(),
    heart: z.boolean(),
    smoke: z.boolean(),
    bathing: z.boolean(),
    money: z.boolean(),
    walking: z.boolean(),
    pushing: z.boolean(),
  })
  .strict();
export type Clinical = z.infer<typeof Clinical>;
export function leeIndex(age: number, answers?: Clinical) {
  if (age < 50 || !answers) return null;
  const points =
    (age < 60 ? 0 : age < 85 ? Math.floor((age - 60) / 5) + 1 : 7) +
    (answers.sex === 'male' ? 2 : 0) +
    Number(answers.lowerBmi) +
    Number(answers.diabetes) +
    Number(answers.pushing) +
    2 *
      [
        answers.cancer,
        answers.lung,
        answers.heart,
        answers.smoke,
        answers.bathing,
        answers.money,
        answers.walking,
      ].filter(Boolean).length;
  return {
    points,
    fourYearRisk: points <= 5 ? 'less than 4%' : points <= 9 ? '15%' : points <= 13 ? '42%' : '64%',
  };
}
export const ageLabel = (age: number) => (age === 100 ? '100+' : String(age));
