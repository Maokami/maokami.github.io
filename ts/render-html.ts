import {
  GUIDED_TRACKS,
  PDF_VOLUMES,
  PREREQUISITE_EDGES,
  SERIES_BOOKS,
} from './series-catalog.ts';
import type {
  BookId,
  PdfVolumeEntry,
  SeriesBookMeta,
  SeriesIndexPayload,
} from './types.ts';

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bi(ko: string, en: string): string {
  return `<span data-ko>${esc(ko)}</span><span data-en>${esc(en)}</span>`;
}

interface SvgNodeLayout {
  readonly id: BookId;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly titleKo: string;
  readonly titleEn: string;
  readonly subKo: string;
  readonly subEn: string;
  readonly metaKo: string;
  readonly metaEn: string;
}

const SVG_NODES: readonly SvgNodeLayout[] = [
  {
    id: 'programming-languages',
    x: 28,
    y: 76,
    w: 304,
    h: 124,
    titleKo: '프로그래밍 언어 이론',
    titleEn: 'Programming Languages',
    subKo: '실행·표시·공리 의미론 · 타입 · 효과 · PCF',
    subEn: 'IMP Semantics · STLC · Effects · Logical Relations',
    metaKo: '38장 규모 + 부록 A · 한/영 · PDF 10권',
    metaEn: '38 Sessions + App. A · EN/KO · 10 PDFs',
  },
  {
    id: 'ctic-lean',
    x: 28,
    y: 322,
    w: 304,
    h: 118,
    titleKo: '맥락 속의 범주론',
    titleEn: 'Category Theory in Context',
    subKo: 'Emily Riehl 원전 절 구성 · 공유 CTiC/',
    subEn: 'Riehl Companion · Functors · Universal Properties',
    metaKo: 'Lean 입문 + 1장(§1.1–1.7) · 한국어 · PDF 1권',
    metaEn: 'Reading Lean + Ch 1 (§1.1–1.7) · KO · 1 PDF',
  },
  {
    id: 'lean4-dependent-types',
    x: 418,
    y: 62,
    w: 304,
    h: 112,
    titleKo: '만들며 배우는 의존 타입',
    titleEn: 'Dependent Types in Lean 4',
    subKo: 'Π/Σ · Id-J · NbE 양방향 검사기 · 합류성',
    subEn: 'Π/Σ · Id-J · NbE Bidirectional Checker · Safety',
    metaKo: '4부 11장 · 워크북 44개 · 한/영 · PDF 10권',
    metaEn: '4 Parts · 11 Chs · 44 Workbooks · 10 PDFs',
  },
  {
    id: 'lean4-compiler-verification',
    x: 418,
    y: 202,
    w: 304,
    h: 112,
    titleKo: 'Lean 4와 컴파일러 검증',
    titleEn: 'Compiler Verification in Lean 4',
    subKo: '최적화기 · 스택 기계 평탄화 · 전방/후방 시뮬레이션',
    subEn: 'Verified Optimizer · Stack Codegen · Simulation',
    metaKo: '3부 11장(0–10장) · 67 실습 · 한/영 · PDF 8권',
    metaEn: '3 Parts · Ch 00–10 · 67 Labs · EN/KO · 8 PDFs',
  },
  {
    id: 'ctic-lean-pl',
    x: 418,
    y: 342,
    w: 304,
    h: 112,
    titleKo: '프로그래밍 언어의 수학',
    titleEn: 'Mathematics of Programming Languages',
    subKo: 'Reynolds 초기 대수 · ω-cpo · Kleene 고정점',
    subEn: 'Initial Algebras · ω-cpos · Kleene Fixed Points',
    metaKo: '준비 + 1장 + PL 연결 A · 한국어 · PDF 1권',
    metaEn: 'Prelim + Ch 1 + Interlude A · KO · 1 PDF',
  },
  {
    id: 'pl-deep-book',
    x: 808,
    y: 72,
    w: 304,
    h: 146,
    titleKo: '프로그램을 읽는 수학 (PL Deep Book)',
    titleEn: 'PL Deep Book (Graduate PL Theory)',
    subKo: '논리 관계 · 의존 커널 · 도메인 · 분리 논리 · 세션 타입',
    subEn: 'Logical Relations · Separation Logic · Session Types',
    metaKo: '3부 9모듈 43장 · 137 Lean 모듈 · 한/영 · PDF 8권',
    metaEn: '3 Parts · 43 Chs · 137 Lean Modules · 8 PDFs',
  },
  {
    id: 'vliw-compiler-book',
    x: 808,
    y: 302,
    w: 304,
    h: 132,
    titleKo: 'VLIW 및 가속기 컴파일러 아키텍처',
    titleEn: 'VLIW & Accelerator Compilers',
    subKo: '리스트/모듈로 스케줄링 · 클러스터 · 타일 파이프라인',
    subEn: 'Modulo Scheduling · Clusters · Tensor/Tile Pipelines',
    metaKo: '5부 15장 + 부록 A·B · 사이클 위젯 · PDF 7권',
    metaEn: '5 Parts · 15 Chs + App. A/B · Widgets · 7 PDFs',
  },
];

