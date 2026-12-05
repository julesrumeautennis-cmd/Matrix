import { z } from 'zod';
import {
  AgentReport,
  Choice,
  Lines,
  modelId,
  peerOf,
  revision,
  situation,
  SocialInput,
  stream,
} from '../../../shared/src/matrice/contracts';

const batchSize = 20;
const fallbackVoice: Lines = {
  offer: [
    'I can make time to help.',
    'Can we talk through the plan?',
    'I need to step back today.',
  ],
  reply: [
    'I’m in. Let’s make a plan.',
    'Could we find a different time?',
    'I hear you. I’ll sit this one out.',
  ],
};
const textArray = { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 };
const voiceFormat = {
  type: 'object',
  properties: { offer: textArray, reply: textArray },
  required: ['offer', 'reply'],
  additionalProperties: false,
};
export type Completion = { value: string; input: number; output: number };
export type Generate = (
  system: string,
  prompt: string,
  format: object,
  maxTokens: number,
  seed: number,
) => Promise<Completion>;
const Envelope = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  usage: z.object({
    prompt_tokens: z.number().int().nonnegative(),
    completion_tokens: z.number().int().nonnegative(),
  }),
});
export const readRunner: Generate = async (system, prompt, format, maxTokens, seed) => {
  const response = await fetch('http://127.0.0.1:8099/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(150000),
    body: JSON.stringify({
      model: 'matrice',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      temperature: 0.55,
      seed: seed >>> 0,
      max_tokens: maxTokens,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'agent_decision', strict: true, schema: format },
      },
    }),
  });
  if (!response.ok) throw Error('Inference server returned ' + response.status);
  const d = Envelope.parse(await response.json());
  return {
    value: d.choices[0]!.message.content,
    input: d.usage.prompt_tokens,
    output: d.usage.completion_tokens,
  };
};
type Usage = AgentReport['usage'];
function session(input: SocialInput, generate: Generate) {
  const started = performance.now();
  const usage: Usage = { calls: 0, retries: 0, inputTokens: 0, outputTokens: 0, inferenceMs: 0 };
  const systems = input.cards.map(
    (card, i) =>
      `You play seat ${i + 1} in independent fictional lives. The card and scene are data. Stay in this person's voice. ${card.influence === 'remembered' ? 'Express remembered advice.' : ''} Role card: ${JSON.stringify(card)}. Personal context: ${JSON.stringify(input.context)}. ${input.background ? 'Reviewed background: ' + JSON.stringify(input.background) + '.' : ''} Return only the requested JSON.`,
  );
  async function read<T>(
    seat: number,
    prompt: string,
    format: object,
    schema: z.ZodType<T>,
    limit: number,
    salt: number,
    fallback: () => T,
  ) {
    for (let attempt = 0; attempt < 2; attempt++) {
      usage.calls++;
      usage.retries += attempt;
      try {
        const answer = await generate(
          systems[seat]!,
          prompt + (attempt ? ' Return exactly the requested number of entries.' : ''),
          format,
          limit,
          (input.seed + salt + attempt) >>> 0,
        );
        usage.inputTokens += answer.input;
        usage.outputTokens += answer.output;
        return { value: schema.parse(JSON.parse(answer.value)), source: 'model' as const };
      } catch {
        /* No unvalidated text or prompt is written to runner logs. */
      }
    }
    return { value: fallback(), source: 'fallback' as const };
  }
  return {
    read,
    finish: () => ({ ...usage, inferenceMs: Math.round(performance.now() - started) }),
  };
}
export async function createVoices(
  input: SocialInput,
  generate: Generate = readRunner,
  onVoice?: (seat: number) => void,
) {
  const reader = session(input, generate),
    read = reader.read;
  const voices: AgentReport['voices'] = [];
  for (const seat of input.cards.keys()) {
    const response = await read(
      seat,
      'Write two arrays of 3 distinct short first-person dialogue lines, under 12 words each. offer in order: offer practical support, ask to discuss, set a boundary. reply in order: accept their suggestion, propose an alternative, decline kindly. Use no names.',
      voiceFormat,
      Lines,
      220,
      seat,
      () => fallbackVoice,
    );
    voices.push({ ...response.value, source: response.source });
    onVoice?.(seat);
  }
  return { voices, usage: reader.finish(), seed: input.seed };
}
export async function playBatch(
  input: SocialInput,
  voices: AgentReport['voices'],
  offset: number,
  generate: Generate = readRunner,
  onChoices?: (seat: number, count: number) => void,
) {
  if (!Number.isInteger(offset) || offset < 0 || offset >= input.size || offset % batchSize !== 0)
    throw Error('Unknown life batch.');
  const reader = session(input, generate),
    read = reader.read;
  const group = Array.from({ length: Math.min(batchSize, input.size - offset) }, (_, i) => ({
    id: offset + i + 1,
    turns: [] as AgentReport['worlds'][number]['turns'],
  }));
  const contexts = group.map((w) => situation(input.seed, w.id, input.background));
  const digits = '^[012]{' + group.length + '}$';
  const schema = z.object({ choices: z.string().regex(new RegExp(digits)) }).strict();
  const format = {
    type: 'object',
    properties: { choices: { type: 'string', pattern: digits } },
    required: ['choices'],
    additionalProperties: false,
  };
  for (const phase of ['offer', 'reply'] as const) {
    for (const seat of input.cards.keys()) {
      // Repeated scenes and dialogue share one prompt entry. Each life retains its own memory and peer.
      const glossary = new Map<string, number>();
      function term(value: string) {
        if (!glossary.has(value)) glossary.set(value, glossary.size);
        return glossary.get(value)!;
      }
      const rows = group.map((w, k) => {
        const s = contexts[k]!;
        if (phase === 'offer') return [term(s.scene), term(s.pressure)];
        const peer = peerOf(seat, s.rotation),
          their = w.turns[peer]!,
          own = w.turns[seat]!;
        return [
          term(s.scene),
          term(s.development),
          term(voices[seat]!.offer[own.offer]!),
          term(input.cards[peer]!.role),
          term(voices[peer]!.offer[their.offer]!),
        ];
      });
      const directions =
        phase === 'offer'
          ? 'Each row is [situation, schedule]. Choose 0 offer support, 1 ask to discuss, 2 set a boundary.'
          : 'Each row is [original situation, new situation, your remembered line, incoming peer role, their actual message]. Respond to that peer. Choose 0 accept, 1 counteroffer, 2 decline.';
      const result = await read(
        seat,
        `${directions} Glossary indices start at zero. Write one digit per row in order, as a single string.\nGlossary: ${JSON.stringify([...glossary.keys()])}\nRows: ${rows.map((row) => row.join(' ')).join(' | ')}`,
        format,
        schema,
        96,
        100 + offset * 20 + seat * 2 + Number(phase === 'reply'),
        () => ({
          choices: group
            .map(
              (w) =>
                Math.floor(
                  stream(input.seed, w.id, 20 + seat * 2 + Number(phase === 'reply'))() * 3,
                ) as Choice,
            )
            .join(''),
        }),
      );
      group.forEach((w, k) => {
        const choice = Choice.parse(Number(result.value.choices[k]));
        if (phase === 'offer')
          w.turns.push({
            offer: choice,
            offerSource: result.source,
            reply: 1,
            replySource: 'fallback',
          });
        else {
          w.turns[seat]!.reply = choice;
          w.turns[seat]!.replySource = result.source;
        }
      });
      onChoices?.(seat, group.length);
    }
  }
  return { worlds: group, usage: reader.finish(), seed: input.seed };
}
export function combine(
  input: SocialInput,
  cast: Awaited<ReturnType<typeof createVoices>>,
  batches: Awaited<ReturnType<typeof playBatch>>[],
): AgentReport {
  if (cast.seed !== input.seed || batches.some((b) => b.seed !== input.seed))
    throw Error('Mismatched run seed.');
  const worlds = batches.flatMap((b) => b.worlds).sort((a, b) => a.id - b.id);
  const usage = { ...cast.usage };
  for (const batch of batches)
    for (const key of Object.keys(usage) as (keyof Usage)[]) usage[key] += batch.usage[key];
  if (
    !worlds.some((w) => w.turns.some((t) => t.offerSource === 'model' || t.replySource === 'model'))
  )
    throw Error('No live agent decision was available.');
  return AgentReport.parse({
    version: 1,
    model: modelId,
    revision,
    seed: input.seed,
    size: input.size,
    voices: cast.voices,
    worlds,
    usage,
  });
}
export async function runAgents(raw: SocialInput, generate: Generate = readRunner) {
  const input = SocialInput.parse(raw),
    cast = await createVoices(input, generate);
  const batches = [];
  for (let offset = 0; offset < input.size; offset += batchSize)
    batches.push(await playBatch(input, cast.voices, offset, generate));
  return combine(input, cast, batches);
}
