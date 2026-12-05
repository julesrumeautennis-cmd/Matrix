import assert from 'node:assert/strict';
/* global fetch */
import { URL } from 'node:url';
const site = 'https://matrix-three-delta.vercel.app/';
const [home, example, lab] = await Promise.all(
  ['', 'data/matrice-benchmark.json', 'api/lab'].map((path) => fetch(new URL(path, site))),
);
assert.equal(home.status, 200);
assert.match(await home.text(), /Matrix — Life Simulator/);
assert.equal(example.status, 200);
const report = await example.json();
assert.equal(report.fictionalExample, true);
assert.equal(report.agents.worlds.length, 100);
assert.equal(lab.status, 401);
assert.match(lab.headers.get('cache-control') ?? '', /no-store/);
assert.match((await lab.json()).error, /run ticket/);