const SVG_EDGE_PATHS: Record<string, string> = {
  'edge-pl-to-dt': 'M 332 114 C 368 114, 382 114, 418 114',
  'edge-pl-to-cv': 'M 332 146 C 374 146, 376 248, 418 248',
  'edge-pl-to-ctic-pl': 'M 332 178 C 374 178, 372 378, 418 378',
  'edge-ctic-to-ctic-pl': 'M 332 396 C 368 396, 382 414, 418 414',
  'edge-pl-to-deep': 'M 250 76 C 360 32, 710 32, 850 72',
  'edge-dt-to-cv': 'M 570 174 L 570 202',
  'edge-dt-to-deep': 'M 722 114 C 758 114, 772 114, 808 114',
  'edge-cv-to-deep': 'M 722 238 C 764 238, 766 156, 808 156',
  'edge-ctic-pl-to-deep': 'M 722 386 C 770 386, 764 196, 808 196',
  'edge-cv-to-vliw': 'M 722 278 C 764 278, 766 362, 808 362',
};

function renderCurriculumSvg(): string {
  const bookById = new Map<BookId, SeriesBookMeta>(
    SERIES_BOOKS.map((b) => [b.id, b]),
  );

  const edgesSvg = PREREQUISITE_EDGES.map((edge) => {
    const d = SVG_EDGE_PATHS[edge.id];
    if (!d) {
      throw new Error(`Missing SVG path for edge ${edge.id}`);
    }
    return `<g class="svg-edge-group" data-svg-edge="${esc(edge.id)}">
      <title>${esc(edge.label.ko)} / ${esc(edge.label.en)}</title>
      <path class="svg-edge-path" d="${d}" marker-end="url(#arrow-head)" />
    </g>`;
  }).join('\n        ');

  const nodesSvg = SVG_NODES.map((n) => {
    const book = bookById.get(n.id);
    if (!book) {
      throw new Error(`Missing book metadata for SVG node ${n.id}`);
    }
    const langTag = book.languages.length === 2 ? 'KO · EN' : 'KO';
    return `<g
          class="svg-book-node"
          data-svg-book="${esc(n.id)}"
          tabindex="0"
          role="button"
          aria-label="${esc(n.titleKo)} (${esc(n.titleEn)})"
        >
          <rect class="svg-node-box" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="7" />
          <rect class="svg-node-bar" x="${n.x}" y="${n.y}" width="5" height="${n.h}" rx="2.5" />
          <text class="svg-node-code" x="${n.x + 16}" y="${n.y + 22}">${esc(book.code)}</text>
          <text class="svg-node-lang" x="${n.x + n.w - 14}" y="${n.y + 22}" text-anchor="end">${esc(langTag)}</text>
          <g data-svg-step style="display:none">
            <rect class="svg-step-pill" x="${n.x + n.w - 72}" y="${n.y + 8}" width="58" height="19" rx="4" />
            <text class="svg-step-text" x="${n.x + n.w - 43}" y="${n.y + 21}" text-anchor="middle">STEP <tspan data-svg-step-num>1</tspan></text>
          </g>
          <text class="svg-node-title" data-ko x="${n.x + 16}" y="${n.y + 47}">${esc(n.titleKo)}</text>
          <text class="svg-node-title" data-en x="${n.x + 16}" y="${n.y + 47}">${esc(n.titleEn)}</text>
          <text class="svg-node-sub" data-ko x="${n.x + 16}" y="${n.y + 70}">${esc(n.subKo)}</text>
          <text class="svg-node-sub" data-en x="${n.x + 16}" y="${n.y + 70}">${esc(n.subEn)}</text>
          <text class="svg-node-meta" data-ko x="${n.x + 16}" y="${n.y + 96}">${esc(n.metaKo)}</text>
          <text class="svg-node-meta" data-en x="${n.x + 16}" y="${n.y + 96}">${esc(n.metaEn)}</text>
        </g>`;
  }).join('\n        ');

  return `<svg
        class="curriculum-svg"
        viewBox="0 0 1140 476"
        role="img"
        aria-labelledby="curriculum-svg-title curriculum-svg-desc"
      >
        <title id="curriculum-svg-title">7권 오픈코스웨어 커리큘럼 및 선수 의존성 그래프 / 7-Book OpenCourseWare Curriculum &amp; Prerequisite Dependency Graph</title>
        <desc id="curriculum-svg-desc">의미론과 범주론 기초(1열)에서 수리 의미론 및 Lean 4 기계화(2열)를 거쳐 대학원 연구 심화 및 VLIW·가속기 시스템 컴파일러(3열)로 이어지는 7권의 선수 학습 관계도.</desc>
        <defs>
          <marker id="arrow-head" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="context-stroke" />
          </marker>
        </defs>

        <!-- 3 Architectural Tier Swimlanes -->
        <rect class="svg-lane-rect" x="14" y="14" width="332" height="446" rx="9" />
        <text class="svg-lane-heading" data-ko x="30" y="37">I. 의미론 · 범주론 기초 (FOUNDATIONS)</text>
        <text class="svg-lane-heading" data-en x="30" y="37">I. SEMANTICS &amp; CATEGORICAL FOUNDATIONS</text>

        <rect class="svg-lane-rect" x="404" y="14" width="332" height="446" rx="9" />
        <text class="svg-lane-heading" data-ko x="420" y="37">II. 수리 의미론 · LEAN 4 기계화</text>
        <text class="svg-lane-heading" data-en x="420" y="37">II. MATHEMATICAL SEMANTICS &amp; LEAN 4</text>

        <rect class="svg-lane-rect" x="794" y="14" width="332" height="446" rx="9" />
        <text class="svg-lane-heading" data-ko x="810" y="37">III. 연구 심화 · 시스템 컴파일러</text>
        <text class="svg-lane-heading" data-en x="810" y="37">III. RESEARCH DEPTH &amp; SYSTEMS COMPILERS</text>

        <!-- Directed Prerequisite Bezier Edges -->
        ${edgesSvg}

        <!-- 7 Interactive Textbook Nodes -->
        ${nodesSvg}
      </svg>`;
}

