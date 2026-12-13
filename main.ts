// Ebbway hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output directory and writes
// dossier.json with the kit's buildDossier. The grader's output is /output; locally run
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(name: string): void {
  const from = join(here, name);
  mkdirSync(join(out, name), { recursive: true });
  if (existsSync(from)) cpSync(from, join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
copyInto('game');
copyInto('screenshots');

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.'));
  console.log(`ebbway: wrote game/, ${shots.length} screenshots and dossier.json (${dossier.byteLength} bytes) to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`ebbway: dossier refused: ${err.message}`);
  process.exitCode = 1;
}
