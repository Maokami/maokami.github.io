import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { validateCommittedIndex } from '../ts/build-index.ts';
import {
  initSeriesPortal,
  loadSeriesIndex,
  type IndexLoaderState,
} from '../ts/portal.ts';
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

  test('clears failed series-index fetch promise, renders retryable error state, and recovers on Retry or reopen', async () => {
    const committedPayload = validateCommittedIndex();

    // Part A: Direct loadSeriesIndex state machine check (500 + network error -> recovery)
    const loaderState: IndexLoaderState = {
      indexPayload: null,
      indexLoading: null,
      indexError: false,
    };
    let attempts = 0;
    const fakeFetch = async (): Promise<{ ok: boolean; json(): Promise<unknown> }> => {
      attempts += 1;
      if (attempts === 1) {
        return { ok: false, json: async () => ({}) };
      }
      if (attempts === 2) {
        throw new Error('Temporary offline failure');
      }
      return { ok: true, json: async () => committedPayload };
    };

    const res1 = await loadSeriesIndex(loaderState, fakeFetch);
    assert.equal(res1, null);
    assert.equal(loaderState.indexLoading, null, 'indexLoading must reset to null after HTTP 500');
    assert.equal(loaderState.indexError, true);

    const res2 = await loadSeriesIndex(loaderState, fakeFetch);
    assert.equal(res2, null);
    assert.equal(loaderState.indexLoading, null, 'indexLoading must reset to null after rejection');
    assert.equal(loaderState.indexError, true);

    const res3 = await loadSeriesIndex(loaderState, fakeFetch);
    assert.ok(res3 && res3.entries.length === committedPayload.entries.length);
    assert.equal(loaderState.indexLoading, null);
    assert.equal(loaderState.indexError, false);
    assert.equal(attempts, 3);

    // Part B: Full initSeriesPortal() command-palette DOM runtime check (Retry button & reopen)
    type Listener = (ev?: unknown) => void;
    class MockEl {
      tagName: string;
      attrs = new Map<string, string>();
      listeners = new Map<string, Listener[]>();
      children: MockEl[] = [];
      textContent = '';
      value = '';
      open = false;
      hidden = false;
      placeholder = '';
      href = '';
      style: Record<string, string> = {};
      private html = '';
      private retryBtn: MockEl | null = null;
      classList = {
        classes: new Set<string>(),
        toggle: (cls: string, force?: boolean): boolean => {
          const next = force !== undefined ? force : !this.classList.classes.has(cls);
          if (next) this.classList.classes.add(cls);
          else this.classList.classes.delete(cls);
          return next;
        },
        add: (cls: string): void => {
          this.classList.classes.add(cls);
        },
        remove: (cls: string): void => {
          this.classList.classes.delete(cls);
        },
      };

      constructor(tagName: string) {
        this.tagName = tagName;
      }
      get innerHTML(): string {
        return this.html;
      }
      set innerHTML(val: string) {
        this.html = val;
        this.retryBtn = val.includes('data-palette-retry') ? new MockEl('button') : null;
      }
      setAttribute(k: string, v: string): void {
        this.attrs.set(k, v);
      }
      getAttribute(k: string): string | null {
        return this.attrs.get(k) ?? null;
      }
      hasAttribute(k: string): boolean {
        return this.attrs.has(k);
      }
      removeAttribute(k: string): void {
        this.attrs.delete(k);
      }
      addEventListener(type: string, fn: Listener): void {
        const arr = this.listeners.get(type) ?? [];
        arr.push(fn);
        this.listeners.set(type, arr);
      }
      dispatch(type: string, ev: unknown = {}): void {
        for (const fn of this.listeners.get(type) ?? []) {
          fn(ev);
        }
      }
      showModal(): void {
        this.open = true;
      }
      close(): void {
        this.open = false;
      }
      focus(): void {}
      select(): void {}
      scrollIntoView(): void {}
      querySelector(sel: string): MockEl | null {
        if (sel === '[data-palette-retry]') {
          return this.retryBtn;
        }
        return null;
      }
      querySelectorAll(_sel: string): MockEl[] {
        return [];
      }
    }

    async function runPaletteScenario(recoverMode: 'retry-button' | 'reopen-palette'): Promise<void> {
      const rootEl = new MockEl('html');
      rootEl.setAttribute('data-lang', 'en');
      const openBtn = new MockEl('button');
      openBtn.setAttribute('data-open-palette', '');
      const dialogEl = new MockEl('dialog');
      const inputEl = new MockEl('input');
      const resultsEl = new MockEl('div');
      const metaEl = new MockEl('div');

      let indexFetchCalls = 0;
      const g = globalThis as Record<string, unknown>;
      const prevWindow = g['window'];
      const prevDocument = g['document'];

      try {
        g['document'] = {
          readyState: 'complete',
          title: '',
          documentElement: rootEl,
          activeElement: null,
          addEventListener: () => {},
          querySelector: (sel: string): MockEl | null => {
            if (sel === '#command-palette') return dialogEl;
            if (sel === '#palette-input') return inputEl;
            if (sel === '#palette-results') return resultsEl;
            if (sel === '#palette-meta') return metaEl;
            return null;
          },
          querySelectorAll: (sel: string): MockEl[] => {
            if (sel === '[data-open-palette]') return [openBtn];
            return [];
          },
        };
        g['window'] = {
          localStorage: {
            getItem: () => null,
            setItem: () => {},
          },
          setTimeout: (fn: () => void) => {
            fn();
            return 0;
          },
          clearTimeout: () => {},
          addEventListener: () => {},
          fetch: async (url: string) => {
            if (url === 'assets/series-index.json') {
              indexFetchCalls += 1;
              if (indexFetchCalls === 1) {
                return { ok: false, json: async () => ({}) };
              }
              return { ok: true, json: async () => committedPayload };
            }
            return { ok: false, json: async () => ({}) };
          },
        };

        initSeriesPortal();

        // 1st open -> fetch returns 500 -> renders retryable error state (not stuck on Loading)
        openBtn.dispatch('click');
        await new Promise<void>((resolve) => {
          void Promise.resolve().then(() => Promise.resolve().then(resolve));
        });
        assert.equal(indexFetchCalls, 1);
        assert.match(resultsEl.innerHTML, /palette-error/);
        assert.match(resultsEl.innerHTML, /data-palette-retry/);
        assert.doesNotMatch(resultsEl.innerHTML, /Loading cross-series search index/);

        // Recover either via Retry button click or reopening palette
        if (recoverMode === 'retry-button') {
          const retryBtn = resultsEl.querySelector('[data-palette-retry]');
          assert.ok(retryBtn, 'Expected Retry button in error state');
          retryBtn.dispatch('click');
        } else {
          dialogEl.close();
          openBtn.dispatch('click');
        }

        await new Promise<void>((resolve) => {
          void Promise.resolve().then(() => Promise.resolve().then(resolve));
        });
        assert.equal(indexFetchCalls, 2, `Expected 2nd fetch on ${recoverMode}`);
        assert.match(resultsEl.innerHTML, /class="palette-item/);
        assert.doesNotMatch(resultsEl.innerHTML, /palette-error/);
      } finally {
        g['window'] = prevWindow;
        g['document'] = prevDocument;
      }
    }

    await runPaletteScenario('retry-button');
    await runPaletteScenario('reopen-palette');
  });

  test('guards Korean IME composition keys in command palette and enforces .pill[hidden] visibility', async () => {
    const css = readFileSync(path.join(DOCS, 'assets', 'portal.css'), 'utf-8');
    assert.match(
      css,
      /\.pill\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/,
      'portal.css must enforce display: none !important on .pill[hidden]',
    );
    assert.match(
      css,
      /(?:^|\n)\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/,
      'portal.css must enforce display: none !important on [hidden]',
    );

    const committedPayload = validateCommittedIndex();
    type Listener = (ev?: unknown) => void;

    class StubEl {
      attrs = new Map<string, string>();
      listeners = new Map<string, Listener[]>();
      textContent = '';
      value = '';
      open = false;
      hidden = false;
      placeholder = '';
      href = '';
      style: Record<string, string> = {};
      innerHTML = '';
      stepPill: StubEl | null = null;
      resultOptions: StubEl[] = [];
      classList = {
        classes: new Set<string>(),
        toggle: (cls: string, force?: boolean): boolean => {
          const next = force !== undefined ? force : !this.classList.classes.has(cls);
          if (next) this.classList.classes.add(cls);
          else this.classList.classes.delete(cls);
          return next;
        },
        add: (cls: string): void => {
          this.classList.classes.add(cls);
        },
        remove: (cls: string): void => {
          this.classList.classes.delete(cls);
        },
      };

      setAttribute(k: string, v: string): void {
        this.attrs.set(k, v);
      }
      getAttribute(k: string): string | null {
        return this.attrs.get(k) ?? null;
      }
      removeAttribute(k: string): void {
        this.attrs.delete(k);
      }
      addEventListener(type: string, fn: Listener): void {
        const arr = this.listeners.get(type) ?? [];
        arr.push(fn);
        this.listeners.set(type, arr);
      }
      dispatch(type: string, ev: unknown = {}): void {
        for (const fn of this.listeners.get(type) ?? []) {
          fn(ev);
        }
      }
      showModal(): void {
        this.open = true;
      }
      close(): void {
        this.open = false;
      }
      focus(): void {}
      select(): void {}
      scrollIntoView(): void {}
      querySelector(sel: string): StubEl | null {
        if (sel === '[data-card-step]') return this.stepPill;
        return null;
      }
      querySelectorAll(sel: string): StubEl[] {
        if (sel === '[data-result-idx]') return this.resultOptions;
        if (sel === '[data-book-card]') return cards;
        return [];
      }
    }

    const rootEl = new StubEl();
    rootEl.setAttribute('data-lang', 'ko');
    const openBtn = new StubEl();
    openBtn.setAttribute('data-open-palette', '');
    const track2Chip = new StubEl();
    track2Chip.setAttribute('data-track-chip', 'track-2');
    const allChip = new StubEl();
    allChip.setAttribute('data-track-chip', 'all');
    const dialogEl = new StubEl();
    const inputEl = new StubEl();
    const resultsEl = new StubEl();
    const metaEl = new StubEl();
    const catalogGridEl = new StubEl();

    const cards: StubEl[] = SERIES_BOOKS.map((book) => {
      const card = new StubEl();
      card.setAttribute('data-book-card', book.id);
      card.setAttribute('data-default-order', String(book.order));
      const pill = new StubEl();
      pill.hidden = true;
      card.stepPill = pill;
      return card;
    });

    // Populate two option stubs whenever resultsEl renders items so ArrowDown selection is observable
    const opt0 = new StubEl();
    const opt1 = new StubEl();
    resultsEl.resultOptions = [opt0, opt1];

    const navigatedUrls: string[] = [];
    const g = globalThis as Record<string, unknown>;
    const prevWindow = g['window'];
    const prevDocument = g['document'];

    try {
      g['document'] = {
        readyState: 'complete',
        title: '',
        documentElement: rootEl,
        activeElement: inputEl,
        addEventListener: () => {},
        querySelector: (sel: string): StubEl | null => {
          if (sel === '#command-palette') return dialogEl;
          if (sel === '#palette-input') return inputEl;
          if (sel === '#palette-results') return resultsEl;
          if (sel === '#palette-meta') return metaEl;
          if (sel === '#book-catalog-grid') return catalogGridEl;
          return null;
        },
        querySelectorAll: (sel: string): StubEl[] => {
          if (sel === '[data-open-palette]') return [openBtn];
          if (sel === '[data-track-chip]') return [allChip, track2Chip];
          return [];
        },
      };
      g['window'] = {
        localStorage: { getItem: () => null, setItem: () => {} },
        location: {
          assign: (url: string): void => {
            navigatedUrls.push(url);
          },
        },
        setTimeout: (fn: () => void) => {
          fn();
          return 0;
        },
        clearTimeout: () => {},
        addEventListener: () => {},
        fetch: async (url: string) => {
          if (url === 'assets/series-index.json') {
            return { ok: true, json: async () => committedPayload };
          }
          return { ok: false, json: async () => ({}) };
        },
      };

      initSeriesPortal();

      // Verify step pills stay hidden in default all-books view, and unhide only on active track
      for (const card of cards) {
        assert.equal(card.stepPill?.hidden, true, 'Step pill must be hidden in all-books view');
      }
      track2Chip.dispatch('click');
      const visiblePills = cards.filter((c) => !c.hidden && c.stepPill?.hidden === false);
      assert.equal(visiblePills.length, 4, 'Track 2 must reveal step pills on its 4 ordered cards');
      allChip.dispatch('click');
      for (const card of cards) {
        assert.equal(card.stepPill?.hidden, true, 'Resetting to all-books must re-hide step pills');
      }

      // Open command palette and wait for index load
      openBtn.dispatch('click');
      await new Promise<void>((resolve) => {
        void Promise.resolve().then(() => Promise.resolve().then(resolve));
      });
      assert.equal(dialogEl.open, true);

      // Composing ArrowDown & Enter (isComposing: true or keyCode: 229) must be ignored
      let preventedDuringIme = false;
      inputEl.dispatch('keydown', {
        key: 'ArrowDown',
        isComposing: true,
        keyCode: 229,
        preventDefault: () => {
          preventedDuringIme = true;
        },
      });
      inputEl.dispatch('keydown', {
        key: 'Enter',
        isComposing: true,
        keyCode: 13,
        preventDefault: () => {
          preventedDuringIme = true;
        },
      });
      inputEl.dispatch('keydown', {
        key: 'Enter',
        isComposing: false,
        keyCode: 229,
        preventDefault: () => {
          preventedDuringIme = true;
        },
      });
      assert.equal(preventedDuringIme, false, 'IME composition keys must not be preventDefaulted');
      assert.equal(dialogEl.open, true, 'IME Enter must not close the command palette');
      assert.equal(navigatedUrls.length, 0, 'IME Enter must not navigate away');

      // Non-composing ArrowDown + Enter must move selection to index 1 and navigate
      let preventedAfterIme = 0;
      inputEl.dispatch('keydown', {
        key: 'ArrowDown',
        isComposing: false,
        keyCode: 40,
        preventDefault: () => {
          preventedAfterIme += 1;
        },
      });
      assert.equal(opt1.getAttribute('aria-selected'), 'true', 'ArrowDown after IME must select second option');

      inputEl.dispatch('keydown', {
        key: 'Enter',
        isComposing: false,
        keyCode: 13,
        preventDefault: () => {
          preventedAfterIme += 1;
        },
      });
      assert.equal(preventedAfterIme, 2);
      assert.equal(dialogEl.open, false, 'Non-composing Enter must close the command palette');
      assert.equal(navigatedUrls.length, 1, 'Non-composing Enter must navigate to chosen result');
    } finally {
      g['window'] = prevWindow;
      g['document'] = prevDocument;
    }
  });

  test('resets cross-preset state between query and category shortcuts while preserving ordinary reopen state', async () => {
    const committedPayload = validateCommittedIndex();
    type Listener = (ev?: unknown) => void;

    class ShortcutEl {
      attrs = new Map<string, string>();
      listeners = new Map<string, Listener[]>();
      textContent = '';
      value = '';
      open = false;
      hidden = false;
      placeholder = '';
      href = '';
      style: Record<string, string> = {};
      innerHTML = '';
      classList = {
        classes: new Set<string>(),
        toggle: (cls: string, force?: boolean): boolean => {
          const next = force !== undefined ? force : !this.classList.classes.has(cls);
          if (next) this.classList.classes.add(cls);
          else this.classList.classes.delete(cls);
          return next;
        },
        add: (cls: string): void => {
          this.classList.classes.add(cls);
        },
        remove: (cls: string): void => {
          this.classList.classes.delete(cls);
        },
      };

      setAttribute(k: string, v: string): void {
        this.attrs.set(k, v);
      }
      getAttribute(k: string): string | null {
        return this.attrs.get(k) ?? null;
      }
      removeAttribute(k: string): void {
        this.attrs.delete(k);
      }
      addEventListener(type: string, fn: Listener): void {
        const arr = this.listeners.get(type) ?? [];
        arr.push(fn);
        this.listeners.set(type, arr);
      }
      dispatch(type: string, ev: unknown = {}): void {
        for (const fn of this.listeners.get(type) ?? []) {
          fn(ev);
        }
      }
      showModal(): void {
        this.open = true;
      }
      close(): void {
        this.open = false;
      }
      focus(): void {}
      select(): void {}
      scrollIntoView(): void {}
      querySelector(): ShortcutEl | null {
        return null;
      }
      querySelectorAll(): ShortcutEl[] {
        return [];
      }
    }

    const rootEl = new ShortcutEl();
    rootEl.setAttribute('data-lang', 'en');
    const plainOpenBtn = new ShortcutEl();
    plainOpenBtn.setAttribute('data-open-palette', '');
    const kleeneChip = new ShortcutEl();
    kleeneChip.setAttribute('data-open-palette', '');
    kleeneChip.setAttribute('data-preset-query', 'Kleene');
    const allPdfsChip = new ShortcutEl();
    allPdfsChip.setAttribute('data-open-palette', '');
    allPdfsChip.setAttribute('data-preset-cat', 'pdf');

    const tabAll = new ShortcutEl();
    tabAll.setAttribute('data-palette-cat', 'all');
    const tabPdf = new ShortcutEl();
    tabPdf.setAttribute('data-palette-cat', 'pdf');

    const dialogEl = new ShortcutEl();
    const inputEl = new ShortcutEl();
    const resultsEl = new ShortcutEl();
    const metaEl = new ShortcutEl();

    const g = globalThis as Record<string, unknown>;
    const prevWindow = g['window'];
    const prevDocument = g['document'];

    try {
      g['document'] = {
        readyState: 'complete',
        title: '',
        documentElement: rootEl,
        activeElement: null,
        addEventListener: () => {},
        querySelector: (sel: string): ShortcutEl | null => {
          if (sel === '#command-palette') return dialogEl;
          if (sel === '#palette-input') return inputEl;
          if (sel === '#palette-results') return resultsEl;
          if (sel === '#palette-meta') return metaEl;
          return null;
        },
        querySelectorAll: (sel: string): ShortcutEl[] => {
          if (sel === '[data-open-palette]') return [plainOpenBtn, kleeneChip, allPdfsChip];
          if (sel === '[data-palette-cat]') return [tabAll, tabPdf];
          return [];
        },
      };
      g['window'] = {
        localStorage: { getItem: () => null, setItem: () => {} },
        setTimeout: (fn: () => void) => {
          fn();
          return 0;
        },
        clearTimeout: () => {},
        addEventListener: () => {},
        fetch: async (url: string) => {
          if (url === 'assets/series-index.json') {
            return { ok: true, json: async () => committedPayload };
          }
          return { ok: false, json: async () => ({}) };
        },
      };

      initSeriesPortal();

      // Sequence 1: "Kleene lfp" shortcut -> close -> "All 45 PDFs" shortcut must clear query and show PDFs
      kleeneChip.dispatch('click');
      await new Promise<void>((resolve) => {
        void Promise.resolve().then(() => Promise.resolve().then(resolve));
      });
      assert.equal(inputEl.value, 'Kleene');
      assert.equal(tabAll.getAttribute('aria-pressed'), 'true');
      assert.match(resultsEl.innerHTML, /Kleene/);

      dialogEl.close();
      allPdfsChip.dispatch('click');
      await new Promise<void>((resolve) => {
        void Promise.resolve().then(() => Promise.resolve().then(resolve));
      });
      assert.equal(inputEl.value, '', 'Category preset shortcut must clear prior search query');
      assert.equal(tabPdf.getAttribute('aria-pressed'), 'true');
      const pdfCount = (resultsEl.innerHTML.match(/\brole="option"/g) ?? []).length;
      assert.equal(pdfCount, 45, 'All 45 PDFs shortcut must render all 45 PDF volumes');

      // Ordinary reopen (no preset attributes) must preserve active category ("pdf")
      dialogEl.close();
      plainOpenBtn.dispatch('click');
      await new Promise<void>((resolve) => {
        void Promise.resolve().then(() => Promise.resolve().then(resolve));
      });
      assert.equal(tabPdf.getAttribute('aria-pressed'), 'true', 'Ordinary reopen must preserve category');

      // Sequence 2: From "All 45 PDFs" -> close -> "Kleene lfp" shortcut must reset category to "all"
      dialogEl.close();
      kleeneChip.dispatch('click');
      await new Promise<void>((resolve) => {
        void Promise.resolve().then(() => Promise.resolve().then(resolve));
      });
      assert.equal(inputEl.value, 'Kleene');
      assert.equal(tabAll.getAttribute('aria-pressed'), 'true', 'Query preset must reset category to all');
      assert.equal(tabPdf.getAttribute('aria-pressed'), 'false');
      assert.match(resultsEl.innerHTML, /Kleene/);
      assert.doesNotMatch(resultsEl.innerHTML, /No matches for/);

      // Ordinary reopen after "Kleene" must preserve the "Kleene" query
      dialogEl.close();
      plainOpenBtn.dispatch('click');
      await new Promise<void>((resolve) => {
        void Promise.resolve().then(() => Promise.resolve().then(resolve));
      });
      assert.equal(inputEl.value, 'Kleene', 'Ordinary reopen must preserve query');
      assert.match(resultsEl.innerHTML, /Kleene/);
    } finally {
      g['window'] = prevWindow;
      g['document'] = prevDocument;
    }
  });
});
