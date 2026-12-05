import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { socialInput, syntheticProfile } from '../../../packages/shared/src/matrice/contracts';
import { publicLab } from './lab';

const state = vi.hoisted(() => ({
  blobs: new Map<string, string>(),
  create: vi.fn(),
  write: vi.fn(),
  command: vi.fn(),
  stop: vi.fn(),
}));
vi.mock('@vercel/blob', () => ({
  get: async (path: string) =>
    state.blobs.has(path) ? { statusCode: 200, stream: state.blobs.get(path) } : null,
  put: async (path: string, body: string, options: { allowOverwrite: boolean }) => {
    if (state.blobs.has(path) && !options.allowOverwrite) throw Error('Already claimed');
    state.blobs.set(path, body);
  },
}));
vi.mock('@vercel/blob/client', () => ({
  generateClientTokenFromReadWriteToken: async () => 'test-scoped-grant',
}));
vi.mock('@vercel/sandbox', () => ({
  Sandbox: { create: state.create, get: async () => ({ stop: state.stop }) },
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.blobs.clear();
  vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'test-storage');
  state.create.mockResolvedValue({ writeFiles: state.write, runCommand: state.command });
});
afterEach(() => vi.unstubAllEnvs());
const url = 'https://matrix.example/api/lab',
  input = socialInput(syntheticProfile, 156);
function call(ticket: string, body?: unknown, extra: Record<string, string> = {}) {
  return publicLab(
    new Request(url, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ticket, ...extra },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }),
    'worker',
    'setup',
  );
}
it('resumes the same job after refresh and binds it to the submitted input', async () => {
  const ticket = randomUUID();
  const launches = await Promise.all([call(ticket, { input }), call(ticket, { input })]);
  expect(launches.every((r) => r.ok)).toBe(true);
  expect(state.create).toHaveBeenCalledTimes(1);
  const result = await (await call(ticket)).json();
  expect(result.state).toBe('running');
  expect(result.receipt).toMatch(/^[a-f0-9]{12}$/);
  expect(await (await call(ticket, { input: { ...input, seed: 157 } })).status).toBe(409);
  const stored = [...state.blobs.values()].join('');
  expect(stored).not.toContain(input.context);
  expect(stored).not.toContain(ticket);
});
it('keeps private and cross-origin inputs out of the anonymous launch path', async () => {
  expect((await call('', { input })).status).toBe(401);
  expect((await call(randomUUID())).status).toBe(404);
  expect((await call(randomUUID(), { input }, { Origin: 'https://other.example' })).status).toBe(
    403,
  );
  expect(
    (await call(randomUUID(), { input: { ...input, people: syntheticProfile.people } })).status,
  ).toBe(400);
  expect(state.create).not.toHaveBeenCalled();
});
it('limits rapid launches on the same network and records a failed start', async () => {
  state.create.mockRejectedValueOnce(Error('No available session'));
  const ticket = randomUUID();
  const first = await call(ticket, { input });
  expect((await first.json()).state).toBe('failed');
  expect((await (await call(ticket)).json()).state).toBe('failed');
  expect((await call(randomUUID(), { input })).status).toBe(429);
  expect(state.create).toHaveBeenCalledTimes(1);
});
