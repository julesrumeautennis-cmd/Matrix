import { createHash, createHmac } from 'node:crypto';
import { get, put } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';
import { Sandbox } from '@vercel/sandbox';
import { z } from 'zod';
import { SocialInput } from '../../../packages/shared/src/matrice/contracts';
import { freshProgress, LiveState } from '../../../packages/shared/src/matrice/live';
import { json, readBody } from './http';

const timeout = 18 * 60_000;
const ttl = {
  access: 'private' as const,
  addRandomSuffix: false,
  ttlDays: 1,
  contentType: 'application/json',
};
const ticketSchema = z.string().uuid();
const inputSchema = z.object({ input: SocialInput }).strict();
const Claim = z.object({ started: z.number(), signature: z.string() }).strict();
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
async function read(path: string) {
  const item = await get(path, { access: 'private', useCache: false });
  if (!item || item.statusCode !== 200) return null;
  return (await new Response(item.stream).json()) as unknown;
}
async function reserve(path: string, value: object) {
  try {
    await put(path, JSON.stringify(value), { ...ttl, allowOverwrite: false });
    return true;
  } catch (e) {
    // A competing write may have claimed the same path on another function instance.
    if (await read(path)) return false;
    throw e;
  }
}
function liveResponse(value: LiveState, receipt: string) {
  return json({ ...value, receipt, provider: 'vercel-sandbox' });
}
async function closeBox(name: string) {
  try {
    const sandbox = await Sandbox.get({ name });
    await sandbox.stop();
  } catch {
    /* Already stopped or expired. */
  }
}
export async function publicLab(request: Request, worker: string, setup: string) {
  const method = request.method;
  if (!['POST', 'GET'].includes(method))
    return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, POST' });
  const origin = request.headers.get('origin');
  if (
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    return json({ error: 'Open Matrix from its own site.' }, 403);
  const ticket = ticketSchema.safeParse(
    request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1],
  );
  if (!ticket.success) return json({ error: 'A private run ticket is required.' }, 401);
  const body = method === 'POST' ? await readBody(request, inputSchema, 48_000) : undefined;
  if (body?.error) return body.error;
  const credential = process.env.BLOB_READ_WRITE_TOKEN;
  if (!credential) return json({ error: 'The run service is temporarily unavailable.' }, 503);
  const id = hash(ticket.data),
    root = 'matrix-lab/v1/' + id;
  const receipt = id.slice(0, 12),
    name = 'matrix-life-' + id.slice(0, 28);
  const claimPath = root + '/claim.json',
    statePath = root + '/state.json';
  const now = Date.now();
  try {
    const existing = Claim.nullable().parse(await read(claimPath));
    const input = body?.data?.input;
    const signature = input ? hash(JSON.stringify(input)) : undefined;
    if (existing) {
      if (signature && signature !== existing.signature)
        return json({ error: 'This ticket belongs to a different run.' }, 409);
      const state = LiveState.nullable().parse(await read(statePath));
      if (state && state.state !== 'running') {
        // The report is already durable. Stopping the VM saves idle memory.
        if (method === 'GET') await closeBox(name);
        return liveResponse(state, receipt);
      }
      if (now - existing.started > timeout + 30_000)
        return liveResponse(
          {
            state: 'failed',
            error:
              'The hosted session expired before it returned a report. You can retry from your profile.',
          },
          receipt,
        );
      return liveResponse(state ?? { state: 'running', progress: freshProgress() }, receipt);
    }
    if (!input || !signature)
      return json({ error: 'This run is unavailable or its 24-hour retention has ended.' }, 404);
    // Vercel sets this visitor address. Rotating the HMAC bucket keeps addresses out of storage.
    const network =
      request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
      (process.env.VERCEL
        ? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
        : 'local') ||
      'unknown';
    const bucket = Math.floor(now / 90_000);
    const quota = createHmac('sha256', credential)
      .update(bucket + '|' + network)
      .digest('hex');
    const quotaPath = 'matrix-lab/rate/' + quota + '.json';
    if (!(await reserve(quotaPath, { id }))) {
      const owner = z.object({ id: z.string() }).parse(await read(quotaPath));
      if (owner.id !== id)
        return json(
          { error: 'Another run just started from this network. Try again in a minute.' },
          429,
          { 'Retry-After': '90' },
        );
    }
    if (!(await reserve(claimPath, { started: now, signature }))) {
      const owner = Claim.parse(await read(claimPath));
      if (owner.signature !== signature)
        return json({ error: 'This ticket belongs to a different run.' }, 409);
      return liveResponse({ state: 'running', progress: freshProgress() }, receipt);
    }
    let box: Sandbox | undefined;
    try {
      const fixed = { name, persistent: false, resources: { vcpus: 4 }, timeout };
      const snapshotId = process.env.MATRIX_MODEL_SNAPSHOT?.trim();
      box = await Sandbox.create(
        snapshotId ? { ...fixed, source: { type: 'snapshot', snapshotId } } : fixed,
      );
      const token = await generateClientTokenFromReadWriteToken({
        token: credential,
        pathname: statePath,
        allowOverwrite: true,
        addRandomSuffix: false,
        maximumSizeInBytes: 450_000,
        allowedContentTypes: ['application/json'],
        validUntil: now + timeout + 60_000,
        ttlDays: 1,
      });
      await box.writeFiles([
        { path: 'worker.mjs', content: Buffer.from(worker) },
        { path: 'prepare.sh', content: Buffer.from(setup) },
        {
          path: 'request.json',
          content: Buffer.from(JSON.stringify({ input, path: statePath, token, started: now })),
        },
      ]);
      await box.runCommand({ cmd: 'node', args: ['worker.mjs'], detached: true });
      return json(
        { state: 'running', progress: freshProgress(), receipt, provider: 'vercel-sandbox' },
        202,
      );
    } catch {
      if (box) await closeBox(name);
      const failed: LiveState = {
        state: 'failed',
        error: 'The hosted agents could not start. Please retry from your profile in a minute.',
      };
      await put(statePath, JSON.stringify(failed), { ...ttl, allowOverwrite: true });
      return liveResponse(failed, receipt);
    }
  } catch {
    return json(
      { error: 'Matrix could not reach the run service. Retry with the same ticket.' },
      503,
    );
  }
}