function renderBookCard(book: SeriesBookMeta, indexPayload: SeriesIndexPayload): string {
  const snap = indexPayload.snapshots[book.repo];
  const commitFull = snap.sourceCommit;
  const commitShort = commitFull.slice(0, 7);
  const langLabel = book.languages.length === 2 ? 'KO · EN' : 'KO';
  const featuredClass = book.id === 'programming-languages' ? ' book-card--featured' : '';

  const highlightsHtml = book.highlights
    .map((h) => `<li>${bi(h.ko, h.en)}</li>`)
    .join('\n              ');

  const actionsHtml = book.quickLinks
    .map((ql, idx) => {
      const btnClass = idx === 0 ? 'btn-primary' : 'btn-secondary';
      const arrow = ql.kind === 'read' ? ' →' : ql.kind === 'repo' ? ' ↗' : '';
      return `<a
                class="${btnClass}"
                href="${esc(ql.urlKo)}"
                data-href-ko="${esc(ql.urlKo)}"
                data-href-en="${esc(ql.urlEn)}"
              >${bi(ql.label.ko + arrow, ql.label.en + arrow)}</a>`;
    })
    .join('\n              ');

  return `<article
            class="book-card${featuredClass}"
            id="book-${esc(book.id)}"
            data-book-card="${esc(book.id)}"
            data-default-order="${book.order}"
          >
            <div>
              <div class="card-meta-row">
                <div class="card-badges">
                  <span class="pill pill--step" data-card-step hidden>STEP 1</span>
                  <span class="pill pill--code">${esc(book.code)}</span>
                  <span class="pill pill--lang">${esc(langLabel)}</span>
                  <span class="pill pill--pdf">${book.pdfCount} A4 PDF${book.pdfCount > 1 ? 's' : ''}</span>
                </div>
                <a
                  class="release-badge"
                  href="${esc(`${book.repoUrl}/commit/${commitFull}`)}"
                  data-release-url="${esc(book.releaseJsonUrl)}"
                  data-repo-url="${esc(book.repoUrl)}"
                  data-release-state="snapshot"
                  title="Deployed revision (${esc(book.repo)})"
                >
                  <span class="release-dot" data-release-dot></span>
                  <span>rev</span>
                  <code data-release-sha>${esc(commitShort)}</code>
                </a>
              </div>

              <h3 class="card-title">
                <a
                  href="${esc(book.siteUrlKo)}"
                  data-href-ko="${esc(book.siteUrlKo)}"
                  data-href-en="${esc(book.siteUrlEn)}"
                >${bi(book.title.ko, book.title.en)}</a>
              </h3>
              <p class="card-subtitle">${bi(book.subtitle.ko, book.subtitle.en)}</p>
              <p class="card-stats-line">${bi(book.statsBadge.ko, book.statsBadge.en)}</p>
              <p class="card-summary">${bi(book.summary.ko, book.summary.en)}</p>
              <ul class="card-highlights">
              ${highlightsHtml}
              </ul>
            </div>

            <div class="card-actions">
              ${actionsHtml}
              <a
                class="btn-secondary"
                href="#shelf-${esc(book.id)}"
                data-open-pdf-shelf="${esc(book.id)}"
              >${bi(`PDF (${book.pdfCount}) ↓`, `PDFs (${book.pdfCount}) ↓`)}</a>
            </div>
          </article>`;
}

