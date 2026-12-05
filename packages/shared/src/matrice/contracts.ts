import { z } from 'zod';
import { makeRng } from '../rng';
import { agentBackground, Background, Guided, personalScenes, PopulationGroup } from './guided';

export const edition = 'US-2024.v1' as const;
export const modelId = 'Qwen/Qwen2.5-1.5B-Instruct-GGUF';
export const revision = '91cad51170dc346986eccefdc2dd33a9da36ead9';
export const categories = [
  'friend',
  'best friend',
  'partner',
  'parent',
  'sibling',
  'child',
  'mentor',
  'colleague',
  'other',
] as const;
const short = z.string().trim().max(240);
export const Card = z
  .object({
    role: z.enum(categories),
    influence: z.enum(['current', 'remembered']),
    note: z.string().trim().max(600),
    style: short,
  })
  .strict();
export const SocialInput = z
  .object({
    version: z.literal(1),
    seed: z.number().int().min(0).max(0xffffffff),
    size: z.literal(100),
    context: short,
    cards: z.array(Card).length(5),
    background: Background.optional(),
  })
  .strict();
export type SocialInput = z.infer<typeof SocialInput>;
export const LocalPerson = Card.extend({
  name: z.string().trim().min(1).max(64),
  age: z.number().int().min(0).max(110).nullable(),
  candidate: z.boolean(),
});
export const LocalProfile = z
  .object({
    age: z.number().int().min(18).max(99),
    reference: z.enum(['total', 'female', 'male']),
    mortalityGroup: PopulationGroup.optional(),
    guided: Guided.optional(),
    familyReference: z.enum(['none', 'women', 'men']),
    firstCancer: z.boolean().optional(),
    status: z.enum(['never married', 'married', 'previously married']),
    school: z.union([z.literal(''), z.string().regex(/^\d{6,10}$/)]),
    context: short,
    people: z.array(LocalPerson).length(5),
  })
  .strict()
  .refine(
    (p) => new Set(p.people.map((x) => x.name.trim().toLowerCase())).size === 5,
    'Give each person a distinct label.',
  );
export type LocalProfile = z.infer<typeof LocalProfile>;
export type LocalPerson = z.infer<typeof LocalPerson>;
export function socialInput(p: LocalProfile, seed: number): SocialInput {
  const background = agentBackground(p.guided);
  return SocialInput.parse({
    version: 1,
    size: 100,
    seed,
    context: p.context,
    ...(background ? { background } : {}),
    cards: p.people.map(({ role, influence, note, style }) => ({ role, influence, note, style })),
  });
}
export const Source = z.enum(['model', 'fallback']);
export const Choice = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export type Choice = z.infer<typeof Choice>;
const line = z.string().trim().min(1).max(180);
export const Lines = z
  .object({ offer: z.array(line).length(3), reply: z.array(line).length(3) })
  .strict();
export type Lines = z.infer<typeof Lines>;
const Turn = z
  .object({ offer: Choice, reply: Choice, offerSource: Source, replySource: Source })
  .strict();
export const AgentReport = z
  .object({
    version: z.literal(1),
    model: z.literal(modelId),
    revision: z.literal(revision),
    seed: SocialInput.shape.seed,
    size: z.literal(100),
    voices: z.array(Lines.extend({ source: Source })).length(5),
    worlds: z
      .array(
        z.object({ id: z.number().int().min(1).max(100), turns: z.array(Turn).length(5) }).strict(),
      )
      .length(100),
    usage: z
      .object({
        calls: z.number().int().nonnegative(),
        retries: z.number().int().nonnegative(),
        inputTokens: z.number().int().nonnegative(),
        outputTokens: z.number().int().nonnegative(),
        inferenceMs: z.number().int().nonnegative(),
      })
      .strict(),
  })
  .strict()
  .refine(
    (r) => r.worlds.every((v, i) => v.id === i + 1),
    'Expected each life ID exactly once, in order.',
  );
export type AgentReport = z.infer<typeof AgentReport>;
export const scenes = [
  'An invitation arrives on a work night.',
  'An old friend is moving away.',
  'A promised call is missed.',
  'A celebration clashes with a deadline.',
  'An interview means travelling.',
  'A weekly gathering loses its host.',
  'A shared project is running late.',
  'Someone asks for help settling into a new city.',
];
export const developments = [
  'A date has opened up.',
  'Plans have changed at short notice.',
  'The original plan is possible again.',
  'There is only time for a short conversation.',
];
export function stream(seed: number, id: number, domain: number) {
  return makeRng((seed ^ Math.imul(id, 0x9e3779b1) ^ Math.imul(domain, 0x85ebca6b)) >>> 0);
}
export function situation(seed: number, id: number, background?: Background) {
  const rng = stream(seed, id, 3);
  const base = scenes[Math.floor(rng() * scenes.length)]!;
  const alternatives = background ? personalScenes(background) : [];
  const contextual = stream(seed, id, 30);
  const scene =
    alternatives.length && contextual() < 0.65
      ? alternatives[Math.floor(contextual() * alternatives.length)]!
      : base;
  return {
    scene,
    development: developments[Math.floor(rng() * developments.length)]!,
    rotation: 1 + Math.floor(rng() * 4),
    gap: 1 + Math.floor(rng() * 6),
    pressure: rng() < 0.5 ? 'time is tight' : 'time is available',
  };
}
export function peerOf(seat: number, rotation: number) {
  return (seat + rotation) % 5;
}
export const syntheticProfile: LocalProfile = {
  age: 24,
  reference: 'total',
  familyReference: 'women',
  firstCancer: true,
  status: 'never married',
  school: '144740',
  context:
    'An international student in Chicago balancing design school, weekly runs and a first job.',
  people: [
    {
      name: 'Camille',
      age: 25,
      role: 'friend',
      note: 'Organizes Sunday dinners and prefers concrete plans.',
      candidate: true,
    },
    {
      name: 'Jo',
      age: 54,
      role: 'parent',
      note: 'Offers practical help and checks in after big changes.',
      candidate: false,
    },
    {
      name: 'Alex',
      age: 27,
      role: 'sibling',
      note: 'Competitive, playful and likes to improvise.',
      candidate: false,
    },
    {
      name: 'Morgan',
      age: 49,
      role: 'mentor',
      note: 'A former teacher remembered for encouraging a second attempt.',
      candidate: false,
    },
    {
      name: 'Robin',
      age: 24,
      role: 'colleague',
      note: 'Thinks aloud and asks friends to set boundaries.',
      candidate: false,
    },
  ].map((v, i) => ({
    ...v,
    role: categories.find((x) => x === v.role)!,
    style: '',
    influence: i === 3 ? 'remembered' : 'current',
  })),
};
