import { z } from 'zod';
import { profileComparisons, profileSources } from '../../../../packages/shared/src/matrice/guided';
import { populationLabel, selectedTable } from '../../../../packages/shared/src/matrice/evidence';
import { LiveState } from '../../../../packages/shared/src/matrice/live';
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
    url: jobLink.optional(),
    provider: z.literal('vercel-sandbox').optional(),
    receipt: z
      .string()
      .regex(/^[a-f0-9]{12}$/)
      .optional(),
    elapsedMs: z.number().nonnegative(),
    finishedAt: z.string().datetime(),
  })
  .refine((d) => Boolean(d.url || (d.provider && d.receipt)), 'An execution receipt is required.')
  .refine(
    (d) => !(d.profile.firstCancer && d.clinical?.cancer),
    'A first-diagnosis scenario requires no prior invasive cancer.',
  );
export type Saved = z.infer<typeof Saved>;
export function exportReport(saved: Saved) {
  const lives = lifeHistories(saved.profile, saved.agents),
    rows = distribution(saved.profile.age, saved.profile.reference, saved.profile.mortalityGroup);
  return {
    ...saved,
    sources: { ...references, ...profileSources },
    populationReference: {
      label: populationLabel(saved.profile),
      source: selectedTable(saved.profile.reference, saved.profile.mortalityGroup).source,
    },
    profileComparisons: profileComparisons(saved.profile.guided, saved.profile.age),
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
  acknowledged: z.boolean().optional(),
  seed: z.number().int().nonnegative(),
  profile: LocalProfile,
  clinical: Clinical.optional(),
  started: z.number().positive(),
});
export type Pending = z.infer<typeof Pending>;
export const JobState = LiveState.and(
  z.object({
    provider: z.literal('vercel-sandbox'),
    receipt: z.string().regex(/^[a-f0-9]{12}$/),
  }),
);
export class JobError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function requestJob(ticket: string, params: RequestInit = {}) {
  const r = await fetch('/api/lab', {
    ...params,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + ticket,
      ...params.headers,
    },
  });
  const d = await r.json().catch(() => {
    throw new JobError('The run service is temporarily unavailable. Retry the same run.', r.status);
  });
  if (!r.ok)
    throw new JobError(
      typeof d.error === 'string' ? d.error : 'The server is unavailable.',
      r.status,
    );
  return JobState.parse(d);
}
