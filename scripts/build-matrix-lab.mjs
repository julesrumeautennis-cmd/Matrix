import { build } from 'esbuild';
import { fileURLToPath, URL } from 'node:url';
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const banner = {
  js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
};
const worker = await build({
  entryPoints: [fileURLToPath(new URL('scripts/matrix-public-worker.ts', root))],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  write: false,
  banner,
});
const setup = await readFile(new URL('scripts/matrix-model.sh', root), 'utf8');
await build({
  entryPoints: [fileURLToPath(new URL('apps/web/api/lab-entry.ts', root))],
  outfile: fileURLToPath(new URL('apps/web/api/dist/lab.bundle.mjs', root)),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  // Bundle the Sandbox SDK’s mixed ESM/CJS graph for the hosted function loader.
  banner,
  external: ['@vercel/blob', '@vercel/blob/client'],
  define: {
    MATRIX_WORKER_SOURCE: JSON.stringify(worker.outputFiles[0].text),
    MATRIX_MODEL_SETUP: JSON.stringify(setup),
  },
});
