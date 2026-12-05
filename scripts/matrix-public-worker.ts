import { execFile, spawn } from 'node:child_process';
import { readFile, unlink } from 'node:fs/promises';
import { promisify } from 'node:util';
import { setTimeout as pause } from 'node:timers/promises';
import { put } from '@vercel/blob/client';
import { z } from 'zod';
import { SocialInput } from '../packages/shared/src/matrice/contracts';
import { freshProgress, LiveState } from '../packages/shared/src/matrice/live';
import { combine, createVoices, playBatch, readRunner } from '../packages/sim/src/matrice/agents';

const spec = z
  .object({ input: SocialInput, path: z.string(), token: z.string(), started: z.number() })
  .parse(JSON.parse(await readFile('request.json', 'utf8')));
await unlink('request.json');
const progress = freshProgress();
async function publish(state: LiveState) {
  const body = JSON.stringify(LiveState.parse(state));
  for (let attempt = 0; ; attempt++) {
    try {
      await put(spec.path, body, {
        token: spec.token,
        access: 'private',
        contentType: 'application/json',
      });
      return;
    } catch (e) {
      if (attempt === 2) throw e;
      await pause(700 * (attempt + 1));
    }
  }
}
let pending = Promise.resolve();
let notifiedAt = 0;
function changed(force = false) {
  if (!force && Date.now() - notifiedAt < 6000) return;
  notifiedAt = Date.now();
  const snapshot = structuredClone(progress);
  pending = pending.then(() => publish({ state: 'running', progress: snapshot })).catch(() => {});
}
let server: ReturnType<typeof spawn> | undefined;
try {
  changed(true);
  await promisify(execFile)('bash', ['prepare.sh'], { timeout: 360_000 });
  const root = process.cwd() + '/model';
  server = spawn(
    root + '/build/bin/llama-server',
    [
      '-m',
      root + '/qwen.gguf',
      '--alias',
      'matrice',
      '--host',
      '127.0.0.1',
      '--port',
      '8099',
      '-c',
      '15360',
      '-t',
      '4',
      '-tb',
      '4',
      '-np',
      '5',
      '--cont-batching',
    ],
    {
      env: { ...process.env, LD_LIBRARY_PATH: root + '/build/bin' },
      stdio: 'ignore',
    },
  );
  let healthy = false;
  for (let i = 0; i < 75 && server.exitCode === null; i++) {
    if (
      await fetch('http://127.0.0.1:8099/health')
        .then((r) => r.ok)
        .catch(() => false)
    ) {
      healthy = true;
      break;
    }
    await pause(600);
  }
  if (!healthy) throw Error('Model runtime unavailable');
  progress.phase = 'voices';
  changed(true);
  const cast = await createVoices(spec.input, readRunner, (seat) => {
    progress.voices++;
    progress.seat = seat;
    changed(true);
  });
  progress.phase = 'exchanges';
  changed(true);
  const batches = await Promise.all(
    [0, 1, 2, 3, 4].map((lane) =>
      playBatch(spec.input, cast.voices, lane * 20, readRunner, (seat, count) => {
        progress.lanes[lane] = progress.lanes[lane]! + count;
        progress.seat = seat;
        changed();
      }),
    ),
  );
  const report = combine(spec.input, cast, batches);
  progress.phase = 'complete';
  await pending;
  await publish({ state: 'complete', progress, report, durationMs: Date.now() - spec.started });
} catch {
  await pending;
  await publish({
    state: 'failed',
    error: 'The hosted model could not finish this run. Your profile is still available to retry.',
  });
  process.exitCode = 1;
} finally {
  server?.kill('SIGTERM');
}
