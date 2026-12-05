import { z } from 'zod';
import majors from './majors.json';

export const activities = [
  'Studying',
  'Working',
  'Studying and working',
  'Looking for work',
  'Caregiving',
  'Retired',
  'Other',
] as const;
export const degrees = [
  'Secondary school',
  'Trade or certificate',
  'Associate degree',
  'Bachelor’s degree',
  'Master’s degree',
  'Doctoral or professional degree',
] as const;
export const birthRegions = [
  'Africa',
  'Asia',
  'Europe',
  'Latin America and the Caribbean',
  'Northern America',
  'Oceania',
] as const;
export const childhoodHouseholds = [
  'One parent or guardian',
  'Two parents or guardians',
  'Multiple households',
  'Extended family',
  'Another arrangement',
] as const;
export const households = [
  'Alone',
  'With family',
  'With a partner',
  'With roommates',
  'In student housing',
  'Other arrangement',
] as const;
export const datingOptions = [
  'Never been in a relationship',
  'Previously in a relationship',
  'Currently in a relationship',
] as const;
export const priorities = [
  'Career',
  'Education',
  'Family',
  'Relationships',
  'Health',
  'Exploring something new',
] as const;
export const supportOptions = ['Rarely', 'Sometimes', 'Usually'] as const;
export const populationGroups = {
  all: 'All US residents',
  hispanic: 'Hispanic, any race',
  aian: 'American Indian or Alaska Native, non-Hispanic',
  asian: 'Asian, non-Hispanic',
  black: 'Black, non-Hispanic',
  white: 'White, non-Hispanic',
} as const;
export const PopulationGroup = z.enum(['all', 'hispanic', 'aian', 'asian', 'black', 'white']);
export type PopulationGroup = z.infer<typeof PopulationGroup>;
export const majorNames = Object.keys(majors);
export function majorBenchmark(name?: string) {
  return name && Object.hasOwn(majors, name) ? majors[name as keyof typeof majors] : null;
}

export const Background = z
  .object({
    activity: z.enum(activities).optional(),
    degree: z.enum(degrees).optional(),
    major: z
      .string()
      .max(80)
      .refine((v) => !!majorBenchmark(v))
      .optional(),
    internationalStudent: z.boolean().optional(),
    workHours: z.number().int().min(0).max(168).optional(),
    household: z.enum(households).optional(),
    grewUpWith: z.enum(childhoodHouseholds).optional(),
    dating: z.enum(datingOptions).optional(),
    closeFriends: z.number().int().min(0).max(999).optional(),
    happiness: z.number().int().min(0).max(10).optional(),
    support: z.enum(supportOptions).optional(),
    priority: z.enum(priorities).optional(),
  })
  .strict();
export type Background = z.infer<typeof Background>;
export const Guided = Background.extend({
  residence: z.enum(['United States', 'Outside the US']).optional(),
  birthRegion: z.enum(birthRegions).optional(),
  sugaryDrinks: z.number().int().min(0).max(50).optional(),
  sleepHours: z.number().min(0).max(24).optional(),
  activityMinutes: z.number().int().min(0).max(10080).optional(),
  strengthDays: z.number().int().min(0).max(7).optional(),
}).strict();
export type Guided = z.infer<typeof Guided>;