function renderPdfShelf(book: SeriesBookMeta, volumes: readonly PdfVolumeEntry[]): string {
  const rowsHtml = volumes
    .map(
      (v) => `<li
                class="pdf-row"
                data-pdf-item
                data-pdf-lang="${v.lang}"
                data-pdf-kind="${v.volumeKind}"
              >
                <div class="pdf-row-info">
                  <div class="pdf-row-title">
                    <span class="pill pill--lang">${v.lang.toUpperCase()}</span>
                    <span>${bi(v.label.ko, v.label.en)}</span>
                    <code class="pdf-filename">${esc(v.filename)}</code>
                  </div>
                  <div class="pdf-row-scope">${bi(v.scope.ko, v.scope.en)}</div>
                </div>
                <a class="pdf-download-link" href="${esc(v.url)}">A4 PDF ↓</a>
              </li>`,
    )
    .join('\n              ');

  return `<details
            class="reading-detail"
            id="shelf-${esc(book.id)}"
            data-pdf-shelf="${esc(book.id)}"
            open
          >
            <summary>
              <span class="shelf-summary-left">
                <span class="shelf-caret" aria-hidden="true"></span>
                <span class="pill pill--code">${esc(book.code)}</span>
                <span>${bi(book.title.ko, book.title.en)}</span>
              </span>
              <span class="pill pill--pdf" data-shelf-count>${volumes.length} PDF${
                volumes.length === 1 ? '' : 's'
              }</span>
            </summary>
            <ul class="pdf-list">
              ${rowsHtml}
            </ul>
          </details>`;
}

