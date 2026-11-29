// Runs Vitest with a normalised (upper-case) Windows drive letter.
// A lowercase cwd like "e:\..." (VS Code's default) makes Vitest load itself twice and fail with
// "Vitest failed to find the runner".
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const upper = (p) => p.replace(/^[a-z]:/, (d) => d.toUpperCase());
const cwd = upper(process.cwd());
const cli = upper(fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url)));
const r = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd, stdio: 'inherit' });
process.exit(r.status ?? 1);
