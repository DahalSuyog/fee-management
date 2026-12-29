import { spawnSync } from 'node:child_process';

// Nest requires the decorator metadata emitted by tsc for the HTTP worker.
for (const [command, ...args] of [
  ['tsc', '-p', 'tsconfig.build.json'],
  [process.execPath, 'tools/pdf/driver.mjs', ...process.argv.slice(2)],
]) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
