import { z } from 'zod';
import {
  cancerHorizon,
  firstCancerRisk,
  includesCancer,
} from '../../../../packages/shared/src/matrice/cancer';
import {
  AgentReport,
  edition,
  LocalProfile,
} from '../../../../packages/shared/src/matrice/contracts';
import {
  Clinical,
  distribution,
  leeIndex,
  lifeHistories,
  references,
  schools,
} from '../../../../packages/shared/src/matrice/evidence';
const jobLink = z
  .string()
  .regex(/^https:\/\/github\.com\/julesrumeautennis-cmd\/matrice-simulator\/actions\/runs\/\d+$/);
export const Saved = z
  .object({
    edition: z.literal(edition),
    fictionalExample: z.literal(true).optional(),
    profile: LocalProfile,
    clinical: Clinical.optional(),
    agents: AgentReport,
    url: jobLink,
    elapsedMs: z.number().nonnegative(),
    finishedAt: z.string().datetime(),
  })
  .refine(
    (d) => !(d.profile.firstCancer && d.clinical?.cancer),
    'A first-diagnosis scenario requires no prior invasive cancer.',
  );
export type Saved = z.infer<typeof Saved>;
export function exportReport(saved: Saved) {
  const lives = lifeHistories(saved.profile, saved.agents),
    rows = distribution(saved.profile.age, saved.profile.reference);
  return {
    ...saved,
    sources: references,
    schoolBenchmark: schools[saved.profile.school] ?? null,
    curve: rows.map((r) => ({
      ...r,
      label: r.age === 100 ? '100+' : String(r.age),
      sampleCount: lives.filter((l) => l.deathAge === r.age).length,
    })),
    ...(includesCancer(saved.profile)
      ? {
          cancerObservation: {
            throughBirthday: cancerHorizon,
            populationProbability: firstCancerRisk(saved.profile.reference, saved.profile.age),
            simulatedDiagnoses: lives.filter((l) => l.firstCancer !== null).length,
            source: references.cancer,
            sourceYears: '2019, 2021–2022',
          },
        }
      : {}),
    trajectories: lives.map(
      ({ id, deathAge, marriage, divorce, partner, secondAge, firstCancer }) => ({
        id,
        ageAtDeath: deathAge === 100 ? '100+' : deathAge,
        firstMarriageAge: marriage === null ? null : Math.floor(marriage),
        divorceAge: divorce === null ? null : Math.floor(divorce),
        scenarioPartner: partner,
        secondSceneAge: secondAge,
        ...(includesCancer(saved.profile)
          ? { firstCancerAge: firstCancer === null ? null : Math.floor(firstCancer) }
          : {}),
      }),
    ),
    clinicalIndex: leeIndex(saved.profile.age, saved.clinical),
  };
}
export const Pending = z.object({
  ticket: z.string().uuid(),
  id: z.number().int().positive().optional(),
  url: jobLink.optional(),
  seed: z.number().int().nonnegative(),
  profile: LocalProfile,
  clinical: Clinical.optional(),
  started: z.number().positive(),
});
export type Pending = z.infer<typeof Pending>;
export const JobState = z.object({
  ticket: z.string().uuid(),
  id: z.number().int().positive().optional(),
  url: jobLink.optional(),
  state: z.enum(['queued', 'running', 'failed', 'complete']),
  error: z.string().optional(),
  report: AgentReport.optional(),
  durationMs: z.number().nonnegative().optional(),
});
export async function requestJob(url: string, code: string, params: RequestInit = {}) {
  const r = await fetch(url, {
    ...params,
    headers: {
      'Content-Type': 'application/json',
      ...(code ? { Authorization: 'Bearer ' + code } : {}),
      ...params.headers,
    },
  });
  const d = await r.json();
  if (!r.ok) throw Error(typeof d.error === 'string' ? d.error : 'The server is unavailable.');
  return JobState.parse(d);
}