export function renderPortalHtml(indexPayload: SeriesIndexPayload): string {
  const trackChipsHtml = [
    `<button type="button" class="track-chip is-active" data-track-chip="all" aria-pressed="true">${bi(
      '전체 7권 커리큘럼',
      'All 7 Textbooks',
    )}</button>`,
    ...GUIDED_TRACKS.map(
      (track) =>
        `<button type="button" class="track-chip" data-track-chip="${esc(
          track.id,
        )}" aria-pressed="false">${bi(track.shortLabel.ko, track.shortLabel.en)}</button>`,
    ),
  ].join('\n          ');

  const trackBannersHtml = [
    `<div class="chapter-guide" data-track-banner="all">
          <p><strong>${bi('시리즈 전체 지도.', 'Series Overview.')}</strong> ${bi(
            '6개 저장소에 걸쳐 발간된 7권의 오픈코스웨어 교재가 기초 의미론·범주론(I열) → 수리 의미론·Lean 4 기계화(II열) → 대학원 연구 심화·시스템 컴파일러(III열)로 연결됩니다. 위 트랙 칩이나 그래프의 각 교재를 누르면 선수 경로와 추천 읽기 순서가 강조됩니다.',
            'Seven open-access textbooks across six repositories connect foundational semantics & category theory (Column I) through Lean 4 mechanization (Column II) to graduate PL theory & VLIW/accelerator compiler engineering (Column III). Select a track chip or click any node to inspect its learning sequence.',
          )}</p>
        </div>`,
    ...GUIDED_TRACKS.map((track) => {
      const chainKo = track.sequence
        .map((id, i) => {
          const b = SERIES_BOOKS.find((x) => x.id === id);
          return `${i + 1}. 《${b?.title.ko ?? id}》`;
        })
        .join(' → ');
      const chainEn = track.sequence
        .map((id, i) => {
          const b = SERIES_BOOKS.find((x) => x.id === id);
          return `${i + 1}. ${b?.title.en ?? id}`;
        })
        .join(' → ');
      return `<div class="chapter-guide" data-track-banner="${esc(track.id)}" hidden>
          <p><strong>${bi(track.title.ko, track.title.en)}.</strong> ${bi(
            track.summary.ko,
            track.summary.en,
          )}</p>
          <p><strong>${bi('권장 독서 순서:', 'Recommended Sequence:')}</strong> ${bi(
            chainKo,
            chainEn,
          )}</p>
        </div>`;
    }),
  ].join('\n        ');

  const cardsHtml = SERIES_BOOKS.map((book) => renderBookCard(book, indexPayload)).join(
    '\n          ',
  );

  const shelvesHtml = SERIES_BOOKS.map((book) => {
    const vols = PDF_VOLUMES.filter((v) => v.bookId === book.id);
    return renderPdfShelf(book, vols);
  }).join('\n          ');

  const koPdfCount = PDF_VOLUMES.filter((v) => v.lang === 'ko').length;
  const enPdfCount = PDF_VOLUMES.filter((v) => v.lang === 'en').length;
  const fullPdfCount = PDF_VOLUMES.filter((v) => v.volumeKind === 'full').length;
  const partPdfCount = PDF_VOLUMES.length - fullPdfCount;

  return `<!doctype html>
<html lang="ko" data-lang="ko" data-theme-mode="system">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>프로그래밍 언어 · 형식 검증 · 컴파일러 오픈코스웨어 시리즈 (7권 통합 허브)</title>
  <meta name="description" content="프로그래밍 언어 의미론, 범주론·도메인 이론, Lean 4 의존 타입 및 컴파일러 검증, VLIW·가속기 컴파일러 아키텍처를 아우르는 7권 오픈코스웨어 통합 허브 (155개 장·절, Lean 4 형식화, 45권 A4 PDF).">
  <link rel="canonical" href="https://maokami.github.io/">
  <script>
    (function () {
      var root = document.documentElement;
      try {
        var savedTheme = localStorage.getItem('ocw-series:theme');
        var mode = (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') ? savedTheme : 'system';
        root.setAttribute('data-theme-mode', mode);
        var sysDark = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (mode === 'dark' || (mode === 'system' && sysDark)) {
          root.setAttribute('data-textbook-dark', '');
        }
        var savedLang = localStorage.getItem('ocw-series:lang');
        var lang = (savedLang === 'en' || savedLang === 'ko') ? savedLang : 'ko';
        root.setAttribute('lang', lang);
        root.setAttribute('data-lang', lang);
      } catch (_e) {}
    })();
  </script>
  <link rel="stylesheet" href="assets/portal.css">
</head>
<body>
  <a class="skip-link" href="#main-content">${bi('본문으로 건너뛰기', 'Skip to main content')}</a>

  <header class="site-header">
    <div class="header-inner">
      <div class="brand-group">
        <span class="brand-mark" aria-hidden="true">λ⊢</span>
        <a class="brand-link" href="#top">
          ${bi('PL · Lean 4 · 컴파일러 오픈코스웨어', 'PL · Lean 4 · Compiler OpenCourseWare')}
        </a>
      </div>

      <nav class="header-nav" aria-label="Primary sections">
        <a href="#curriculum-map">${bi('커리큘럼 맵', 'Curriculum Map')}</a>
        <a href="#catalog">${bi('7권 교재 카탈로그', '7 Textbooks')}</a>
        <a href="#pdf-bookshelf">${bi('A4 PDF 서가 (45)', 'PDF Bookshelf (45)')}</a>
      </nav>

      <div class="header-controls">
        <button
          type="button"
          class="cmd-trigger-btn"
          data-open-palette
          aria-label="Open unified series search (Command+K)"
        >
          <span>⌕ ${bi('통합 검색', 'Search')}</span>
          <kbd>⌘K</kbd>
        </button>

        <div class="segmented-control" role="group" aria-label="Language toggle">
          <button type="button" class="is-active" data-set-lang="ko" aria-pressed="true">한국어</button>
          <button type="button" data-set-lang="en" aria-pressed="false">EN</button>
        </div>

        <div class="segmented-control" role="group" aria-label="Color theme">
          <button type="button" class="is-active" data-set-theme="system" aria-pressed="true">${bi('자동', 'Auto')}</button>
          <button type="button" data-set-theme="light" aria-pressed="false">${bi('밝게', 'Light')}</button>
          <button type="button" data-set-theme="dark" aria-pressed="false">${bi('어둡게', 'Dark')}</button>
        </div>
      </div>
    </div>
  </header>

  <main id="main-content" class="portal-main">
    <!-- Hero Manifesto & Unified Search Launcher -->
    <section id="top" class="hero-section">
      <p class="hero-eyebrow">
        <span>OpenCourseWare Series Hub</span>
        <span>·</span>
        <span>${bi('CC BY 4.0 & Apache-2.0 공개 교재 시리즈', 'Open-Access Textbooks & Mechanized Proofs')}</span>
      </p>

      <h1 class="hero-title">
        ${bi(
          '프로그래밍 언어 의미론에서 Lean 4 커널과 가속기 컴파일러까지',
          'From Programming Language Semantics to Lean 4 Kernels & Accelerator Compilers',
        )}
      </h1>

      <p class="hero-lead">
        ${bi(
          '작은 언어의 엄밀한 수학적 정의에서 출발해 범주론과 도메인 이론, 기계 검증된 의존 타입 검사기와 최적화 컴파일러, 그리고 실제 VLIW·AI 가속기 스케줄러까지 하나의 일관된 편집 체제와 Lean 4 형식화로 연결한 7권의 공개 교재 허브입니다.',
          'A unified seven-book open-courseware series connecting operational and denotational semantics, category and domain theory, mechanized dependent type checkers and verified compilers in Lean 4, and cycle-accurate VLIW & AI accelerator backend architecture.',
        )}
      </p>

      <div class="hero-search-row">
        <button type="button" class="hero-search-box" data-open-palette>
          <span class="hero-search-label">
            <span aria-hidden="true">⌕</span>
            <span>${bi(
              `7권 전체 ${indexPayload.counts.chapters}개 장·절, Lean 4 소스, 용어집, 워크북, 45권 PDF 즉시 검색…`,
              `Instant search across ${indexPayload.counts.chapters} chapters, Lean 4 modules, glossaries, workbooks & 45 PDFs…`,
            )}</span>
          </span>
          <span class="hero-search-shortcuts">
            <kbd>⌘K</kbd>
            <kbd>/</kbd>
          </span>
        </button>

        <div class="quick-query-bar">
          <span>${bi('빠른 탐색:', 'Try searching:')}</span>
          <button type="button" class="quick-query-chip" data-open-palette data-preset-query="Kleene">Kleene lfp</button>
          <button type="button" class="quick-query-chip" data-open-palette data-preset-query="NbE">NbE · Id-J</button>
          <button type="button" class="quick-query-chip" data-open-palette data-preset-query="분리 논리">${bi('분리 논리', 'Separation Logic')}</button>
          <button type="button" class="quick-query-chip" data-open-palette data-preset-query="initial algebra">Initial Algebra</button>
          <button type="button" class="quick-query-chip" data-open-palette data-preset-query="시뮬레이션">${bi('시뮬레이션', 'Simulation')}</button>
          <button type="button" class="quick-query-chip" data-open-palette data-preset-query="modulo">Modulo II</button>
          <button type="button" class="quick-query-chip" data-open-palette data-preset-cat="pdf">${bi('전체 45권 PDF', 'All 45 PDFs')}</button>
        </div>
      </div>

      <div class="metrics-strip" aria-label="Series statistics">
        <div class="metric-card">
          <span class="metric-value">7</span>
          <span class="metric-label">${bi('오픈코스웨어 교재 (6개 저장소)', 'Open Textbooks (6 Repos)')}</span>
        </div>
        <div class="metric-card">
          <span class="metric-value">${indexPayload.counts.chapters}</span>
          <span class="metric-label">${bi('색인된 본편 장·절 및 가이드', 'Indexed Chapters & Sections')}</span>
        </div>
        <div class="metric-card">
          <span class="metric-value">200+</span>
          <span class="metric-label">${bi('기계 검증된 Lean 4 모듈', 'Mechanized Lean 4 Modules')}</span>
        </div>
        <div class="metric-card">
          <span class="metric-value">110+</span>
          <span class="metric-label">${bi('브라우저 Lean 워크북 · 위젯', 'Interactive Workbooks & Labs')}</span>
        </div>
        <div class="metric-card">
          <span class="metric-value">45</span>
          <span class="metric-label">${bi('2-Pass 조판 A4 PDF 권수', 'Typeset A4 PDF Volumes')}</span>
        </div>
      </div>
    </section>

    <!-- Curriculum & Prerequisite Dependency Map (SVG v2) -->
    <section id="curriculum-map" class="portal-section" aria-labelledby="curriculum-heading">
      <div class="section-header">
        <div>
          <span class="section-kicker">Curriculum Architecture · SVG v2</span>
          <h2 id="curriculum-heading" class="section-title">
            ${bi('7권 커리큘럼 및 선수 학습 의존성 지도', '7-Book Curriculum & Prerequisite Dependency Map')}
          </h2>
          <p class="section-desc">
            ${bi(
              '네 가지 목적별 학습 트랙을 선택해 경로를 강조하거나, 그래프의 각 교재를 클릭해 상세 카드로 이동하세요.',
              'Filter by four guided learning tracks or click any textbook node to jump to its catalog entry.',
            )}
          </p>
        </div>
      </div>

      <div class="track-bar" role="toolbar" aria-label="Guided learning tracks">
        ${trackChipsHtml}
      </div>

      ${trackBannersHtml}

      <div class="svg-graph-frame">
        ${renderCurriculumSvg()}
        <div class="graph-caption">
          <span>${bi(
            '실선 화살표(→)는 핵심 개념·기계화 기법의 선수 연결을 나타냅니다. 노드에 마우스를 올리거나 포커스하면 인접 경로가 함께 강조됩니다.',
            'Directed arrows (→) denote conceptual & mechanization prerequisites. Hover or focus any textbook node to inspect its immediate neighbors.',
          )}</span>
          <span>${bi('다크 모드 자동 적응형 SVG v2', 'Dark-mode adaptive inline SVG v2')}</span>
        </div>
      </div>
    </section>

    <!-- 7-Book Curriculum Catalog -->
    <section id="catalog" class="portal-section" aria-labelledby="catalog-heading">
      <div class="section-header">
        <div>
          <span class="section-kicker">Series Catalog</span>
          <h2 id="catalog-heading" class="section-title">
            ${bi('7권 공개 교재 상세 카탈로그', 'Complete 7-Book Series Catalog')}
          </h2>
          <p class="section-desc">
            ${bi(
              '모든 교재는 브라우저에서 즉시 읽을 수 있으며, 상단 언어 토글(한국어/EN)에 맞춰 해당 판본으로 연결됩니다.',
              'Every textbook is freely readable online; links automatically target the Korean or English edition matching your active UI language.',
            )}
          </p>
        </div>
      </div>

      <div class="catalog-toolbar">
        <span id="catalog-filter-count" data-visible-count="7">
          ${bi('시리즈 전체 7권 표시 중 (6개 저장소)', 'Showing all 7 textbooks across 6 repositories')}
        </span>
        <button type="button" class="link-reset-btn" data-reset-track>
          ${bi('전체 7권 순서 초기화', 'Reset to All 7 Books')}
        </button>
      </div>

      <div id="book-catalog-grid" class="book-grid">
        ${cardsHtml}
      </div>
    </section>

    <!-- Complete 45-Volume A4 PDF Bookshelf -->
    <section id="pdf-bookshelf" class="portal-section" aria-labelledby="pdf-heading">
      <div class="section-header">
        <div>
          <span class="section-kicker">Print Editions · 45 Volumes</span>
          <h2 id="pdf-heading" class="section-title">
            ${bi('전 시리즈 45권 A4 조판 PDF 서가', 'Complete 45-Volume A4 PDF Bookshelf')}
          </h2>
          <p class="section-desc">
            ${bi(
              'Chromium 2-Pass 페이지 측정과 북마크 개요(Outline)가 적용된 최신 릴리스 A4 PDF 45권을 언어별·분책별로 내려받을 수 있습니다.',
              'Download all 45 two-pass A4 typeset PDF volumes—complete books, individual parts, and appendices—with full PDF outlines and clickable cross-references.',
            )}
          </p>
        </div>
      </div>

      <div class="pdf-controls-bar">
        <div class="pdf-filter-groups">
          <div class="segmented-control" role="group" aria-label="Filter PDFs by language">
            <button type="button" class="is-active" data-pdf-lang-filter="all" aria-pressed="true">${bi(
              `전체 (${PDF_VOLUMES.length})`,
              `All (${PDF_VOLUMES.length})`,
            )}</button>
            <button type="button" data-pdf-lang-filter="ko" aria-pressed="false">${bi(
              `한국어 (${koPdfCount})`,
              `Korean (${koPdfCount})`,
            )}</button>
            <button type="button" data-pdf-lang-filter="en" aria-pressed="false">English (${enPdfCount})</button>
          </div>

          <div class="segmented-control" role="group" aria-label="Filter PDFs by volume kind">
            <button type="button" class="is-active" data-pdf-vol-filter="all" aria-pressed="true">${bi(
              '합본 + 분책',
              'All Volumes',
            )}</button>
            <button type="button" data-pdf-vol-filter="full" aria-pressed="false">${bi(
              `전체 합본 (${fullPdfCount})`,
              `Full Books (${fullPdfCount})`,
            )}</button>
            <button type="button" data-pdf-vol-filter="part" aria-pressed="false">${bi(
              `부별 분책·부록 (${partPdfCount})`,
              `Parts & Appendices (${partPdfCount})`,
            )}</button>
          </div>
        </div>

        <div class="pdf-drawer-actions">
          <span id="pdf-visible-total">${bi('45권 표시 중 (전체 45권)', 'Showing 45 of 45 A4 PDFs')}</span>
          <button type="button" id="pdf-expand-all" class="link-reset-btn">${bi('모두 펼치기', 'Expand All')}</button>
          <button type="button" id="pdf-collapse-all" class="link-reset-btn">${bi('모두 접기', 'Collapse All')}</button>
        </div>
      </div>

      <div id="pdf-shelves-container">
        ${shelvesHtml}
      </div>
    </section>

    <!-- Footer & License Notice -->
    <footer class="site-footer">
      <div class="footer-grid">
        <div>
          <p>
            ${bi(
              '교재 본문 및 도해: CC BY 4.0 · 형식화 코드 및 포털 도구: Apache-2.0 · 자체 호스팅 글꼴(Pretendard, JuliaMono): SIL OFL 1.1',
              'Editorial prose & diagrams: CC BY 4.0 · Formalization code & portal tooling: Apache-2.0 · Self-hosted fonts (Pretendard, JuliaMono): SIL OFL 1.1',
            )}
          </p>
          <p>
            ${bi(
              '과거 저장소 이름 변경 이전의 공유 링크(/pl-semantics-seminar/…)는 쿼리 문자열과 프래그먼트를 보존한 채 현행 《프로그래밍 언어 이론》 교재로 영구 전달됩니다.',
              'Historical seminar links under /pl-semantics-seminar/… are permanently preserved and forward query strings and fragments to Programming Languages.',
            )}
          </p>
        </div>
        <div class="footer-links">
          <a href="assets/THIRD-PARTY-NOTICES.txt">${bi('제3자 라이선스 고지', 'Third-Party Notices')}</a>
          <a href="assets/series-index.json">${bi('통합 색인 JSON', 'Series Index JSON')}</a>
          <a href="https://github.com/Maokami/maokami.github.io">GitHub (Portal)</a>
          <a href="https://github.com/Maokami">github.com/Maokami</a>
        </div>
      </div>
    </footer>
  </main>

  <!-- Unified Cross-Series ⌘K / / Command Palette -->
  <dialog id="command-palette" class="command-palette" aria-label="Cross-series command palette">
    <div class="palette-shell">
      <div class="palette-header">
        <span class="palette-search-icon" aria-hidden="true">⌕</span>
        <input
          id="palette-input"
          class="palette-input"
          type="search"
          autocomplete="off"
          spellcheck="false"
          placeholder="7권 전체 장·절, Lean 4 모듈, 용어집, 워크북, 45권 PDF 검색… (예: Kleene, NbE, 분리 논리, W04, 모듈로)"
          aria-label="Search across all 7 textbooks"
        >
        <button type="button" id="palette-close" class="palette-close-btn">ESC</button>
      </div>

      <div class="palette-tabs" role="toolbar" aria-label="Filter search category">
        <button type="button" class="palette-tab is-active" data-palette-cat="all" aria-pressed="true">${bi(
          `전체 (${indexPayload.counts.total})`,
          `All (${indexPayload.counts.total})`,
        )}</button>
        <button type="button" class="palette-tab" data-palette-cat="chapter" aria-pressed="false">${bi(
          `장·절 (${indexPayload.counts.chapters + indexPayload.counts.parts + indexPayload.counts.books})`,
          `Chapters (${indexPayload.counts.chapters + indexPayload.counts.parts + indexPayload.counts.books})`,
        )}</button>
        <button type="button" class="palette-tab" data-palette-cat="lean" aria-pressed="false">${bi(
          `Lean · 워크북 (${indexPayload.counts.leanSources + indexPayload.counts.workbooks})`,
          `Lean & Workbooks (${indexPayload.counts.leanSources + indexPayload.counts.workbooks})`,
        )}</button>
        <button type="button" class="palette-tab" data-palette-cat="glossary" aria-pressed="false">${bi(
          `용어집·카드 (${indexPayload.counts.glossaries})`,
          `Glossaries (${indexPayload.counts.glossaries})`,
        )}</button>
        <button type="button" class="palette-tab" data-palette-cat="pdf" aria-pressed="false">A4 PDF (${
          indexPayload.counts.pdfs
        })</button>
      </div>

      <div id="palette-meta" class="palette-meta"></div>
      <div id="palette-results" class="palette-results" role="listbox" aria-label="Search results"></div>

      <div class="palette-footer">
        <span><kbd>↑</kbd> <kbd>↓</kbd> ${bi('이동', 'Navigate')} · <kbd>Enter</kbd> ${bi(
          '열기',
          'Open',
        )} · <kbd>Esc</kbd> ${bi('닫기', 'Close')}</span>
        <span>${bi('현재 선택된 언어 판본(한국어/EN)으로 자동 연결', 'Opens in active KO / EN edition')}</span>
      </div>
    </div>
  </dialog>

  <script src="assets/portal.js" defer></script>
</body>
</html>
`;
}
