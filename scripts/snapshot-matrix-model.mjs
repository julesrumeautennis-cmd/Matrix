import { URL } from 'node:url';
import console from 'node:console';
// Run with the linked project's OIDC identity. The image contains only public model assets.
import { readFile } from 'node:fs/promises';
import { Sandbox } from '@vercel/sandbox';
const sandbox = await Sandbox.create({ persistent: false, timeout: 480_000 });
try {
  await sandbox.writeFiles([
    { path: 'prepare.sh', content: await readFile(new URL('./matrix-model.sh', import.meta.url)) },
  ]);
  const result = await sandbox.runCommand('bash', ['prepare.sh']);
  if (result.exitCode !== 0)
    throw new Error('Model preparation failed. ' + (await result.stderr()).slice(-500));
  const snapshot = await sandbox.snapshot({ expiration: 0 });
  console.log(snapshot.snapshotId);
} finally {
  await sandbox.stop().catch(() => {});
}
