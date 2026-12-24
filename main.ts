// Hands in Kindlemoor: The Lamplighter's Road. Copies the game and its screenshots to the output directory and
// writes the dossier beside them with the vendored make.fun library. Node 22, standard library only.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// To play it here: `node serve.ts`, then open http://localhost:8080 in desktop Chrome.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const source = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's own limits, so an entry it would refuse fails here first. */
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

/** Copy one folder afresh, so a file deleted here never lingers in an earlier run's output. */
function handIn(folder: string): void {
  const target = join(output, folder);
  rmSync(target, { recursive: true, force: true });
  cpSync(join(source, folder), target, { recursive: true });
}

mkdirSync(output, { recursive: true });
for (const folder of ['game', 'screenshots']) handIn(folder);

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, limits));
  console.log(`Kindlemoor is packed in ${output}`);
} catch (problem) {
  if (!(problem instanceof DossierError)) throw problem;
  console.error(`The dossier was refused: ${problem.message}`);
  process.exitCode = 1;
}
