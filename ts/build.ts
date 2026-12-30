#!/usr/bin/env node
/**
 * Strict TypeScript typechecker, index generator, static HTML renderer, and esbuild bundler.
 * Run `node --experimental-strip-types ts/build.ts` to regenerate all tracked outputs.
 * Run `node --experimental-strip-types ts/build.ts --check` in CI to assert zero drift.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { INDEX_OUT, runBuildIndex, validateCommittedIndex } from './build-index.ts';
import { renderPortalHtml } from './render-html.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');

export interface BuildTarget {
  readonly src: string;
  readonly out: string;
}

export const TARGETS: readonly BuildTarget[] = [
  { src: 'ts/portal.ts', out: 'docs/assets/portal.js' },
];

export function typecheck(root: string = ROOT): void {
  const tsconfig = path.join(root, 'tsconfig.json');
  execFileSync('tsc', ['--noEmit', '-p', tsconfig], {
    cwd: root,
    stdio: 'inherit',
  });
}

export function compileBundle(srcRelPath: string, root: string = ROOT): string {
  return execFileSync(
    'esbuild',
    [
      path.join(root, srcRelPath),
      '--bundle',
      '--format=iife',
      '--target=es2022',
      '--charset=utf8',
    ],
    { cwd: root, encoding: 'utf-8' },
  );
}

export function runBuild(checkOnly: boolean, root: string = ROOT): void {
  typecheck(root);
  runBuildIndex(checkOnly);

  const indexPayload = validateCommittedIndex(INDEX_OUT);
  const expectedHtml = renderPortalHtml(indexPayload);
  const htmlOutAbs = path.join(root, 'docs', 'index.html');
  const drifted: string[] = [];

  const htmlUpToDate =
    existsSync(htmlOutAbs) && readFileSync(htmlOutAbs, 'utf-8') === expectedHtml;
  if (checkOnly) {
    if (!htmlUpToDate) {
      drifted.push('docs/index.html');
    }
  } else if (!htmlUpToDate) {
    mkdirSync(path.dirname(htmlOutAbs), { recursive: true });
    writeFileSync(htmlOutAbs, expectedHtml, 'utf-8');
    process.stdout.write(`Rendered docs/index.html (${Buffer.from(expectedHtml, 'utf-8').length} bytes)\n`);
  }

  for (const target of TARGETS) {
    const srcAbs = path.join(root, target.src);
    const outAbs = path.join(root, target.out);
    if (!existsSync(srcAbs)) {
      throw new Error(`Missing TypeScript source: ${target.src}`);
    }
    const compiled = compileBundle(target.src, root);
    const expectedBytes = Buffer.from(compiled, 'utf-8');
    const upToDate = existsSync(outAbs) && readFileSync(outAbs).equals(expectedBytes);

    if (checkOnly) {
      if (!upToDate) {
        drifted.push(target.out);
      }
    } else if (!upToDate) {
      mkdirSync(path.dirname(outAbs), { recursive: true });
      writeFileSync(outAbs, expectedBytes);
      process.stdout.write(`Compiled ${target.src} -> ${target.out} (${expectedBytes.length} bytes)\n`);
    }
  }

  if (checkOnly) {
    if (drifted.length > 0) {
      process.stderr.write(
        `Portal build outputs are out of date (${drifted.join(', ')}). Run: node --experimental-strip-types ts/build.ts\n`,
      );
      process.exit(1);
    }
    process.stdout.write('Verified docs/index.html and docs/assets/portal.js have zero drift.\n');
  }
}

const invokedDirectly =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const args = new Set(process.argv.slice(2));
  for (const arg of args) {
    if (arg !== '--check') {
      process.stderr.write(`Unknown argument: ${arg}\nUsage: node --experimental-strip-types ts/build.ts [--check]\n`);
      process.exit(2);
    }
  }
  runBuild(args.has('--check'));
}
