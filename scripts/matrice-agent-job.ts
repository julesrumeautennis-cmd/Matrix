import { writeFile } from 'node:fs/promises';
import {
  SocialInput,
  socialInput,
  syntheticProfile,
} from '../packages/shared/src/matrice/contracts';
import { runAgents } from '../packages/sim/src/matrice/agents';

const payload = process.env.MATRICE_INPUT;
const input = payload
  ? SocialInput.parse(JSON.parse(payload))
  : socialInput(syntheticProfile, 240412);
const result = await runAgents(input);
await writeFile('agent-report.json', JSON.stringify(result), { mode: 0o600 });
const decisions = result.worlds.flatMap((w) =>
  w.turns.flatMap((t) => [t.offerSource, t.replySource]),
);
console.log(
  JSON.stringify({
    model: result.model,
    lives: result.size,
    modelTurns: decisions.filter((s) => s === 'model').length,
    fallbackTurns: decisions.filter((s) => s === 'fallback').length,
    ...result.usage,
  }),
);
