import { execFile } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { unzipSync, strFromU8 } from 'fflate';
import { z } from 'zod';
import { AgentReport, SocialInput } from '../../../packages/shared/src/matrice/contracts';
import { json, readBody } from './http';

const repository = 'julesrumeautennis-cmd/matrice-simulator';
const base = `https://api.github.com/repos/${repository}/actions/`;
const jobFields = z.object({
  id: z.number().int().positive(),
  display_title: z.string(),
  status: z.string(),
  conclusion: z.string().nullable(),
  html_url: z.string().url(),
  path: z.string(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});
const dispatchBody = z.object({ ticket: z.string().uuid(), input: SocialInput }).strict();
const jobQuery = z
  .object({
    ticket: z.string().uuid(),
    id: z
      .string()
      .regex(/^\d{1,18}$/)
      .optional(),
  })
  .strict();
const dispatchResult = z.object({ workflow_run_id: z.number().int().positive() });
const headersFor = (token: string) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'Content-Type': 'application/json',
  'User-Agent': 'matrice-simulator',
});
const jobUrl = (id: number) => `https://github.com/${repository}/actions/runs/${id}`;
async function github(token: string, path: string, body?: object) {
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: headersFor(token),
    signal: AbortSignal.timeout(20000),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw Error('GitHub returned HTTP ' + res.status + '.');
  return res;
}
async function recent(token: string, ticket: string) {
  const response = await github(
    token,
    'workflows/matrice.yml/runs?event=workflow_dispatch&per_page=100',
  );
  return z
    .object({ workflow_runs: z.array(jobFields) })
    .parse(await response.json())
    .workflow_runs.find((r) => r.display_title === 'Matrice ' + ticket);
}
const dispatching = new Map<string, Promise<number | undefined>>();
async function createJob(token: string, ticket: string, input: SocialInput) {
  const existing = await recent(token, ticket);
  if (existing) return existing.id;
  const response = await github(token, 'workflows/matrice.yml/dispatches', {
    ref: 'main',
    return_run_details: true,
    inputs: { ticket, payload: JSON.stringify(input) },
  });
  return response.status === 204
    ? undefined
    : dispatchResult.parse(await response.json()).workflow_run_id;
}
async function status(token: string, ticket: string, id?: string) {
  const job = id
    ? jobFields.parse(await (await github(token, 'runs/' + id)).json())
    : await recent(token, ticket);
  if (!job) return json({ state: 'queued', ticket });
  if (
    job.display_title !== 'Matrice ' + ticket ||
    job.path.split('@')[0] !== '.github/workflows/matrice.yml'
  )
    return json({ error: 'This run does not match the ticket.' }, 404);
  const state = { ticket, id: job.id, url: jobUrl(job.id) };
  if (job.status !== 'completed')
    return json({ ...state, state: job.status === 'in_progress' ? 'running' : 'queued' });
  if (job.conclusion !== 'success')
    return json({
      ...state,
      state: 'failed',
      error: `GitHub ended this job with ${job.conclusion}.`,
    });
  const list = await github(token, `runs/${job.id}/artifacts`);
  const artifacts = z
    .object({
      artifacts: z.array(
        z.object({
          id: z.number().int(),
          name: z.string(),
          expired: z.boolean(),
          size_in_bytes: z.number(),
        }),
      ),
    })
    .parse(await list.json());
  const a = artifacts.artifacts.find(
    (x) => x.name === 'matrice-decisions' && !x.expired && x.size_in_bytes < 3000000,
  );
  if (!a)
    return json({
      ...state,
      state: 'failed',
      error: 'The one-day report artifact is unavailable.',
    });
  const archive = new Uint8Array(
    await (await github(token, `artifacts/${a.id}/zip`)).arrayBuffer(),
  );
  const content = unzipSync(archive, {
    filter: (x) => x.name === 'agent-report.json' && x.originalSize < 3000000,
  })['agent-report.json'];
  if (!content) throw Error('The report artifact is invalid.');
  return json({
    ...state,
    state: 'complete',
    durationMs: Math.max(0, Date.parse(job.updated_at) - Date.parse(job.created_at)),
    report: AgentReport.parse(JSON.parse(strFromU8(content))),
  });
}
function secretMatches(provided: string | null, secret: string) {
  const a = Buffer.from(provided ?? ''),
    b = Buffer.from('Bearer ' + secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function matrice(request: Request, local = false) {
  const url = new URL(request.url);
  if (!['GET', 'POST'].includes(request.method))
    return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, POST' });
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin)
    return json({ error: 'Open the simulator from its own origin.' }, 403);
  const loopback = local && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (!loopback) {
    const secret = process.env.MATRICE_ACCESS_TOKEN;
    if (!secret || !process.env.MATRICE_GITHUB_TOKEN)
      return json(
        { error: 'Configure the private GitHub transport on the server, or open the local app.' },
        503,
      );
    if (!secretMatches(request.headers.get('Authorization'), secret))
      return json({ error: 'Enter the server access code.' }, 401);
  }
  const query = jobQuery.safeParse(Object.fromEntries(url.searchParams));
  const body = request.method === 'POST' ? await readBody(request, dispatchBody, 48_000) : undefined;
  if (body?.error) return body.error;
  if (request.method === 'GET' && !query.success)
    return json({ error: 'Invalid job ticket.' }, 400);
  let token = process.env.MATRICE_GITHUB_TOKEN;
  if (!token && loopback) {
    try {
      token = (
        await promisify(execFile)('gh', ['auth', 'token', '--hostname', 'github.com'], {
          timeout: 6000,
        })
      ).stdout.trim();
    } catch {
      return json(
        { error: 'This server needs gh auth login with access to the private repository.' },
        503,
      );
    }
  }
  if (!token) return json({ error: 'GitHub authentication is unavailable.' }, 503);
  try {
    if (body?.data) {
      const { ticket, input } = body.data;
      // Coalesce overlapping submissions in this server. GitHub's title recovers older tickets.
      let job = dispatching.get(ticket);
      if (!job) {
        job = createJob(token, ticket, input).finally(() => dispatching.delete(ticket));
        dispatching.set(ticket, job);
      }
      const id = await job;
      return json({ ticket, id, url: id ? jobUrl(id) : undefined, state: 'queued' }, 202);
    }
    if (query.success) return await status(token, query.data.ticket, query.data.id);
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error && /^GitHub returned HTTP \d+\.$/.test(error.message)
            ? error.message
            : 'The private job could not be read. Retry using the same ticket.',
      },
      502,
    );
  }
  return json({ error: 'Invalid request.' }, 400);
}
export default { fetch: (request: Request) => matrice(request) };
