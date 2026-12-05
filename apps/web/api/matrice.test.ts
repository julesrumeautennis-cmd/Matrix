import { afterEach, describe, expect, it, vi } from 'vitest';
import { matrice } from './matrice';
import { socialInput, syntheticProfile } from '../../../packages/shared/src/matrice/contracts';
const ticket = '7e0d2c36-a5b9-4d89-aba2-c562cc9f5888';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe('Matrice dispatch boundary', () => {
  it('rejects a cross-site request before spending runner minutes', async () => {
    const response = await matrice(
      new Request('http://localhost/api/matrice', {
        method: 'POST',
        headers: { Origin: 'https://another.example' },
      }),
      true,
    );
    expect(response.status).toBe(403);
  });
  it('requires an access code on a deployed server', async () => {
    vi.stubEnv('MATRICE_ACCESS_TOKEN', 'server-code');
    vi.stubEnv('MATRICE_GITHUB_TOKEN', 'test');
    expect((await matrice(new Request('https://example.com/api/matrice'))).status).toBe(401);
  });
  it('validates a private dispatch and never includes the local labels or health inputs', async () => {
    vi.stubEnv('MATRICE_GITHUB_TOKEN', 'test');
    const remote = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ workflow_runs: [] }))
      .mockResolvedValueOnce(Response.json({ workflow_run_id: 17 }));
    vi.stubGlobal('fetch', remote);
    const req = { ticket, input: socialInput(syntheticProfile, 5) };
    const res = await matrice(
      new Request('http://localhost/api/matrice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      }),
      true,
    );
    expect(res.status).toBe(202);
    expect((await res.json()).id).toBe(17);
    expect(remote.mock.calls[1]![1].body).not.toMatch(/Camille|Morgan|clinical|144740/);
  });
  it('rejects chat text or clinical fields supplied to the runner contract', async () => {
    const input = { ...socialInput(syntheticProfile, 5), transcript: 'private' };
    const res = await matrice(
      new Request('http://localhost/api/matrice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ticket, input }),
      }),
      true,
    );
    expect(res.status).toBe(400);
  });
});