export function agentBackground(guided?: Guided): Background | undefined {
  if (!guided) return undefined;
  const selected = Background.strip().parse(guided);
  return Object.values(selected).some((v) => v !== undefined) ? selected : undefined;
}
export function personalScenes(b: Background) {
  const lines: string[] = [];
  if (b.activity?.includes('Studying'))
    lines.push(
      b.major
        ? 'A group project in ' + b.major + ' conflicts with an evening invitation.'
        : 'A study group needs to meet on your only free evening.',
    );
  if (b.internationalStudent)
    lines.push('A call with someone back home overlaps with a campus event.');
  if (b.activity === 'Working' || b.activity === 'Studying and working')
    lines.push('A work shift changes just before a plan with friends.');
  if (b.activity === 'Looking for work')
    lines.push('A job interview comes up on the day you promised to help someone.');
  if (b.activity === 'Caregiving') lines.push('A care commitment changes the time you can meet.');
  if (b.activity === 'Retired') lines.push('A community group is looking for a regular volunteer.');
  if (b.dating === 'Currently in a relationship')
    lines.push('A partner and a close friend have planned something for the same evening.');
  if (b.dating === 'Previously in a relationship')
    lines.push('A friend offers an introduction after an earlier relationship.');
  if (b.dating === 'Never been in a relationship')
    lines.push('A friend asks whether you would like an introduction.');
  if (b.household === 'Alone') lines.push('A neighbor invites you to share a meal.');
  if (b.closeFriends !== undefined)
    lines.push(
      b.closeFriends <= 1
        ? 'Someone you would like to know better invites you to meet.'
        : 'Two people in your circle need your time on the same day.',
    );
  if (b.happiness !== undefined)
    lines.push(
      b.happiness <= 3
        ? 'A friend offers to keep you company on a difficult afternoon.'
        : b.happiness >= 7
          ? 'You want to share a good moment with someone close.'
          : 'Someone close asks how you are feeling and offers to listen.',
    );
  if (b.support === 'Usually')
    lines.push('Someone you count on offers a hand with a difficult week.');
  if (b.support === 'Rarely')
    lines.push('You consider asking a new acquaintance for help with an errand.');
  if (b.workHours !== undefined && b.workHours >= 35)
    lines.push('A full workweek leaves one free evening for two invitations.');
  if (b.grewUpWith) lines.push('A person who knew you growing up wants to reconnect.');
  if (b.priority)
    lines.push(
      'An opportunity related to ' +
        b.priority.toLowerCase() +
        ' competes with an earlier promise.',
    );
  return lines;
}
export const profileSources = {
  major: 'https://www.newyorkfed.org/research/college-labor-market#--:explore:outcomes-by-major',
  friendship:
    'https://www.pewresearch.org/short-reads/2023/10/12/what-does-friendship-look-like-in-america/',
  wellbeing:
    'https://www.ons.gov.uk/peoplepopulationandcommunity/wellbeing/methodologies/personalwellbeingfrequentlyaskedquestions',
  activity: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html',
  sleep: 'https://www.cdc.gov/sleep/about/',
  drinks: 'https://www.cdc.gov/nchs/products/databriefs/db270.htm',
};
export function profileComparisons(g: Guided | undefined, age: number) {
  if (!g) return [];
  const rows: { label: string; detail: string; source: string }[] = [];
  const wage = majorBenchmark(g.major);
  if (wage) {
    const money = (n: number) => '$' + n.toLocaleString('en-US');
    rows.push({
      label: g.major + ' · early-career earnings',
      detail:
        money(wage.early) +
        ' median annual wage at ages 22–27 and ' +
        money(wage.mid) +
        ' at ages 35–45. US full-time workers with a bachelor’s degree only, outside school, 2024 ACS. This is a field-of-study comparison.',
      source: profileSources.major,
    });
    rows.push({
      label: 'Employment among graduates in this field',
      detail:
        wage.unemployment +
        '% of graduates in the labor force were unemployed. Among employed graduates, ' +
        wage.underemployment +
        '% held jobs that typically do not require a degree. The US samples cover ages 22–27 with a bachelor’s degree or higher, outside school, in 2024.',
      source: profileSources.major,
    });
  }
  if (g.closeFriends !== undefined) {
    const share = g.closeFriends === 0 ? 8 : g.closeFriends <= 4 ? 53 : 38;
    const group =
      g.closeFriends === 0
        ? 'no close friends'
        : g.closeFriends <= 4
          ? 'one to four close friends'
          : 'five or more close friends';
    rows.push({
      label: 'Your social circle',
      detail:
        'You reported ' +
        g.closeFriends +
        '. In Pew’s 2023 US adult survey, ' +
        share +
        '% reported ' +
        group +
        '. This is a comparison of survey answers.',
      source: profileSources.friendship,
    });
  }
  if (g.happiness !== undefined)
    rows.push({
      label: 'Well-being today',
      detail:
        'Your own rating today was ' +
        g.happiness +
        '/10. It informs the social scenes. ONS uses a related 0–10 question about yesterday, so a national percentile is unavailable for this answer.',
      source: profileSources.wellbeing,
    });
  if (g.activityMinutes !== undefined || g.strengthDays !== undefined)
    rows.push({
      label: 'Weekly activity',
      detail:
        [
          g.activityMinutes === undefined ? '' : g.activityMinutes + ' moderate-equivalent minutes',
          g.strengthDays === undefined ? '' : g.strengthDays + ' strength days',
        ]
          .filter(Boolean)
          .join(' and ') +
        '. The CDC adult guideline includes at least 150 moderate-equivalent minutes and two days of muscle strengthening per week.',
      source: profileSources.activity,
    });
  if (g.sleepHours !== undefined)
    rows.push({
      label: 'Usual sleep',
      detail:
        g.sleepHours +
        ' hours a night reported. The CDC reference for your age is ' +
        (age <= 60 ? 'at least 7 hours' : age <= 64 ? '7–9 hours' : '7–8 hours') +
        ' per night.',
      source: profileSources.sleep,
    });
  if (g.sugaryDrinks !== undefined && age >= 20)
    rows.push({
      label: 'Sugary drinks yesterday',
      detail:
        'You reported ' +
        g.sugaryDrinks +
        '. In the 2011–14 US NHANES dietary recall, 49.3% of adults aged 20 and older had at least one sugar-sweetened drink on the surveyed day.',
      source: profileSources.drinks,
    });
  const publishers: Record<string, string> = {
    [profileSources.major]: 'Federal Reserve Bank of New York',
    [profileSources.friendship]: 'Pew Research Center',
    [profileSources.wellbeing]: 'Office for National Statistics',
    [profileSources.activity]: 'CDC activity guidelines',
    [profileSources.sleep]: 'CDC sleep reference',
    [profileSources.drinks]: 'NCHS dietary survey',
  };
  return rows.map((row) => ({ ...row, publisher: publishers[row.source]! }));
}
