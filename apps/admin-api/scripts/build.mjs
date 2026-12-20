import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const repoRoot = resolve(appRoot, '../..');
const tscBin = resolve(repoRoot, 'node_modules/typescript/bin/tsc');

execFileSync(process.execPath, [tscBin, '--noEmit', '-p', resolve(appRoot, 'tsconfig.json')], {
  stdio: 'inherit',
});

await build({
  entryPoints: [resolve(appRoot, 'src/index.ts')],
  outfile: resolve(appRoot, 'dist/index.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  packages: 'external',
  sourcemap: true,
});
