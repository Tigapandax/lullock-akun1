// Lullock — hand-in entrypoint.
//
// This script assembles the submission bundle the scorer reads: it mirrors
// the finished game and its screenshots into the output directory, then asks
// the kit's dossier builder to summarise that directory into dossier.json.
//
// Usage:
//   MAKEFUN_OUTPUT_DIR=/some/dir node main.ts
// With no environment variable the bundle lands in /output.
//
// Only the Node standard library is used; there is nothing to install.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// ------------------------------------------------------------------ settings

/** Where the bundle goes when MAKEFUN_OUTPUT_DIR is unset. */
const DEFAULT_OUTPUT = '/output';

/** The caps the scorer's gate hands buildDossier (see the kit's gate.json). */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Folders beside this file that belong in the bundle. */
const BUNDLE_FOLDERS = ['game', 'screenshots'];

/**
 * Directory this file lives in. The grader may run main.ts from any
 * working directory, so source folders are resolved from here, never
 * from process.cwd().
 */
const HERE = fileURLToPath(new URL('.', import.meta.url));

// ------------------------------------------------------------------ helpers

/** The output directory: MAKEFUN_OUTPUT_DIR, or /output when it is blank. */
function outputDir(): string {
  const fromEnv = (process.env.MAKEFUN_OUTPUT_DIR ?? '').trim();
  return fromEnv === '' ? DEFAULT_OUTPUT : fromEnv;
}

/**
 * Mirror one directory tree into another, creating directories as needed.
 * Files are copied byte for byte; subdirectories are walked depth-first.
 * Anything that is neither a file nor a directory (links, sockets) is left
 * behind: the bundle is plain files only.
 */
function mirrorTree(sourceRoot: string, targetRoot: string): void {
  mkdirSync(targetRoot, { recursive: true });
  for (const entry of readdirSync(sourceRoot, { withFileTypes: true })) {
    const from = join(sourceRoot, entry.name);
    const to = join(targetRoot, entry.name);
    if (entry.isDirectory()) {
      mirrorTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
    }
  }
}

/**
 * Mirror a folder when it exists, otherwise skip it silently. The game is
 * mandatory — its absence is caught by buildDossier below — but screenshots
 * are not guaranteed to exist yet in a fresh checkout, so a missing folder
 * must not stop the hand-in here.
 */
function mirrorIfPresent(folder: string, target: string): void {
  if (existsSync(folder) && statSync(folder).isDirectory()) {
    mirrorTree(folder, target);
  }
}

// ------------------------------------------------------------------ main

function handIn(): void {
  const out = outputDir();
  mkdirSync(out, { recursive: true });

  for (const folder of BUNDLE_FOLDERS) {
    mirrorIfPresent(join(HERE, folder), join(out, folder));
  }

  // The dossier is built from the copied tree, so it describes exactly what
  // the scorer will see — never from the working checkout directly.
  const dossier = buildDossier(out, DOSSIER_CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
}

handIn();
