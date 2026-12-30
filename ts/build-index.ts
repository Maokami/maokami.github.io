#!/usr/bin/env node
/**
 * Deterministically builds docs/assets/series-index.json by inspecting the 6 local
 * sibling repositories under /root/projects/{programming-languages,pl-deep-book,
 * ctic-lean,lean4-dependent-types,lean4-compiler-verification,vliw-compiler-book}.
 *
 * Pass --check to assert zero drift against the committed index (when sibling
 * checkouts exist locally) or to validate the committed index schema in CI.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PDF_VOLUMES, SERIES_BOOKS } from './series-catalog.ts';
import type {
  BookId,
  IndexEntryKind,
  RepoSlug,
  RepoSnapshotMeta,
  SeriesIndexEntry,
  SeriesIndexPayload,
} from './types.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');
export const PROJECTS_DIR = path.resolve(ROOT, '..');
export const INDEX_OUT = path.join(ROOT, 'docs', 'assets', 'series-index.json');

const REPOS: readonly RepoSlug[] = [
  'programming-languages',
  'pl-deep-book',
  'ctic-lean',
  'lean4-dependent-types',
  'lean4-compiler-verification',
  'vliw-compiler-book',
];

const RELEASE_URLS: Record<RepoSlug, string> = {
  'programming-languages': 'https://maokami.github.io/programming-languages/release.json',
  'pl-deep-book': 'https://maokami.github.io/pl-deep-book/release.json',
  'ctic-lean': 'https://maokami.github.io/ctic-lean/release.json',
  'lean4-dependent-types': 'https://maokami.github.io/lean4-dependent-types/release.json',
  'lean4-compiler-verification': 'https://maokami.github.io/lean4-compiler-verification/release.json',
  'vliw-compiler-book': 'https://maokami.github.io/vliw-compiler-book/release.json',
};

function parseLeanDoc(filePath: string): { title: string; slug: string | null } | null {
  if (!existsSync(filePath)) {
    return null;
  }
  const src = readFileSync(filePath, 'utf-8');
  const docMatch = /^#doc\s+\(Manual\)\s+"([^"]+)"/m.exec(src);
  if (!docMatch || docMatch[1] === undefined) {
    return null;
  }
  const fileMatch = /^file\s*:=\s*"([^"]+)"/m.exec(src);
  return {
    title: docMatch[1].trim(),
    slug: fileMatch && fileMatch[1] !== undefined ? fileMatch[1].trim() : null,
  };
}

function stripLeadingNumber(title: string): string {
  return title.replace(/^(?:0(?:\.|장)\s+|\d+장\.\s+|부록\s+[A-Z]\.\s+)/, '').trim();
}

function parseHtmlH1(filePath: string): string | null {
  if (!existsSync(filePath)) {
    return null;
  }
  const html = readFileSync(filePath, 'utf-8');
  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (!h1Match || h1Match[1] === undefined) {
    return null;
  }
  return h1Match[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function readRepoCommit(repoDir: string, _repo: RepoSlug): string {
  for (const ref of ['origin/main', 'HEAD']) {
    try {
      return execFileSync('git', ['-C', repoDir, 'rev-parse', ref], {
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .trim()
        .toLowerCase();
    } catch {
      // Fall through to next ref candidate
    }
  }
  throw new Error(`Unable to resolve git commit in ${repoDir}`);
}

function countLeanFilesRecursive(dir: string): number {
  if (!existsSync(dir)) {
    return 0;
  }
  let count = 0;
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const item of entries) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      count += countLeanFilesRecursive(full);
    } else if (item.isFile() && item.name.endsWith('.lean')) {
      count += 1;
    }
  }
  return count;
}

export function allSiblingReposPresent(projectsDir: string = PROJECTS_DIR): boolean {
  return REPOS.every((repo) => existsSync(path.join(projectsDir, repo)));
}

function buildBookOverviewEntries(): SeriesIndexEntry[] {
  return SERIES_BOOKS.map((book) => ({
    id: `book:${book.id}`,
    bookId: book.id,
    kind: 'book',
    code: book.code,
    titleKo: book.title.ko,
    titleEn: book.title.en,
    subtitleKo: book.subtitle.ko,
    subtitleEn: book.subtitle.en,
    urlKo: book.siteUrlKo,
    urlEn: book.siteUrlEn,
    langBadge: book.languages.length === 2 ? 'KO/EN' : 'KO',
    keywords: [book.repo, book.code, ...book.tracks],
  }));
}

function buildProgrammingLanguagesEntries(repoDir: string): SeriesIndexEntry[] {
  const entries: SeriesIndexEntry[] = [];
  const baseEn = 'https://maokami.github.io/programming-languages';
  const baseKo = 'https://maokami.github.io/programming-languages/ko';
  const bookDir = path.join(repoDir, 'verso', 'PLBook');
  const transDir = path.join(bookDir, 'Translations');

  for (const part of [1, 2, 3] as const) {
    const enDoc = parseLeanDoc(path.join(bookDir, `Part${part}Intro.lean`));
    const koDoc = parseLeanDoc(path.join(transDir, `Part${part}Intro.lean`));
    const slug = `part-${part}`;
    entries.push({
      id: `pl:part:${part}`,
      bookId: 'programming-languages',
      kind: 'part',
      code: `Part ${part}`,
      titleKo: koDoc?.title ?? `${part}부 들어가며`,
      titleEn: enDoc?.title ?? `Part ${part} Introduction`,
      subtitleKo: '프로그래밍 언어 이론 · 부 길잡이',
      subtitleEn: 'Programming Languages · Part Overview',
      urlKo: `${baseKo}/${slug}/`,
      urlEn: `${baseEn}/${slug}/`,
      langBadge: 'KO/EN',
      keywords: ['IMP', 'STLC', 'PCF', `part-${part}`],
    });
  }

  const workbookChapters = new Set<number>([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20, 22, 24, 29, 31, 32,
  ]);

  for (let ch = 1; ch <= 37; ch += 1) {
    const pad = String(ch).padStart(2, '0');
    const enDoc = parseLeanDoc(path.join(bookDir, `Ch${pad}.lean`));
    const koDoc = parseLeanDoc(path.join(transDir, `Ch${pad}.lean`));
    if (!enDoc) {
      throw new Error(`Missing PLBook/Ch${pad}.lean`);
    }
    const slugEn = enDoc.slug ?? `chapter-${pad}`;
    const slugKo = `chapter-${pad}`;
    const partLabelKo =
      ch <= 13 ? '1부 IMP와 세 가지 의미론' : ch <= 29 ? '2부 함수와 타입' : '3부 논리 관계와 PCF';
    const partLabelEn =
      ch <= 13
        ? 'Part 1 · IMP & Three Semantics'
        : ch <= 29
          ? 'Part 2 · Functions & Types'
          : 'Part 3 · Logical Relations & PCF';

    entries.push({
      id: `pl:ch:${pad}`,
      bookId: 'programming-languages',
      kind: 'chapter',
      code: `Ch ${pad}`,
      titleKo: `${ch}장 · ${koDoc?.title ?? enDoc.title}`,
      titleEn: `Session ${ch} · ${enDoc.title}`,
      subtitleKo: `프로그래밍 언어 이론 · ${partLabelKo}`,
      subtitleEn: `Programming Languages · ${partLabelEn}`,
      urlKo: koDoc ? `${baseKo}/${slugKo}/` : `${baseEn}/${slugEn}/`,
      urlEn: `${baseEn}/${slugEn}/`,
      langBadge: koDoc ? 'KO/EN' : 'EN',
      keywords: [
        `ch${pad}`,
        `chapter-${pad}`,
        `session ${ch}`,
        `${ch}장`,
        ...(workbookChapters.has(ch) ? ['lean workbook', '워크북'] : []),
      ],
    });
  }

  for (let a = 1; a <= 7; a += 1) {
    const enDoc = parseLeanDoc(path.join(bookDir, `AppA${a}.lean`));
    const koDoc = parseLeanDoc(path.join(transDir, `AppA${a}.lean`));
    if (!enDoc) {
      throw new Error(`Missing PLBook/AppA${a}.lean`);
    }
    const slugEn = enDoc.slug ?? `appendix-a${a}`;
    const slugKo = `appendix-a${a}`;
    entries.push({
      id: `pl:app:a${a}`,
      bookId: 'programming-languages',
      kind: 'chapter',
      code: `App A.${a}`,
      titleKo: `부록 A.${a} · ${koDoc?.title ?? enDoc.title}`,
      titleEn: `Appendix A.${a} · ${enDoc.title}`,
      subtitleKo: '프로그래밍 언어 이론 · 부록 A · IMP 컴파일러와 정적 분석',
      subtitleEn: 'Programming Languages · Appendix A · IMP Compiler & Static Analysis',
      urlKo: koDoc ? `${baseKo}/${slugKo}/` : `${baseEn}/${slugEn}/`,
      urlEn: `${baseEn}/${slugEn}/`,
      langBadge: koDoc ? 'KO/EN' : 'EN',
      keywords: [`a.${a}`, `appendix-a${a}`, 'compiler', 'static analysis', '정적 분석', '스택 기계'],
    });
  }

  const refCards: readonly {
    slug: string;
    code: string;
    ko: string;
    en: string;
    kw: readonly string[];
  }[] = [
    {
      slug: 'glossary',
      code: 'GLOSSARY',
      ko: '프로그래밍 언어 이론 · 영한 용어집',
      en: 'Programming Languages · Bilingual Glossary',
      kw: ['glossary', '용어집', 'terminology'],
    },
    {
      slug: 'imp-card',
      code: 'CARD-IMP',
      ko: 'IMP 언어 참조 카드 (구문 · 추론 규칙 · 의미론)',
      en: 'IMP Language Reference Card (Syntax & Semantics)',
      kw: ['imp', 'language card', '언어 카드', 'hoare'],
    },
    {
      slug: 'machine-card',
      code: 'CARD-VM',
      ko: '스택 기계 참조 카드 (명령어 · 컴파일 규칙)',
      en: 'Stack Machine Reference Card',
      kw: ['stack machine', '스택 기계', '언어 카드'],
    },
    {
      slug: 'lambda-card',
      code: 'CARD-λ',
      ko: '람다 언어 참조 카드 (STLC · 서브타이핑 · PCF)',
      en: 'Lambda Language Reference Card (STLC, Subtyping & PCF)',
      kw: ['lambda', 'stlc', 'pcf', '람다 카드'],
    },
  ];
  for (const card of refCards) {
    entries.push({
      id: `pl:ref:${card.slug}`,
      bookId: 'programming-languages',
      kind: 'glossary',
      code: card.code,
      titleKo: card.ko,
      titleEn: card.en,
      subtitleKo: '프로그래밍 언어 이론 · 참조 자료',
      subtitleEn: 'Programming Languages · Reference Material',
      urlKo: `${baseKo}/${card.slug}/`,
      urlEn: `${baseEn}/${card.slug}/`,
      langBadge: 'KO/EN',
      keywords: card.kw,
    });
  }

  entries.push(
    {
      id: 'pl:lean:index',
      bookId: 'programming-languages',
      kind: 'lean-source',
      code: 'LEAN-PL',
      titleKo: '프로그래밍 언어 이론 · Lean 4 기계화 소스 뷰어 (IMP · STLC · Hoare · CEK)',
      titleEn: 'Programming Languages · Lean 4 Mechanized Source Viewer',
      subtitleKo: '구문 강조 및 타입 호버 지원 Lean 4 모듈 전체 색인',
      subtitleEn: 'Syntax-highlighted Lean 4 modules: Arithmetic, Denotation, Equivalence, Hoare, STLC, Subtyping, CEK',
      urlKo: `${baseEn}/lean/`,
      urlEn: `${baseEn}/lean/`,
      langBadge: 'KO/EN',
      keywords: ['lean', 'Hoare.html', 'STLC.html', 'Denotation.html', 'CEK.html', 'Subtyping.html'],
    },
    {
      id: 'pl:workbook:imp-stlc',
      bookId: 'programming-languages',
      kind: 'workbook',
      code: 'WB-PL',
      titleKo: '프로그래밍 언어 이론 · 브라우저 Lean 4 실습 워크북 (22개 장 지원)',
      titleEn: 'Programming Languages · Interactive Lean 4 Chapter Workbooks (22 Sessions)',
      subtitleKo: '1–12, 16–20, 22, 24, 29, 31–32장 내장 Lean 플레이그라운드 실습 시트',
      subtitleEn: 'In-browser Lean 4 Playground sheets across Sessions 1–12, 16–20, 22, 24, 29 & 31–32',
      urlKo: `${baseKo}/chapter-01/`,
      urlEn: `${baseEn}/chapter-01/`,
      langBadge: 'KO/EN',
      keywords: ['workbook', '워크북', 'lean playground', 'session-01', '실습'],
    },
  );

  return entries;
}

function deepChapterCodeFromSlug(slug: string): string {
  const raw = slug.replace(/^(?:chapter|workbook)-/, '');
  return raw.toUpperCase();
}

function buildPlDeepBookEntries(repoDir: string): SeriesIndexEntry[] {
  const entries: SeriesIndexEntry[] = [];
  const baseEn = 'https://maokami.github.io/pl-deep-book';
  const baseKo = 'https://maokami.github.io/pl-deep-book/ko';
  const koDir = path.join(repoDir, 'verso', 'DeepBook');
  const enDir = path.join(repoDir, 'verso', 'DeepBookEn');
  const leanCount = countLeanFilesRecursive(path.join(repoDir, 'lean', 'PLDeep'));

  const parts: readonly {
    id: string;
    code: string;
    ko: string;
    en: string;
    firstSlug: string;
  }[] = [
    {
      id: 'part1',
      code: 'Part I',
      ko: 'Part I · 증명의 기초와 귀납 구조 (W01–W08)',
      en: 'Part I · Foundations of Proof & Inductive Structure (W01–W08)',
      firstSlug: 'chapter-w01',
    },
    {
      id: 'part2',
      code: 'Part II',
      ko: 'Part II · 핵심 프로그래밍 언어 이론 (M2–M8, 29개 장)',
      en: 'Part II · Core Programming Language Theory (M2–M8, 29 Chapters)',
      firstSlug: 'chapter-m2-1',
    },
    {
      id: 'part3',
      code: 'Part III',
      ko: 'Part III · 심화 연구 트랙: 동시성·약한 메모리·검증 컴파일러 (TB-1–TB-6)',
      en: 'Part III · Advanced Semantics & Verified Compiler Track (TB-1–TB-6)',
      firstSlug: 'chapter-tb-1',
    },
  ];
  for (const p of parts) {
    entries.push({
      id: `deep:${p.id}`,
      bookId: 'pl-deep-book',
      kind: 'part',
      code: p.code,
      titleKo: p.ko,
      titleEn: p.en,
      subtitleKo: '프로그램을 읽는 수학 (PL Deep Book)',
      subtitleEn: 'PL Deep Book · Part Entry',
      urlKo: `${baseKo}/${p.firstSlug}/`,
      urlEn: `${baseEn}/${p.firstSlug}/`,
      langBadge: 'KO/EN',
      keywords: [p.code, p.firstSlug],
    });
  }

  for (let i = 1; i <= 95; i += 1) {
    const pad = String(i).padStart(2, '0');
    const koDoc = parseLeanDoc(path.join(koDir, `Ch${pad}.lean`));
    const enDoc = parseLeanDoc(path.join(enDir, `Ch${pad}.lean`));
    if (!koDoc || !koDoc.slug) {
      continue;
    }
    const slug = koDoc.slug;
    const titleKo = koDoc.title;
    const titleEn = enDoc?.title ?? koDoc.title;

    if (slug === 'sources') {
      continue;
    }
    if (slug === 'glossary') {
      entries.push({
        id: 'deep:ref:glossary',
        bookId: 'pl-deep-book',
        kind: 'glossary',
        code: 'GLOSSARY',
        titleKo: `프로그램을 읽는 수학 · ${titleKo}`,
        titleEn: `PL Deep Book · ${titleEn}`,
        subtitleKo: '프로그램을 읽는 수학 · 한영 대역 용어집',
        subtitleEn: 'PL Deep Book · Bilingual Glossary',
        urlKo: `${baseKo}/glossary/`,
        urlEn: `${baseEn}/glossary/`,
        langBadge: 'KO/EN',
        keywords: ['glossary', '용어집', 'pl-deep-book'],
      });
      continue;
    }

    if (slug.startsWith('workbook-')) {
      const code = deepChapterCodeFromSlug(slug);
      entries.push({
        id: `deep:wb:${slug}`,
        bookId: 'pl-deep-book',
        kind: 'workbook',
        code: `WB ${code}`,
        titleKo: titleKo,
        titleEn: titleEn,
        subtitleKo: '프로그램을 읽는 수학 · 별책 추가 연습 워크북',
        subtitleEn: 'PL Deep Book · Companion Exercise Workbook',
        urlKo: `${baseKo}/${slug}/`,
        urlEn: `${baseEn}/${slug}/`,
        langBadge: 'KO/EN',
        keywords: [slug, code.toLowerCase(), 'workbook', '추가 연습', '워크북'],
      });
      continue;
    }

    const isCoreChapter = slug.startsWith('chapter-');
    const code = isCoreChapter ? deepChapterCodeFromSlug(slug) : slug.toUpperCase();
    entries.push({
      id: `deep:ch:${slug}`,
      bookId: 'pl-deep-book',
      kind: 'chapter',
      code,
      titleKo: isCoreChapter ? `${code} · ${titleKo}` : titleKo,
      titleEn: isCoreChapter ? `${code} · ${titleEn}` : titleEn,
      subtitleKo: isCoreChapter
        ? '프로그램을 읽는 수학 (PL Deep Book) · 본편 장'
        : '프로그램을 읽는 수학 (PL Deep Book) · 학습 길잡이',
      subtitleEn: isCoreChapter
        ? 'PL Deep Book · Core Chapter'
        : 'PL Deep Book · Study Guide & Diagnostic',
      urlKo: `${baseKo}/${slug}/`,
      urlEn: `${baseEn}/${slug}/`,
      langBadge: 'KO/EN',
      keywords: [slug, code.toLowerCase(), 'pl-deep-book'],
    });
  }

  entries.push({
    id: 'deep:lean:index',
    bookId: 'pl-deep-book',
    kind: 'lean-source',
    code: 'LEAN-DEEP',
    titleKo: `프로그램을 읽는 수학 · Lean 4 형식화 모듈 전체 뷰어 (${leanCount}개 모듈)`,
    titleEn: `PL Deep Book · Mechanized Lean 4 Source Viewer (${leanCount} Modules)`,
    subtitleKo: 'W01–W08, M2–M8, TB-1–TB-6 및 실습(Labs) Lean 4 증명 코드 전체 수록',
    subtitleEn: 'Complete syntax-highlighted Lean 4 proofs across W01–W08, M2–M8, TB-1–TB-6 & Labs',
    urlKo: `${baseEn}/lean/`,
    urlEn: `${baseEn}/lean/`,
    langBadge: 'KO/EN',
    keywords: ['lean', '137 modules', 'PLDeep', 'separation logic', 'logical relations', 'session types'],
  });

  return entries;
}

function buildCticLeanEntries(repoDir: string): SeriesIndexEntry[] {
  const entries: SeriesIndexEntry[] = [];
  const baseCtic = 'https://maokami.github.io/ctic-lean';
  const basePl = 'https://maokami.github.io/ctic-lean/pl';

  const ch1Sections: readonly {
    file: string;
    slug: string;
    sec: string;
    en: string;
    wbId: string;
  }[] = [
    {
      file: 'Categories.lean',
      slug: 'categories',
      sec: '§1.1',
      en: 'Abstract and Concrete Categories',
      wbId: 'ch1-s1',
    },
    {
      file: 'Duality.lean',
      slug: 'duality',
      sec: '§1.2',
      en: 'Duality, Monomorphisms & Epimorphisms',
      wbId: 'ch1-s2',
    },
    {
      file: 'Functors.lean',
      slug: 'functoriality',
      sec: '§1.3',
      en: 'Functoriality (Covariant & Contravariant Functors)',
      wbId: 'ch1-s3',
    },
    {
      file: 'Naturality.lean',
      slug: 'naturality',
      sec: '§1.4',
      en: 'Naturality & Natural Transformations',
      wbId: 'ch1-s4',
    },
    {
      file: 'Equivalence.lean',
      slug: 'equivalence',
      sec: '§1.5',
      en: 'Equivalence of Categories',
      wbId: 'ch1-s5',
    },
    {
      file: 'DiagramChase.lean',
      slug: 'diagram-chase',
      sec: '§1.6',
      en: 'The Art of the Diagram Chase & Initial/Terminal Objects',
      wbId: 'ch1-s6',
    },
    {
      file: 'TwoCategory.lean',
      slug: 'two-category',
      sec: '§1.7',
      en: 'Functor Categories & The 2-Category Cat',
      wbId: 'ch1-s7',
    },
  ];

  // Book 3: Mathematics of Programming Languages (ctic-lean/pl/)
  const prelimDoc = parseLeanDoc(path.join(repoDir, 'Book', 'Prelim.lean'));
  const plCh1Doc = parseLeanDoc(path.join(repoDir, 'Book', 'Ch1.lean'));
  const intADoc = parseLeanDoc(path.join(repoDir, 'Book', 'IntA.lean'));

  entries.push(
    {
      id: 'ctic-pl:ch:how-to-read',
      bookId: 'ctic-lean-pl',
      kind: 'chapter',
      code: 'GUIDE',
      titleKo: '이 책을 읽는 법 · 8부 마스터 지도와 범주론↔PL 대응 사전',
      titleEn: 'How to Read This Book · 8-Part Master Map & CT↔PL Dictionary',
      subtitleKo: '프로그래밍 언어의 수학 (ctic-lean/pl/)',
      subtitleEn: 'Mathematics of Programming Languages (KO)',
      urlKo: `${basePl}/how-to-read/`,
      urlEn: `${basePl}/how-to-read/`,
      langBadge: 'KO',
      keywords: ['reynolds', 'master map', 'dictionary', '대응 사전'],
    },
    {
      id: 'ctic-pl:ch:prelim',
      bookId: 'ctic-lean-pl',
      kind: 'chapter',
      code: 'Prelim',
      titleKo: `준비 장 · ${prelimDoc?.title ?? '집합, 관계, 대수, 그리고 Lean 4'}`,
      titleEn: 'Preliminaries · Sets, Relations, Algebras, and Lean 4',
      subtitleKo: '프로그래밍 언어의 수학 (ctic-lean/pl/)',
      subtitleEn: 'Mathematics of Programming Languages (KO)',
      urlKo: `${basePl}/prelim/`,
      urlEn: `${basePl}/prelim/`,
      langBadge: 'KO',
      keywords: ['prelim', '준비', 'sets', 'relations'],
    },
    {
      id: 'ctic-pl:ch:ch1',
      bookId: 'ctic-lean-pl',
      kind: 'part',
      code: 'Ch 1',
      titleKo: `제1장 · ${plCh1Doc?.title ?? 'Category, functor, natural transformation'}`,
      titleEn: 'Chapter 1 · Categories, Functors & Natural Transformations (PL Track)',
      subtitleKo: '프로그래밍 언어의 수학 · 1부 기반 범주론',
      subtitleEn: 'Mathematics of Programming Languages · Part 1 Category Theory',
      urlKo: `${basePl}/ch1/`,
      urlEn: `${basePl}/ch1/`,
      langBadge: 'KO',
      keywords: ['category', 'functor', 'natural transformation', '범주론'],
    },
  );

  for (const sec of ch1Sections) {
    const doc = parseLeanDoc(path.join(repoDir, 'Book', 'Ch1', sec.file));
    entries.push(
      {
        id: `ctic-pl:ch:${sec.slug}`,
        bookId: 'ctic-lean-pl',
        kind: 'chapter',
        code: sec.sec,
        titleKo: `${sec.sec} · ${doc?.title ?? sec.en}`,
        titleEn: `${sec.sec} · ${sec.en} (PL Track)`,
        subtitleKo: '프로그래밍 언어의 수학 · 제1장',
        subtitleEn: 'Mathematics of Programming Languages · Chapter 1',
        urlKo: `${basePl}/ch1/${sec.slug}/`,
        urlEn: `${basePl}/ch1/${sec.slug}/`,
        langBadge: 'KO',
        keywords: [sec.sec, sec.slug, 'category theory', 'reynolds'],
      },
      {
        id: `ctic-pl:wb:${sec.wbId}`,
        bookId: 'ctic-lean-pl',
        kind: 'workbook',
        code: `WB ${sec.sec}`,
        titleKo: `${sec.sec} Lean 4 연습문제 워크북 (${doc?.title ?? sec.slug})`,
        titleEn: `${sec.sec} Interactive Lean 4 Workbook (${sec.en})`,
        subtitleKo: '프로그래밍 언어의 수학 · 브라우저 Lean 워크북',
        subtitleEn: 'Mathematics of Programming Languages · Lean 4 Workbook',
        urlKo: `${basePl}/workbooks/${sec.wbId}.lean`,
        urlEn: `${basePl}/workbooks/${sec.wbId}.lean`,
        langBadge: 'KO',
        keywords: ['workbook', '워크북', sec.wbId, sec.slug],
      },
    );
  }

  entries.push({
    id: 'ctic-pl:part:intA',
    bookId: 'ctic-lean-pl',
    kind: 'part',
    code: 'Int A',
    titleKo: intADoc?.title ?? 'PL 연결 A: initial algebra 의미론',
    titleEn: 'PL Interlude A · Initial Algebra Semantics & Boundary of while',
    subtitleKo: '프로그래밍 언어의 수학 · Reynolds 1.2절과 도메인 이론 연결',
    subtitleEn: 'Mathematics of Programming Languages · Reynolds §1.2 & Domain Theory',
    urlKo: `${basePl}/intA/`,
    urlEn: `${basePl}/intA/`,
    langBadge: 'KO',
    keywords: ['initial algebra', 'catamorphism', 'kleene', '초기 대수'],
  });

  const intASections: readonly {
    file: string;
    slug: string;
    code: string;
    en: string;
    wbId: string;
  }[] = [
    {
      file: 'Algebras.lean',
      slug: 'a1-algebras',
      code: 'A.1',
      en: 'A.1 Signature Functors, F-Algebras & Unique Catamorphisms (Lambek’s Lemma)',
      wbId: 'intA-a1',
    },
    {
      file: 'Logic.lean',
      slug: 'a2-logic',
      code: 'A.2',
      en: 'A.2 Reynolds §1.2 Semantic Equations as Initial Algebra Homomorphisms',
      wbId: 'intA-a2',
    },
    {
      file: 'Commands.lean',
      slug: 'a3-commands',
      code: 'A.3',
      en: 'A.3 IMP Command Semantics, ω-cpos & Kleene Least Fixed Point for while',
      wbId: 'intA-a3',
    },
  ];

  for (const aSec of intASections) {
    const doc = parseLeanDoc(path.join(repoDir, 'Book', 'IntA', aSec.file));
    entries.push(
      {
        id: `ctic-pl:ch:${aSec.slug}`,
        bookId: 'ctic-lean-pl',
        kind: 'chapter',
        code: aSec.code,
        titleKo: doc?.title ?? aSec.en,
        titleEn: aSec.en,
        subtitleKo: '프로그래밍 언어의 수학 · PL 연결 A',
        subtitleEn: 'Mathematics of Programming Languages · PL Interlude A',
        urlKo: `${basePl}/intA/${aSec.slug}/`,
        urlEn: `${basePl}/intA/${aSec.slug}/`,
        langBadge: 'KO',
        keywords: [aSec.code, aSec.slug, 'initial algebra', 'kleene', 'cpo', 'catamorphism', 'while'],
      },
      {
        id: `ctic-pl:wb:${aSec.wbId}`,
        bookId: 'ctic-lean-pl',
        kind: 'workbook',
        code: `WB ${aSec.code}`,
        titleKo: `${aSec.code} Lean 4 실습 워크북 (${doc?.title ?? aSec.slug})`,
        titleEn: `${aSec.code} Lean 4 Workbook (${aSec.en})`,
        subtitleKo: '프로그래밍 언어의 수학 · 초기 대수·Kleene 고정점 워크북',
        subtitleEn: 'Mathematics of Programming Languages · Lean 4 Workbook',
        urlKo: `${basePl}/workbooks/${aSec.wbId}.lean`,
        urlEn: `${basePl}/workbooks/${aSec.wbId}.lean`,
        langBadge: 'KO',
        keywords: ['workbook', '워크북', aSec.wbId, 'kleene', 'initial algebra'],
      },
    );
  }

  entries.push(
    {
      id: 'ctic-pl:ref:glossary',
      bookId: 'ctic-lean-pl',
      kind: 'glossary',
      code: 'GLOSSARY',
      titleKo: '프로그래밍 언어의 수학 · 범주론·도메인 이론 용어집',
      titleEn: 'Mathematics of Programming Languages · Category & Domain Theory Glossary',
      subtitleKo: '프로그래밍 언어의 수학 (ctic-lean/pl/)',
      subtitleEn: 'Mathematics of Programming Languages (KO)',
      urlKo: `${basePl}/glossary/`,
      urlEn: `${basePl}/glossary/`,
      langBadge: 'KO',
      keywords: ['glossary', '용어집', '범주론', '도메인 이론'],
    },
    {
      id: 'ctic-pl:lean:index',
      bookId: 'ctic-lean-pl',
      kind: 'lean-source',
      code: 'LEAN-CTiC-PL',
      titleKo: '프로그래밍 언어의 수학 · Lean 4 소스 뷰어 (CTiC/ · Dom/Kleene · PL/Imp)',
      titleEn: 'Mathematics of Programming Languages · Lean 4 Source Viewer (CTiC/, Dom/, PL/)',
      subtitleKo: '초기 대수, Kleene 최소 고정점, IMP 의미론 Lean 4 형식화 모듈',
      subtitleEn: 'Custom Lean 4 category theory, ω-cpo Kleene fixed point, and IMP initial algebra modules',
      urlKo: `${basePl}/lean/`,
      urlEn: `${basePl}/lean/`,
      langBadge: 'KO',
      keywords: ['lean', 'CTiC', 'Dom', 'Kleene', 'PL__Imp'],
    },
  );

  // Book 4: Category Theory in Context (ctic-lean/)
  const riehlCh1Doc = parseLeanDoc(path.join(repoDir, 'Riehl', 'Ch1.lean'));
  entries.push(
    {
      id: 'ctic:ch:how-to-read',
      bookId: 'ctic-lean',
      kind: 'chapter',
      code: 'GUIDE',
      titleKo: '이 책을 읽는 법 · 보편성질 지도와 공유 CTiC/ 라이브러리 안내',
      titleEn: 'How to Read · Universal Property Map & Shared CTiC/ Library Guide',
      subtitleKo: '맥락 속의 범주론 (Emily Riehl 동반서)',
      subtitleEn: 'Category Theory in Context (Lean 4 Companion)',
      urlKo: `${baseCtic}/how-to-read/`,
      urlEn: `${baseCtic}/how-to-read/`,
      langBadge: 'KO',
      keywords: ['riehl', 'universal property', '보편성질'],
    },
    {
      id: 'ctic:ch:reading-lean',
      bookId: 'ctic-lean',
      kind: 'chapter',
      code: 'PRIMER',
      titleKo: 'Lean을 읽는 법 · 타입, 명제와 증명, 정의상 같음, Structure와 Class',
      titleEn: 'How to Read Lean 4 · Types, Propositions, Equality, Structures & Typeclasses',
      subtitleKo: '맥락 속의 범주론 · 수학 독자를 위한 Lean 4 입문',
      subtitleEn: 'Category Theory in Context · Lean 4 Primer for Mathematicians',
      urlKo: `${baseCtic}/reading-lean/`,
      urlEn: `${baseCtic}/reading-lean/`,
      langBadge: 'KO',
      keywords: ['reading lean', 'lean 입문', 'typeclass', 'propext'],
    },
    {
      id: 'ctic:part:ch1',
      bookId: 'ctic-lean',
      kind: 'part',
      code: 'Ch 1',
      titleKo: `제1장 · ${riehlCh1Doc?.title ?? 'Category, functor, natural transformation'}`,
      titleEn: 'Chapter 1 · Categories, Functors, Naturality (Riehl Ch. 1)',
      subtitleKo: '맥락 속의 범주론 (ctic-lean/)',
      subtitleEn: 'Category Theory in Context (KO)',
      urlKo: `${baseCtic}/ch1/`,
      urlEn: `${baseCtic}/ch1/`,
      langBadge: 'KO',
      keywords: ['riehl', 'category theory in context'],
    },
  );

  for (const sec of ch1Sections) {
    const doc = parseLeanDoc(path.join(repoDir, 'Riehl', 'Ch1', sec.file));
    entries.push({
      id: `ctic:ch:${sec.slug}`,
      bookId: 'ctic-lean',
      kind: 'chapter',
      code: sec.sec,
      titleKo: `${sec.sec} · ${doc?.title ?? sec.en} (Riehl 원전 트랙)`,
      titleEn: `${sec.sec} · ${sec.en} (Riehl Companion Track)`,
      subtitleKo: '맥락 속의 범주론 · Emily Riehl 제1장',
      subtitleEn: 'Category Theory in Context · Chapter 1',
      urlKo: `${baseCtic}/ch1/${sec.slug}/`,
      urlEn: `${baseCtic}/ch1/${sec.slug}/`,
      langBadge: 'KO',
      keywords: [sec.sec, sec.slug, 'riehl', '범주론'],
    });
  }

  entries.push(
    {
      id: 'ctic:ref:glossary',
      bookId: 'ctic-lean',
      kind: 'glossary',
      code: 'GLOSSARY',
      titleKo: '맥락 속의 범주론 · 범주론 용어집',
      titleEn: 'Category Theory in Context · Terminology Glossary',
      subtitleKo: '맥락 속의 범주론 (ctic-lean/)',
      subtitleEn: 'Category Theory in Context (KO)',
      urlKo: `${baseCtic}/glossary/`,
      urlEn: `${baseCtic}/glossary/`,
      langBadge: 'KO',
      keywords: ['glossary', '용어집', 'riehl'],
    },
    {
      id: 'ctic:lean:index',
      bookId: 'ctic-lean',
      kind: 'lean-source',
      code: 'LEAN-CTiC',
      titleKo: '맥락 속의 범주론 · 공유 CTiC/ 및 Riehl 예제 Lean 4 소스 뷰어',
      titleEn: 'Category Theory in Context · Shared CTiC/ & Riehl Examples Lean 4 Viewer',
      subtitleKo: '군·위상·쌍대공간·Brouwer 고정점·궤도–안정자 범주론 형식화 모듈',
      subtitleEn: 'Mechanized Lean 4 modules for Riehl Chapter 1 theorems and mathematical examples',
      urlKo: `${baseCtic}/lean/`,
      urlEn: `${baseCtic}/lean/`,
      langBadge: 'KO',
      keywords: ['lean', 'CTiC', 'Riehl', 'Brouwer', 'Equivalence'],
    },
  );

  return entries;
}

function buildDependentTypesEntries(repoDir: string): SeriesIndexEntry[] {
  const entries: SeriesIndexEntry[] = [];
  const baseEn = 'https://maokami.github.io/lean4-dependent-types';
  const baseKo = 'https://maokami.github.io/lean4-dependent-types/ko';
  const dtDir = path.join(repoDir, 'verso', 'DTBook');
  const transDir = path.join(dtDir, 'Translations');

  for (const part of [1, 2, 3, 4] as const) {
    const enDoc = parseLeanDoc(path.join(dtDir, `Part${part}Intro.lean`));
    const koDoc = parseLeanDoc(path.join(transDir, `Part${part}Intro.lean`));
    const slug = `part-${part}`;
    entries.push({
      id: `dt:part:${part}`,
      bookId: 'lean4-dependent-types',
      kind: 'part',
      code: `Part ${part}`,
      titleKo: koDoc?.title ?? `${part}부 길잡이`,
      titleEn: enDoc?.title ?? `Part ${part} Overview`,
      subtitleKo: '만들며 배우는 의존 타입 · 부 길잡이',
      subtitleEn: 'Dependent Types in Lean 4 · Part Overview',
      urlKo: `${baseKo}/${slug}/`,
      urlEn: `${baseEn}/${slug}/`,
      langBadge: 'KO/EN',
      keywords: [`part-${part}`, 'dependent types', '의존 타입'],
    });
  }

  for (let ch = 1; ch <= 11; ch += 1) {
    const pad = String(ch).padStart(2, '0');
    const enDoc = parseLeanDoc(path.join(dtDir, `Ch${pad}.lean`));
    const koDoc = parseLeanDoc(path.join(transDir, `Ch${pad}.lean`));
    if (!enDoc) {
      throw new Error(`Missing DTBook/Ch${pad}.lean`);
    }
    const slug = enDoc.slug ?? `chapter-${pad}`;
    entries.push(
      {
        id: `dt:ch:${pad}`,
        bookId: 'lean4-dependent-types',
        kind: 'chapter',
        code: `Ch ${pad}`,
        titleKo: `${ch}장 · ${koDoc?.title ?? enDoc.title}`,
        titleEn: `Chapter ${ch} · ${enDoc.title}`,
        subtitleKo: '만들며 배우는 의존 타입 (Lean 4)',
        subtitleEn: 'Dependent Types in Lean 4',
        urlKo: `${baseKo}/${slug}/`,
        urlEn: `${baseEn}/${slug}/`,
        langBadge: 'KO/EN',
        keywords: [`ch${pad}`, slug, 'dependent types', 'Id-J', 'NbE', '의존 타입'],
      },
      {
        id: `dt:wb:${pad}`,
        bookId: 'lean4-dependent-types',
        kind: 'workbook',
        code: `WB ${pad}`,
        titleKo: `${ch}장 인터랙티브 Lean 4 워크북 (연습 + 과제 · 한/영 4종): ${koDoc?.title ?? enDoc.title}`,
        titleEn: `Chapter ${ch} Interactive Lean 4 Workbooks (Exercise & Homework · EN/KO): ${enDoc.title}`,
        subtitleKo: '만들며 배우는 의존 타입 · 44개 워크북 시리즈',
        subtitleEn: 'Dependent Types in Lean 4 · 44-Workbook Series',
        urlKo: `${baseKo}/${slug}/#exercises`,
        urlEn: `${baseEn}/${slug}/#exercises`,
        langBadge: 'KO/EN',
        keywords: ['workbook', '워크북', `chapter-${pad}-exercise`, `chapter-${pad}-homework`],
      },
    );
  }

  entries.push(
    {
      id: 'dt:ref:glossary',
      bookId: 'lean4-dependent-types',
      kind: 'glossary',
      code: 'GLOSSARY',
      titleKo: '만들며 배우는 의존 타입 · 영한 용어집',
      titleEn: 'Dependent Types in Lean 4 · Bilingual Glossary',
      subtitleKo: '만들며 배우는 의존 타입',
      subtitleEn: 'Dependent Types in Lean 4',
      urlKo: `${baseKo}/glossary/`,
      urlEn: `${baseEn}/glossary/`,
      langBadge: 'KO/EN',
      keywords: ['glossary', '용어집', 'dependent types'],
    },
    {
      id: 'dt:lean:index',
      bookId: 'lean4-dependent-types',
      kind: 'lean-source',
      code: 'LEAN-DT',
      titleKo: '만들며 배우는 의존 타입 · Lean 4 커널·메타이론 소스 뷰어 (Simple · Dep · NbE · Safety)',
      titleEn: 'Dependent Types in Lean 4 · Mechanized Kernel & Metatheory Source Viewer',
      subtitleKo: '단순/의존 언어 정의, 양방향 타입 검사기, 병렬 환원 합류성 Lean 4 코드',
      subtitleEn: 'Simple, SimpleMeta, Dep, DepMeta, Ch11Parallel & Ch11Safety Lean 4 modules',
      urlKo: `${baseEn}/lean/ko/`,
      urlEn: `${baseEn}/lean/`,
      langBadge: 'KO/EN',
      keywords: ['lean', 'Dep.html', 'DepMeta.html', 'Ch11Parallel.html', 'Ch11Safety.html', 'NbE'],
    },
  );

  return entries;
}

function buildCompilerVerificationEntries(repoDir: string): SeriesIndexEntry[] {
  const entries: SeriesIndexEntry[] = [];
  const baseEn = 'https://maokami.github.io/lean4-compiler-verification';
  const baseKo = 'https://maokami.github.io/lean4-compiler-verification/ko';
  const bookDir = path.join(repoDir, 'verso', 'ToyJaxBook');
  const transDir = path.join(bookDir, 'Translations');

  const prefaceEn = parseLeanDoc(path.join(bookDir, 'Preface.lean'));
  const prefaceKo = parseLeanDoc(path.join(transDir, 'Preface.lean'));
  entries.push({
    id: 'cv:ch:preface',
    bookId: 'lean4-compiler-verification',
    kind: 'chapter',
    code: 'Preface',
    titleKo: prefaceKo?.title ?? '서문 · 이 교재가 증명하는 컴파일러',
    titleEn: prefaceEn?.title ?? 'Preface',
    subtitleKo: 'Lean 4와 컴파일러 검증 · 시작하기',
    subtitleEn: 'Compiler Verification in Lean 4 · Getting Started',
    urlKo: `${baseKo}/preface/`,
    urlEn: `${baseEn}/preface/`,
    langBadge: 'KO/EN',
    keywords: ['preface', '서문', 'compiler verification'],
  });

  for (const part of [1, 2, 3] as const) {
    const enDoc = parseLeanDoc(path.join(bookDir, `Part${part}Intro.lean`));
    const koDoc = parseLeanDoc(path.join(transDir, `Part${part}Intro.lean`));
    const slug = `part-${part}`;
    entries.push({
      id: `cv:part:${part}`,
      bookId: 'lean4-compiler-verification',
      kind: 'part',
      code: `Part ${part}`,
      titleKo: koDoc?.title ?? `제${part}부 들어가며`,
      titleEn: enDoc?.title ?? `Part ${part} Introduction`,
      subtitleKo: 'Lean 4와 컴파일러 검증 · 부 길잡이',
      subtitleEn: 'Compiler Verification in Lean 4 · Part Overview',
      urlKo: `${baseKo}/${slug}/`,
      urlEn: `${baseEn}/${slug}/`,
      langBadge: 'KO/EN',
      keywords: [`part-${part}`, 'simulation', 'stack machine'],
    });
  }

  for (let ch = 0; ch <= 10; ch += 1) {
    const pad = String(ch).padStart(2, '0');
    const enDoc = parseLeanDoc(path.join(bookDir, `Ch${pad}.lean`));
    const koDoc = parseLeanDoc(path.join(transDir, `Ch${pad}.lean`));
    if (!enDoc) {
      throw new Error(`Missing ToyJaxBook/Ch${pad}.lean`);
    }
    const slug = enDoc.slug ?? `chapter-${pad}`;
    const cleanEn = stripLeadingNumber(enDoc.title);
    const cleanKo = stripLeadingNumber(koDoc?.title ?? cleanEn);
    entries.push({
      id: `cv:ch:${pad}`,
      bookId: 'lean4-compiler-verification',
      kind: 'chapter',
      code: `Ch ${pad}`,
      titleKo: `${ch}장 · ${cleanKo}`,
      titleEn: `Chapter ${ch} · ${cleanEn}`,
      subtitleKo: 'Lean 4와 컴파일러 검증',
      subtitleEn: 'Compiler Verification in Lean 4',
      urlKo: `${baseKo}/${slug}/`,
      urlEn: `${baseEn}/${slug}/`,
      langBadge: 'KO/EN',
      keywords: [`ch${pad}`, slug, 'compiler verification', 'simulation', '시뮬레이션'],
    });
  }

  entries.push(
    {
      id: 'cv:ref:glossary',
      bookId: 'lean4-compiler-verification',
      kind: 'glossary',
      code: 'GLOSSARY',
      titleKo: 'Lean 4와 컴파일러 검증 · 영한 용어집 (63개 핵심 용어)',
      titleEn: 'Compiler Verification in Lean 4 · Bilingual Glossary (63 Terms)',
      subtitleKo: 'Lean 4와 컴파일러 검증',
      subtitleEn: 'Compiler Verification in Lean 4',
      urlKo: `${baseKo}/glossary/`,
      urlEn: `${baseEn}/glossary/`,
      langBadge: 'KO/EN',
      keywords: ['glossary', '용어집', 'simulation'],
    },
    {
      id: 'cv:lean:index',
      bookId: 'lean4-compiler-verification',
      kind: 'lean-source',
      code: 'LEAN-CV',
      titleKo: 'Lean 4와 컴파일러 검증 · 검증된 컴파일러 Lean 4 소스 뷰어 (Ch00–Ch10)',
      titleEn: 'Compiler Verification in Lean 4 · Grouped Lean 4 Source Viewer (Ch00–Ch10)',
      subtitleKo: '행렬 평가기, 최적화기, 스택 기계 코드 생성기, 시뮬레이션 정리 전체 코드',
      subtitleEn: 'Complete mechanized Lean 4 compiler pipeline from Ch00 to Ch10 simulation theorems',
      urlKo: `${baseEn}/lean/`,
      urlEn: `${baseEn}/lean/`,
      langBadge: 'KO/EN',
      keywords: ['lean', 'ToyJaxBook', 'forward simulation', 'backward simulation'],
    },
    {
      id: 'cv:wb:practice',
      bookId: 'lean4-compiler-verification',
      kind: 'workbook',
      code: 'WB-CV',
      titleKo: 'Lean 4와 컴파일러 검증 · 67개 실습 파일 & practice.zip 워크북',
      titleEn: 'Compiler Verification in Lean 4 · 67 Practice Exercises & Starter Archive',
      subtitleKo: '로컬 Lake 프로젝트 및 브라우저 Lean 플레이그라운드 연동 실습',
      subtitleEn: 'Downloadable Lean 4 practice sheets and browser Playground exercises',
      urlKo: `${baseKo}/practice/`,
      urlEn: `${baseEn}/practice/`,
      langBadge: 'KO/EN',
      keywords: ['practice', 'workbook', '실습 파일', 'practice.zip'],
    },
  );

  return entries;
}

function buildVliwEntries(repoDir: string): SeriesIndexEntry[] {
  const entries: SeriesIndexEntry[] = [];
  const base = 'https://maokami.github.io/vliw-compiler-book/course';
  const courseDir = path.join(repoDir, 'course');

  const vliwParts: readonly {
    id: string;
    code: string;
    ko: string;
    en: string;
    firstFile: string;
  }[] = [
    {
      id: 'part1',
      code: 'Part 1',
      ko: '제1부 · 기계와 컴파일러의 계약 (1–3장)',
      en: 'Part 1 · The VLIW Machine & Compiler Contract (Ch 1–3)',
      firstFile: 'ch01-ilp.html',
    },
    {
      id: 'part2',
      code: 'Part 2',
      ko: '제2부 · 기본 블록과 루프 스케줄링 (4–7장)',
      en: 'Part 2 · Basic Block & Modulo Loop Scheduling (Ch 4–7)',
      firstFile: 'ch04-deps.html',
    },
    {
      id: 'part3',
      code: 'Part 3',
      ko: '제3부 · 일반 VLIW 확장: 영역·루프·클러스터·ISA (8–11장)',
      en: 'Part 3 · General VLIW Extensions: Regions, Clusters & ISA (Ch 8–11)',
      firstFile: 'ch08-regions.html',
    },
    {
      id: 'part4',
      code: 'Part 4',
      ko: '제4부 · AI · 텐서 가속기 타일 파이프라인과 비동기 실행 (12–13장)',
      en: 'Part 4 · AI & Tensor Accelerator Tile Pipelines & Async DMA (Ch 12–13)',
      firstFile: 'ch12-tiles.html',
    },
    {
      id: 'part5',
      code: 'Part 5',
      ko: '제5부 · 컴파일러 신뢰성·번역 검증과 최신 연구 지도 (14–15장)',
      en: 'Part 5 · Compiler Trust, Translation Validation & Research Map (Ch 14–15)',
      firstFile: 'ch14-trust.html',
    },
  ];
  for (const part of vliwParts) {
    entries.push({
      id: `vliw:${part.id}`,
      bookId: 'vliw-compiler-book',
      kind: 'part',
      code: part.code,
      titleKo: part.ko,
      titleEn: part.en,
      subtitleKo: 'VLIW 및 가속기 컴파일러 아키텍처',
      subtitleEn: 'VLIW & Accelerator Compiler Architecture (KO)',
      urlKo: `${base}/${part.firstFile}`,
      urlEn: `${base}/${part.firstFile}`,
      langBadge: 'KO',
      keywords: ['vliw', part.code],
    });
  }

  const chapters: readonly {
    file: string;
    code: string;
    en: string;
    kw: readonly string[];
  }[] = [
    {
      file: 'ch01-ilp.html',
      code: 'Ch 01',
      en: 'Chapter 1 · Instruction-Level Parallelism and VLIW',
      kw: ['ilp', 'packet', 'superscalar', 'vliw'],
    },
    {
      file: 'ch02-machine.html',
      code: 'Ch 02',
      en: 'Chapter 2 · Machine Model: Latency, Occupancy & Reservation Tables',
      kw: ['reservation table', '예약표', 'latency'],
    },
    {
      file: 'ch03-contract.html',
      code: 'Ch 03',
      en: 'Chapter 3 · The Hardware–Compiler Contract (NUAL vs EQ)',
      kw: ['contract', 'nual', 'hazard'],
    },
    {
      file: 'ch04-deps.html',
      code: 'Ch 04',
      en: 'Chapter 4 · Dependence Graphs (RAW, WAR, WAW & Critical Path)',
      kw: ['dag', 'dependence graph', '의존성 그래프'],
    },
    {
      file: 'ch05-list.html',
      code: 'Ch 05',
      en: 'Chapter 5 · List Scheduling & Height-Based Heuristics',
      kw: ['list scheduling', '리스트 스케줄링'],
    },
    {
      file: 'ch06-modulo.html',
      code: 'Ch 06',
      en: 'Chapter 6 · Software Pipelining & Modulo Scheduling (ResMII, RecMII, II)',
      kw: ['modulo scheduling', '모듈로 스케줄링', 'software pipelining', 'II'],
    },
    {
      file: 'ch07-registers.html',
      code: 'Ch 07',
      en: 'Chapter 7 · Register Allocation, Live Ranges & Rotating Registers',
      kw: ['register allocation', '레지스터', 'spilling'],
    },
    {
      file: 'ch08-regions.html',
      code: 'Ch 08',
      en: 'Chapter 8 · Beyond Basic Blocks: Trace, Superblock & Hyperblock Scheduling',
      kw: ['trace', 'superblock', 'hyperblock', 'predication'],
    },
    {
      file: 'ch09-loops.html',
      code: 'Ch 09',
      en: 'Chapter 9 · Loop Transformations & Memory Aliasing',
      kw: ['loop unrolling', 'memory dependence', 'alias'],
    },
    {
      file: 'ch10-clusters.html',
      code: 'Ch 10',
      en: 'Chapter 10 · Clustered VLIW & Cross-Cluster Copy Insertion',
      kw: ['clustered vliw', '클러스터', 'partitioning'],
    },
    {
      file: 'ch11-isa.html',
      code: 'Ch 11',
      en: 'Chapter 11 · ISA Support: Predication, Hardware Loops, Code Size & Compatibility',
      kw: ['isa', 'predication', 'code compression'],
    },
    {
      file: 'ch12-tiles.html',
      code: 'Ch 12',
      en: 'Chapter 12 · Tensor/Tile Pipelines, Ping-Pong Double Buffering & SRAM',
      kw: ['tile', 'tensor', 'double buffering', '타일 파이프라인', 'accelerator'],
    },
    {
      file: 'ch13-async.html',
      code: 'Ch 13',
      en: 'Chapter 13 · Variable Latency, Completion Flags, Bounded Queues & Async DMA',
      kw: ['async', 'dma', 'completion flag', '비동기'],
    },
    {
      file: 'ch14-trust.html',
      code: 'Ch 14',
      en: 'Chapter 14 · Compiler Trust, Schedule Checkers, Translation Validation & ILP/SAT',
      kw: ['translation validation', 'compiler trust', '검증', 'ilp'],
    },
    {
      file: 'ch15-sota.html',
      code: 'Ch 15',
      en: 'Chapter 15 · Open-Source Implementations (LLVM/Hexagon, MLIR) & Research Map',
      kw: ['llvm', 'hexagon', 'mlir', 'sota'],
    },
    {
      file: 'apA-walkthrough.html',
      code: 'App A',
      en: 'Appendix A · End-to-End Kernel Walkthrough: From C Loop to VLIW Packets',
      kw: ['walkthrough', '부록 A', 'packet'],
    },
    {
      file: 'apB-hexagon.html',
      code: 'App B',
      en: 'Appendix B · Capstone Lab: Lowering C to Qualcomm Hexagon VLIW Packets',
      kw: ['hexagon', '부록 B', 'capstone'],
    },
  ];

  for (const ch of chapters) {
    const h1 = parseHtmlH1(path.join(courseDir, ch.file));
    if (!h1) {
      throw new Error(`Missing H1 in vliw-compiler-book/course/${ch.file}`);
    }
    entries.push({
      id: `vliw:ch:${ch.file.replace(/\.html$/, '')}`,
      bookId: 'vliw-compiler-book',
      kind: 'chapter',
      code: ch.code,
      titleKo: h1,
      titleEn: ch.en,
      subtitleKo: 'VLIW 및 가속기 컴파일러 아키텍처',
      subtitleEn: 'VLIW & Accelerator Compiler Architecture (KO)',
      urlKo: `${base}/${ch.file}`,
      urlEn: `${base}/${ch.file}`,
      langBadge: 'KO',
      keywords: [...ch.kw, ch.file.replace(/\.html$/, '')],
    });
  }

  entries.push(
    {
      id: 'vliw:ref:glossary',
      bookId: 'vliw-compiler-book',
      kind: 'glossary',
      code: 'GLOSSARY',
      titleKo: 'VLIW 및 가속기 컴파일러 · 용어집',
      titleEn: 'VLIW & Accelerator Compiler Architecture · Glossary',
      subtitleKo: 'VLIW 및 가속기 컴파일러 아키텍처',
      subtitleEn: 'VLIW & Accelerator Compiler Architecture (KO)',
      urlKo: `${base}/glossary.html`,
      urlEn: `${base}/glossary.html`,
      langBadge: 'KO',
      keywords: ['glossary', '용어집', 'vliw'],
    },
    {
      id: 'vliw:ref:cheatsheet',
      bookId: 'vliw-compiler-book',
      kind: 'glossary',
      code: 'CHEATSHEET',
      titleKo: 'VLIW 컴파일러 · 한 장 요약 참조 시트 (MII · 예약표 · 타일 공식)',
      titleEn: 'VLIW Compiler · One-Page Reference Cheatsheet (MII, Reservation Tables & Tiles)',
      subtitleKo: 'VLIW 및 가속기 컴파일러 아키텍처',
      subtitleEn: 'VLIW & Accelerator Compiler Architecture (KO)',
      urlKo: `${base}/cheatsheet.html`,
      urlEn: `${base}/cheatsheet.html`,
      langBadge: 'KO',
      keywords: ['cheatsheet', '한 장 요약', 'MII'],
    },
    {
      id: 'vliw:wb:widgets',
      bookId: 'vliw-compiler-book',
      kind: 'workbook',
      code: 'LAB-VLIW',
      titleKo: 'VLIW 사이클 정확도 인터랙티브 스케줄러 실습 (예약표 · 모듈로 II · 타일 버퍼링)',
      titleEn: 'Interactive Cycle-Accurate VLIW & Tile Pipeline Widgets',
      subtitleKo: '브라우저에서 지연·슬롯·버퍼를 조작하며 사이클 타임라인 즉시 검증',
      subtitleEn: 'Manipulate latencies, issue slots, and ping-pong buffers live in the browser',
      urlKo: `${base}/ch06-modulo.html`,
      urlEn: `${base}/ch06-modulo.html`,
      langBadge: 'KO',
      keywords: ['widget', 'interactive', 'modulo', 'double buffering', '위젯'],
    },
  );

  return entries;
}

function buildPdfIndexEntries(): SeriesIndexEntry[] {
  const bookById = new Map<BookId, (typeof SERIES_BOOKS)[number]>(
    SERIES_BOOKS.map((b) => [b.id, b]),
  );
  return PDF_VOLUMES.map((pdf) => {
    const book = bookById.get(pdf.bookId);
    if (!book) {
      throw new Error(`Unknown bookId on PDF ${pdf.id}`);
    }
    return {
      id: `pdf:${pdf.filename}`,
      bookId: pdf.bookId,
      kind: 'pdf',
      code: `PDF · ${pdf.lang.toUpperCase()}`,
      titleKo: `${book.title.ko} — ${pdf.label.ko} (${pdf.filename})`,
      titleEn: `${book.title.en} — ${pdf.label.en} (${pdf.filename})`,
      subtitleKo: pdf.scope.ko,
      subtitleEn: pdf.scope.en,
      urlKo: pdf.url,
      urlEn: pdf.url,
      langBadge: pdf.lang === 'ko' ? 'KO' : 'EN',
      keywords: ['pdf', 'download', 'a4', pdf.filename, pdf.volumeKind, pdf.repo],
    };
  });
}

function countByKind(
  entries: readonly SeriesIndexEntry[],
  kind: IndexEntryKind,
): number {
  return entries.filter((e) => e.kind === kind).length;
}

export function generateSeriesIndex(projectsDir: string = PROJECTS_DIR): SeriesIndexPayload {
  const snapshots = {} as Record<RepoSlug, RepoSnapshotMeta>;
  for (const repo of REPOS) {
    const repoDir = path.join(projectsDir, repo);
    if (!existsSync(repoDir)) {
      throw new Error(`Missing sibling repository directory: ${repoDir}`);
    }
    snapshots[repo] = {
      repo,
      releaseJsonUrl: RELEASE_URLS[repo],
      sourceCommit: readRepoCommit(repoDir, repo),
    };
  }

  const entries: SeriesIndexEntry[] = [
    ...buildBookOverviewEntries(),
    ...buildProgrammingLanguagesEntries(path.join(projectsDir, 'programming-languages')),
    ...buildPlDeepBookEntries(path.join(projectsDir, 'pl-deep-book')),
    ...buildCticLeanEntries(path.join(projectsDir, 'ctic-lean')),
    ...buildDependentTypesEntries(path.join(projectsDir, 'lean4-dependent-types')),
    ...buildCompilerVerificationEntries(path.join(projectsDir, 'lean4-compiler-verification')),
    ...buildVliwEntries(path.join(projectsDir, 'vliw-compiler-book')),
    ...buildPdfIndexEntries(),
  ];

  const seenIds = new Set<string>();
  for (const entry of entries) {
    if (seenIds.has(entry.id)) {
      throw new Error(`Duplicate index entry ID: ${entry.id}`);
    }
    seenIds.add(entry.id);
  }

  return {
    schemaVersion: 1,
    counts: {
      books: countByKind(entries, 'book'),
      parts: countByKind(entries, 'part'),
      chapters: countByKind(entries, 'chapter'),
      glossaries: countByKind(entries, 'glossary'),
      leanSources: countByKind(entries, 'lean-source'),
      workbooks: countByKind(entries, 'workbook'),
      pdfs: countByKind(entries, 'pdf'),
      total: entries.length,
    },
    snapshots,
    entries,
  };
}

export function validateCommittedIndex(indexPath: string = INDEX_OUT): SeriesIndexPayload {
  if (!existsSync(indexPath)) {
    throw new Error(`Missing committed series index: ${indexPath}`);
  }
  const parsed = JSON.parse(readFileSync(indexPath, 'utf-8')) as SeriesIndexPayload;
  if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.entries)) {
    throw new Error('Invalid series-index.json schemaVersion or entries array');
  }
  if (parsed.counts.books !== 7) {
    throw new Error(`Expected 7 books in series-index.json, got ${parsed.counts.books}`);
  }
  if (parsed.counts.chapters < 140) {
    throw new Error(`Expected >= 140 chapters in series-index.json, got ${parsed.counts.chapters}`);
  }
  if (parsed.counts.pdfs !== 45) {
    throw new Error(`Expected 45 PDFs in series-index.json, got ${parsed.counts.pdfs}`);
  }
  if (parsed.counts.total !== parsed.entries.length) {
    throw new Error('Mismatched counts.total in series-index.json');
  }
  return parsed;
}

export function runBuildIndex(checkOnly: boolean): void {
  if (checkOnly && !allSiblingReposPresent()) {
    const validated = validateCommittedIndex(INDEX_OUT);
    process.stdout.write(
      `Verified committed series-index.json (${validated.counts.total} entries, ${validated.counts.chapters} chapters, ${validated.counts.pdfs} PDFs).\n`,
    );
    return;
  }

  const payload = generateSeriesIndex(PROJECTS_DIR);
  const serialized = JSON.stringify(payload, null, 2) + '\n';

  if (checkOnly) {
    if (!existsSync(INDEX_OUT)) {
      process.stderr.write('Missing docs/assets/series-index.json. Run: node --experimental-strip-types ts/build-index.ts\n');
      process.exit(1);
    }
    const existing = readFileSync(INDEX_OUT, 'utf-8');
    if (existing !== serialized) {
      process.stderr.write(
        'docs/assets/series-index.json is out of date with local sibling repositories. Run: node --experimental-strip-types ts/build-index.ts\n',
      );
      process.exit(1);
    }
    process.stdout.write(
      `Verified series-index.json matches all 6 sibling repos (${payload.counts.total} entries).\n`,
    );
    return;
  }

  mkdirSync(path.dirname(INDEX_OUT), { recursive: true });
  writeFileSync(INDEX_OUT, serialized, 'utf-8');
  process.stdout.write(
    `Generated docs/assets/series-index.json: ${payload.counts.total} total entries ` +
      `(${payload.counts.books} books, ${payload.counts.parts} parts, ${payload.counts.chapters} chapters, ` +
      `${payload.counts.glossaries} glossaries/cards, ${payload.counts.leanSources} Lean viewers, ` +
      `${payload.counts.workbooks} workbooks, ${payload.counts.pdfs} PDFs).\n`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const args = new Set(process.argv.slice(2));
  for (const arg of args) {
    if (arg !== '--check') {
      process.stderr.write(`Unknown argument: ${arg}\nUsage: node --experimental-strip-types ts/build-index.ts [--check]\n`);
      process.exit(2);
    }
  }
  runBuildIndex(args.has('--check'));
}
