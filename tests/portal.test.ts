import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { validateCommittedIndex } from '../ts/build-index.ts';
import { renderPortalHtml } from '../ts/render-html.ts';
import { highlightQuery, searchSeriesEntries } from '../ts/search-engine.ts';
import {
  GUIDED_TRACKS,
  PDF_VOLUMES,
  PREREQUISITE_EDGES,
  SERIES_BOOKS,
} from '../ts/series-catalog.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DOCS = path.join(ROOT, 'docs');

describe('OpenCourseWare 7-Book Series Hub Verification', () => {
  test('preserves docs/.nojekyll and docs/pl-semantics-seminar/** historical redirects 100% untouched', () => {
    const nojekyll = path.join(DOCS, '.nojekyll');
    assert.ok(existsSync(nojekyll), 'docs/.nojekyll must exist');
    assert.equal(statSync(nojekyll).size, 0, 'docs/.nojekyll must remain empty');

    const seminarRoot = path.join(DOCS, 'pl-semantics-seminar');
    assert.ok(existsSync(seminarRoot), 'docs/pl-semantics-seminar directory must exist');
    const seminarIndex = path.join(seminarRoot, 'index.html');
    assert.ok(existsSync(seminarIndex), 'docs/pl-semantics-seminar/index.html must exist');
    const seminarHtml = readFileSync(seminarIndex, 'utf-8');
    assert.match(
      seminarHtml,
      /https:\/\/maokami\.github\.io\/programming-languages\/index\.html/,
      'Historical seminar root must redirect to programming-languages',
    );

    // Verify zero git diff against main / origin/main on preserved paths when git ref is available
    let baseRef: string | null = null;
    for (const candidate of ['origin/main', 'main']) {
      try {
        execFileSync('git', ['-C', ROOT, 'rev-parse', '--verify', candidate], {
          stdio: 'pipe',
        });
        baseRef = candidate;
        break;
      } catch {
        // Ignore missing ref in shallow clones
      }
    }
    if (baseRef) {
      const diff = execFileSync(
        'git',
        ['-C', ROOT, 'diff', '--name-status', baseRef, '--', 'docs/pl-semantics-seminar', 'docs/.nojekyll'],
        { encoding: 'utf-8' },
      ).trim();
      assert.equal(
        diff,
        '',
        `Expected zero changes in docs/pl-semantics-seminar and docs/.nojekyll, got:\n${diff}`,
      );
    }
  });

  test('renders complete bilingual HTML5 structure, 3-mode theme, SVG v2 graph, and 4 guided tracks', () => {
    const indexHtmlPath = path.join(DOCS, 'index.html');
    assert.ok(existsSync(indexHtmlPath), 'docs/index.html must exist');
    const html = readFileSync(indexHtmlPath, 'utf-8');

    const payload = validateCommittedIndex();
    assert.equal(
      html,
      renderPortalHtml(payload),
      'docs/index.html must match deterministic renderPortalHtml output',
    );

    assert.match(html, /^<!doctype html>/i);
    assert.match(html, /data-textbook-dark/, 'Must wire html[data-textbook-dark] theme attribute');
    assert.match(html, /data-set-theme="system"/);
    assert.match(html, /data-set-theme="light"/);
    assert.match(html, /data-set-theme="dark"/);
    assert.match(html, /data-set-lang="ko"/);
    assert.match(html, /data-set-lang="en"/);
    assert.match(html, /<dialog id="command-palette"/);

    for (const book of SERIES_BOOKS) {
      assert.ok(
        html.includes(`data-book-card="${book.id}"`),
        `Missing catalog card for ${book.id}`,
      );
      assert.ok(
        html.includes(`data-svg-book="${book.id}"`),
        `Missing SVG v2 node for ${book.id}`,
      );
      assert.ok(
        html.includes(`data-pdf-shelf="${book.id}"`),
        `Missing PDF bookshelf drawer for ${book.id}`,
      );
    }

    for (const edge of PREREQUISITE_EDGES) {
      assert.ok(
        html.includes(`data-svg-edge="${edge.id}"`),
        `Missing SVG v2 prerequisite edge ${edge.id}`,
      );
    }

    for (const track of GUIDED_TRACKS) {
      assert.ok(
        html.includes(`data-track-chip="${track.id}"`),
        `Missing guided track filter chip ${track.id}`,
      );
      assert.ok(
        html.includes(`data-track-banner="${track.id}"`),
        `Missing guided track study banner ${track.id}`,
      );
    }
  });

  test('has zero broken internal links, anchors, or external CDN dependencies', () => {
    const html = readFileSync(path.join(DOCS, 'index.html'), 'utf-8');
    const css = readFileSync(path.join(DOCS, 'assets', 'portal.css'), 'utf-8');

    // Forbid external CDNs in HTML and CSS
    const forbiddenCdns = [
      'fonts.googleapis.com',
      'fonts.gstatic.com',
      'cdn.jsdelivr.net',
      'unpkg.com',
      'cdnjs.cloudflare.com',
      'esm.sh',
    ];
    for (const cdn of forbiddenCdns) {
      assert.ok(!html.includes(cdn), `Forbidden external CDN in index.html: ${cdn}`);
      assert.ok(!css.includes(cdn), `Forbidden external CDN in portal.css: ${cdn}`);
    }

    // Collect all element IDs in docs/index.html
    const ids = new Set<string>();
    const idRegex = /\bid="([^"]+)"/g;
    let idMatch: RegExpExecArray | null;
    while ((idMatch = idRegex.exec(html)) !== null) {
      if (idMatch[1]) {
        ids.add(idMatch[1]);
      }
    }

    // Validate all href and src attributes in docs/index.html
    const attrRegex = /\b(?:href|src|data-href-ko|data-href-en)="([^"]+)"/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRegex.exec(html)) !== null) {
      const target = attrMatch[1];
      if (!target) continue;

      if (target.startsWith('#')) {
        const anchor = target.slice(1);
        assert.ok(ids.has(anchor), `Broken in-page anchor link #${anchor} in docs/index.html`);
      } else if (/^https?:\/\//.test(target)) {
        assert.match(
          target,
          /^https:\/\/(?:maokami\.github\.io\/|github\.com\/Maokami)/,
          `Unexpected external URL in docs/index.html: ${target}`,
        );
      } else {
        const cleanRel = target.split('#')[0]?.split('?')[0] ?? target;
        const diskPath = path.join(DOCS, cleanRel);
        assert.ok(existsSync(diskPath), `Broken relative asset link in docs/index.html: ${target}`);
        assert.ok(statSync(diskPath).size > 0, `Empty asset referenced by docs/index.html: ${target}`);
      }
    }

    // Validate all url(...) references inside docs/assets/portal.css
    const cssUrlRegex = /url\(\s*["']?([^"')]+)["']?\s*\)/g;
    let cssMatch: RegExpExecArray | null;
    while ((cssMatch = cssUrlRegex.exec(css)) !== null) {
      const ref = cssMatch[1];
      if (!ref || ref.startsWith('data:') || ref.startsWith('#')) continue;
      assert.ok(!/^https?:\/\//.test(ref), `External URL forbidden in portal.css: ${ref}`);
      const resolved = path.resolve(DOCS, 'assets', ref);
      assert.ok(existsSync(resolved), `Missing CSS asset file: ${ref}`);
      assert.ok(statSync(resolved).size > 0, `Empty CSS asset file: ${ref}`);
    }
  });

  test('verifies all 45 A4 PDF volume URLs, exact per-book counts, and index inclusion', () => {
    assert.equal(PDF_VOLUMES.length, 45, 'Must list all 45 A4 PDF volumes across the 7 books');

    const expectedCounts: Record<string, number> = {
      'programming-languages': 10,
      'pl-deep-book': 8,
      'ctic-lean-pl': 1,
      'ctic-lean': 1,
      'lean4-dependent-types': 10,
      'lean4-compiler-verification': 8,
      'vliw-compiler-book': 7,
    };

    for (const book of SERIES_BOOKS) {
      const count = PDF_VOLUMES.filter((v) => v.bookId === book.id).length;
      assert.equal(count, expectedCounts[book.id], `Book ${book.id} PDF count mismatch`);
      assert.equal(book.pdfCount, expectedCounts[book.id]);
    }

    const html = readFileSync(path.join(DOCS, 'index.html'), 'utf-8');
    const seenFilenames = new Set<string>();
    const seenUrls = new Set<string>();

    const validUrlPatterns: readonly RegExp[] = [
      /^https:\/\/github\.com\/Maokami\/programming-languages\/releases\/download\/pdf-latest\/pl-(?:book|part1|part2|part3|appendix-a)-(?:ko|en)\.pdf$/,
      /^https:\/\/github\.com\/Maokami\/pl-deep-book\/releases\/download\/pdf-latest\/deep-book(?:|-part1|-part2|-part3)-(?:ko|en)\.pdf$/,
      /^https:\/\/maokami\.github\.io\/ctic-lean\/print\/ctic-(?:pl-)?book-ko\.pdf$/,
      /^https:\/\/github\.com\/Maokami\/lean4-dependent-types\/releases\/download\/pdf-latest\/dt-(?:book|part1|part2|part3|part4)-(?:ko|en)\.pdf$/,
      /^https:\/\/github\.com\/Maokami\/lean4-compiler-verification\/releases\/download\/pdf-latest\/cv-(?:book|part1|part2|part3)-(?:ko|en)\.pdf$/,
      /^https:\/\/github\.com\/Maokami\/vliw-compiler-book\/releases\/download\/pdf-latest\/vliw-(?:book|part1|part2|part3|part4|part5|appendix)-ko\.pdf$/,
    ];

    for (const pdf of PDF_VOLUMES) {
      assert.ok(!seenFilenames.has(pdf.filename), `Duplicate PDF filename: ${pdf.filename}`);
      seenFilenames.add(pdf.filename);

      assert.ok(!seenUrls.has(pdf.url), `Duplicate PDF URL: ${pdf.url}`);
      seenUrls.add(pdf.url);

      assert.ok(
        pdf.url.endsWith(`/${pdf.filename}`),
        `PDF URL ${pdf.url} must end with /${pdf.filename}`,
      );
      assert.ok(
        validUrlPatterns.some((re) => re.test(pdf.url)),
        `PDF URL does not match verified release/print asset pattern: ${pdf.url}`,
      );
      assert.ok(
        html.includes(`href="${pdf.url}"`),
        `docs/index.html bookshelf is missing PDF link: ${pdf.url}`,
      );
    }
  });

  test('validates unified cross-series search index (docs/assets/series-index.json)', () => {
    const payload = validateCommittedIndex();
    assert.equal(payload.counts.books, 7);
    assert.ok(payload.counts.chapters >= 140, `Expected >= 140 chapters, got ${payload.counts.chapters}`);
    assert.ok(payload.counts.glossaries >= 7);
    assert.equal(payload.counts.leanSources, 6);
    assert.ok(payload.counts.workbooks >= 60);
    assert.equal(payload.counts.pdfs, 45);

    const ids = new Set<string>();
    for (const entry of payload.entries) {
      assert.ok(!ids.has(entry.id), `Duplicate index entry ID: ${entry.id}`);
      ids.add(entry.id);
      assert.ok(entry.titleKo.length > 0, `Empty titleKo on ${entry.id}`);
      assert.ok(entry.titleEn.length > 0, `Empty titleEn on ${entry.id}`);
      assert.match(entry.urlKo, /^https:\/\/(?:maokami\.github\.io\/|github\.com\/Maokami\/)/);
      assert.match(entry.urlEn, /^https:\/\/(?:maokami\.github\.io\/|github\.com\/Maokami\/)/);
    }

    for (const repo of [
      'programming-languages',
      'pl-deep-book',
      'ctic-lean',
      'lean4-dependent-types',
      'lean4-compiler-verification',
      'vliw-compiler-book',
    ] as const) {
      const snap = payload.snapshots[repo];
      assert.ok(snap, `Missing snapshot for ${repo}`);
      assert.match(snap.sourceCommit, /^[0-9a-f]{40}$/);
      assert.equal(snap.releaseJsonUrl, `https://maokami.github.io/${repo}/release.json`);
    }
  });

  test('covers every self-hosted font in docs/assets/THIRD-PARTY-NOTICES.txt', () => {
    const noticesPath = path.join(DOCS, 'assets', 'THIRD-PARTY-NOTICES.txt');
    assert.ok(existsSync(noticesPath), 'docs/assets/THIRD-PARTY-NOTICES.txt must exist');
    const notices = readFileSync(noticesPath, 'utf-8');

    const fontsDir = path.join(DOCS, 'assets', 'fonts');
    const fontFiles = readdirSync(fontsDir).filter((f) => f.endsWith('.woff2'));
    assert.ok(fontFiles.length >= 3, 'Expected Pretendard and JuliaMono woff2 font files');

    for (const fontFile of fontFiles) {
      assert.ok(
        notices.includes(`assets/fonts/${fontFile}`),
        `THIRD-PARTY-NOTICES.txt must document assets/fonts/${fontFile}`,
      );
    }

    assert.match(notices, /Kil Hyung-jin/);
    assert.match(notices, /cormullion/);
    assert.match(notices, /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.match(notices, /CC BY 4\.0/);
    assert.match(notices, /Apache License 2\.0/);
  });

  test('verifies SVG v2 node bounding-box separation and bilingual command-palette search ranking', () => {
    const html = readFileSync(path.join(DOCS, 'index.html'), 'utf-8');
    const rectRegex =
      /<rect class="svg-node-box" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g;
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    let m: RegExpExecArray | null;
    while ((m = rectRegex.exec(html)) !== null) {
      boxes.push({
        x: Number(m[1]),
        y: Number(m[2]),
        w: Number(m[3]),
        h: Number(m[4]),
      });
    }
    assert.equal(boxes.length, 7, 'Must render 7 SVG v2 textbook node bounding boxes');

    // Assert zero overlap and >= 24px gap between any pair of SVG textbook nodes
    for (let i = 0; i < boxes.length; i += 1) {
      const a = boxes[i]!;
      assert.ok(a.x >= 14 && a.x + a.w <= 1126, 'SVG node within horizontal swimlanes');
      assert.ok(a.y >= 48 && a.y + a.h <= 460, 'SVG node within vertical swimlanes');
      for (let j = i + 1; j < boxes.length; j += 1) {
        const b = boxes[j]!;
        const separatedX = a.x + a.w + 24 <= b.x || b.x + b.w + 24 <= a.x;
        const separatedY = a.y + a.h + 24 <= b.y || b.y + b.h + 24 <= a.y;
        assert.ok(
          separatedX || separatedY,
          `SVG node boxes ${i} and ${j} overlap or have insufficient margin`,
        );
      }
    }

    // Verify unified cross-series bilingual search ranking across key queries
    const payload = validateCommittedIndex();
    const kleeneHits = searchSeriesEntries(payload.entries, 'Kleene', 'all', 'ko');
    assert.ok(kleeneHits.length >= 2, 'Expected Kleene matches in series index');
    assert.ok(
      kleeneHits.some((e) => e.bookId === 'ctic-lean-pl'),
      'Kleene search must surface Mathematics of Programming Languages',
    );

    const nbeHits = searchSeriesEntries(payload.entries, 'NbE', 'all', 'en');
    assert.ok(
      nbeHits.some((e) => e.bookId === 'lean4-dependent-types'),
      'NbE search must surface Dependent Types in Lean 4',
    );

    const sepLogicHits = searchSeriesEntries(payload.entries, '분리 논리', 'chapter', 'ko');
    assert.ok(
      sepLogicHits.some((e) => e.bookId === 'pl-deep-book'),
      'Korean Separation Logic query must surface PL Deep Book chapter',
    );

    const moduloHits = searchSeriesEntries(payload.entries, 'Modulo', 'chapter', 'en');
    assert.ok(
      moduloHits.some((e) => e.bookId === 'vliw-compiler-book'),
      'Modulo query must surface VLIW & Accelerator Compiler Architecture',
    );

    const pdfOnlyHits = searchSeriesEntries(payload.entries, '', 'pdf', 'ko');
    assert.equal(pdfOnlyHits.length, 45, 'PDF category filter must return all 45 PDF volumes');

    assert.equal(
      highlightQuery('A.3 Kleene Fixed Point <script>', ['kleene']),
      'A.3 <mark class="palette-hit">Kleene</mark> Fixed Point &lt;script&gt;',
    );
  });
});
