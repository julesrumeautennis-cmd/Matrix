import { z } from 'zod';
import { AgentReport } from './contracts';

export const Progress = z
  .object({
    phase: z.enum(['starting', 'voices', 'exchanges', 'complete']),
    voices: z.number().int().min(0).max(5),
    lanes: z.array(z.number().int().min(0).max(200)).length(5),
    seat: z.number().int().min(0).max(4).optional(),
  })
  .strict();
export type Progress = z.infer<typeof Progress>;
export const freshProgress = (): Progress => ({
  phase: 'starting',
  voices: 0,
  lanes: [0, 0, 0, 0, 0],
});
export const LiveState = z.discriminatedUnion('state', [
  z.object({ state: z.literal('running'), progress: Progress }),
  z.object({ state: z.literal('failed'), error: z.string().max(220) }),
  z.object({
    state: z.literal('complete'),
    progress: Progress,
    report: AgentReport,
    durationMs: z.number().nonnegative(),
  }),
]);
export type LiveState = z.infer<typeof LiveState>;
