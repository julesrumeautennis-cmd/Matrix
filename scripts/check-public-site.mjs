import assert from 'node:assert/strict';
import process from 'node:process';
import { setTimeout as pause } from 'node:timers/promises';
import { URL } from 'node:url';
/* global fetch, AbortSignal */
const site = 'https://matrix-three-delta.vercel.app/';
const revision = process.env.GITHUB_SHA;
async function check() {
  const [home, example, lab] = await Promise.all(
    ['', 'data/matrice-guided-example.json', 'api/lab'].map((path) =>
      fetch(new URL(path, site), { cache: 'no-store', signal: AbortSignal.timeout(10_000) }),
    ),
  );
  assert.equal(home.status, 200, 'The public home must load.');
  const html = await home.text();
  assert.match(html, /Matrix — Life Simulator/);
  if (revision)
    assert.ok(
      html.includes('name="matrix-revision" content="' + revision + '"'),
      'The public alias still serves another revision.',
    );
  assert.equal(example.status, 200, 'The example report must load.');
  const report = await example.json();
  assert.equal(report.fictionalExample, true);
  assert.equal(report.agents.worlds.length, 100);
  assert.equal(report.provider, 'vercel-sandbox');
  assert.ok(report.profile.guided?.major, 'The public example includes a guided field of study.');
  assert.equal(report.profile.people.filter((person) => person.style).length, 5);
  assert.equal(lab.status, 401);
  assert.match(lab.headers.get('cache-control') ?? '', /no-store/);
  assert.match((await lab.json()).error, /run ticket/);
}
for (let attempt = 0; ; attempt++) {
  try {
    await check();
    break;
  } catch (error) {
    if (attempt === 17) throw error;
    await pause(5000);
  }
}
