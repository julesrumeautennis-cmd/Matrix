import { defineConfig, loadEnv, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { matrice } from './api/matrice';
import react from '@vitejs/plugin-react';
import { mcp } from './api/mcp';

function devApi(path: string, handler: (r: Request, local: boolean) => Promise<Response>): Plugin {
  return {
    name: 'matrix-dev-' + path,
    configureServer(server) {
      server.middlewares.use(path, async (req, res, next) => {
        try {
          let body = '';
          for await (const chunk of req) {
            body += String(chunk);
            if (body.length > 10000) {
              res.statusCode = 413;
              res.end();
              return;
            }
          }
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers))
            if (typeof value === 'string') headers.set(key, value);
          const method = req.method ?? 'GET';
          const request = new Request(
            'http://' +
              req.headers.host +
              path +
              (req.url?.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''),
            {
              method,
              headers,
              ...(method === 'GET' || method === 'HEAD' ? {} : { body }),
            },
          );
          const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(
            req.socket.remoteAddress ?? '',
          );
          const response = await handler(request, local);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        } catch (error) {
          next(error instanceof Error ? error : new Error('MCP request failed'));
        }
      });
    },
  };
}
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, resolve(__dirname, '../..'), '');
  for (const key of [
    'MATRICE_GITHUB_TOKEN',
    'MATRICE_ACCESS_TOKEN',
    'BLOB_READ_WRITE_TOKEN',
    'VERCEL_OIDC_TOKEN',
    'MATRIX_MODEL_SNAPSHOT',
    'VERCEL_PROJECT_ID',
    'VERCEL_TEAM_ID',
  ])
    if (env[key]) process.env[key] ??= env[key];
  return {
    plugins: [
      {
        name: 'matrix-release-revision',
        transformIndexHtml() {
          const revision = process.env.MATRIX_BUILD_SHA;
          return revision && /^[0-9a-f]{40}$/.test(revision)
            ? [
                {
                  tag: 'meta',
                  attrs: { name: 'matrix-revision', content: revision },
                  injectTo: 'head' as const,
                },
              ]
            : [];
        },
      },
      react(),
      devApi('/api/mcp', mcp),
      devApi('/api/matrice', matrice),
      devApi('/api/lab', async (req) => {
        const path = pathToFileURL(resolve(__dirname, 'api/dist/lab.bundle.mjs')).href;
        return (await import(/* @vite-ignore */ path)).default.fetch(req);
      }),
    ],
    build: { chunkSizeWarningLimit: 1500 },
  };
});
