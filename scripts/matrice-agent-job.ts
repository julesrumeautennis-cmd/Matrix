import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import {
  SocialInput,
  socialInput,
  syntheticProfile,
  AgentReport,
} from '../packages/shared/src/matrice/contracts';
import { combine, createVoices, playBatch } from '../packages/sim/src/matrice/agents';
const input = process.env.MATRICE_INPUT
  ? SocialInput.parse(JSON.parse(process.env.MATRICE_INPUT))
  : socialInput(syntheticProfile, 240412);
const fields = AgentReport.innerType().shape;
const voiceFile = z
  .object({ seed: fields.seed, voices: fields.voices, usage: fields.usage })
  .strict();
const batchFile = z
  .object({
    seed: fields.seed,
    worlds: z.array(fields.worlds.element).length(20),
    usage: fields.usage,
  })
  .strict();
const load = async (name: string) => JSON.parse(await readFile(name, 'utf8')) as unknown;
const save = async (file: string, value: unknown) =>
  writeFile(file, JSON.stringify(value), { mode: 0o600 });
const stage = process.argv[2];
if (stage === 'voices') {
  const cast = await createVoices(input);
  await save('matrice-voices.json', cast);
  console.log(
    'Voice sets accepted:',
    cast.voices.filter((v) => v.source === 'model').length,
    'of 5',
  );
} else {
  const cast = voiceFile.parse(await load('matrice-voices.json'));
  if (cast.seed !== input.seed) throw Error('Voice sets belong to another run.');
  if (stage === 'batch') {
    const offset = Number(process.argv[3]);
    const batch = await playBatch(input, cast.voices, offset);
    await save(`matrice-batch-${offset}.json`, batch);
    console.log('Completed lives', offset + 1, 'through', offset + 20, JSON.stringify(batch.usage));
  } else if (stage === 'report') {
    const batches = await Promise.all(
      [0, 20, 40, 60, 80].map(async (offset) =>
        batchFile.parse(await load(`matrice-batch-${offset}.json`)),
      ),
    );
    const report = combine(input, cast, batches);
    await save('agent-report.json', report);
    const turns = report.worlds.flatMap((w) =>
      w.turns.flatMap((t) => [t.offerSource, t.replySource]),
    );
    console.log(
      JSON.stringify({
        model: report.model,
        lives: report.size,
        modelTurns: turns.filter((t) => t === 'model').length,
        fallbackTurns: turns.filter((t) => t === 'fallback').length,
        ...report.usage,
      }),
    );
  } else throw Error('Unknown agent stage.');
}
