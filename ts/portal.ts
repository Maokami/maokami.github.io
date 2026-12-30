import {
  escapeHtml,
  highlightQuery,
  searchSeriesEntries,
  type SearchCategory,
} from './search-engine.ts';
import { GUIDED_TRACKS, PREREQUISITE_EDGES, SERIES_BOOKS } from './series-catalog.ts';
import type {
  BookId,
  IndexEntryKind,
  PortalLang,
  ReleaseJsonPayload,
  SeriesBookMeta,
  SeriesIndexEntry,
  SeriesIndexPayload,
  ThemeMode,
  TrackId,
} from './types.ts';

const STORAGE_THEME_KEY = 'ocw-series:theme';
const STORAGE_LANG_KEY = 'ocw-series:lang';
const STORAGE_TRACK_KEY = 'ocw-series:track';

type PdfLangFilter = 'all' | 'ko' | 'en';
type PdfVolumeFilter = 'all' | 'full' | 'part';

export interface IndexLoaderState {
  indexPayload: SeriesIndexPayload | null;
  indexLoading: Promise<SeriesIndexPayload | null> | null;
  indexError: boolean;
}

interface PortalState extends IndexLoaderState {
  theme: ThemeMode;
  lang: PortalLang;
  track: TrackId;
  hoveredBook: BookId | null;
  pdfLang: PdfLangFilter;
  pdfVolume: PdfVolumeFilter;
  searchQuery: string;
  searchCategory: SearchCategory;
  activeResultIndex: number;
}

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export function loadSeriesIndex(
  state: IndexLoaderState,
  fetchFn: FetchLike,
): Promise<SeriesIndexPayload | null> {
  if (state.indexPayload) {
    state.indexError = false;
    return Promise.resolve(state.indexPayload);
  }
  if (state.indexLoading) {
    return state.indexLoading;
  }
  state.indexError = false;
  const pending = (async (): Promise<SeriesIndexPayload | null> => {
    try {
      const res = await fetchFn('assets/series-index.json', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        state.indexError = true;
        return null;
      }
      const data = (await res.json()) as SeriesIndexPayload;
      if (!data || !Array.isArray(data.entries)) {
        state.indexError = true;
        return null;
      }
      state.indexPayload = data;
      state.indexError = false;
      return data;
    } catch {
      state.indexError = true;
      return null;
    } finally {
      state.indexLoading = null;
    }
  })();
  state.indexLoading = pending;
  return pending;
}

const BOOK_MAP = new Map<BookId, SeriesBookMeta>(
  SERIES_BOOKS.map((book) => [book.id, book]),
);

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private mode restrictions.
  }
}

function parseTheme(raw: string | null): ThemeMode {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

function parseLang(raw: string | null): PortalLang {
  return raw === 'en' || raw === 'ko' ? raw : 'ko';
}

function parseTrack(raw: string | null): TrackId {
  return raw === 'track-1' || raw === 'track-2' || raw === 'track-3' || raw === 'track-4'
    ? raw
    : 'all';
}

function kindBadgeLabel(kind: IndexEntryKind, lang: PortalLang): string {
  switch (kind) {
    case 'book':
      return lang === 'ko' ? '교재' : 'Book';
    case 'part':
      return lang === 'ko' ? '부 길잡이' : 'Part';
    case 'chapter':
      return lang === 'ko' ? '장·절' : 'Chapter';
    case 'glossary':
      return lang === 'ko' ? '용어집·카드' : 'Reference';
    case 'lean-source':
      return 'Lean 4';
    case 'workbook':
      return lang === 'ko' ? '워크북' : 'Workbook';
    case 'pdf':
      return 'A4 PDF';
  }
}

export function initSeriesPortal(): void {
  const root = document.documentElement;
  const mediaDark =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const state: PortalState = {
    theme: parseTheme(root.getAttribute('data-theme-mode') ?? readStorage(STORAGE_THEME_KEY)),
    lang: parseLang(root.getAttribute('data-lang') ?? readStorage(STORAGE_LANG_KEY)),
    track: parseTrack(readStorage(STORAGE_TRACK_KEY)),
    hoveredBook: null,
    pdfLang: 'all',
    pdfVolume: 'all',
    searchQuery: '',
    searchCategory: 'all',
    activeResultIndex: 0,
    indexPayload: null,
    indexLoading: null,
    indexError: false,
  };

  /* -------------------- 1. 3-Mode Editorial Theme -------------------- */
  function applyTheme(mode: ThemeMode, persist: boolean): void {
    state.theme = mode;
    root.setAttribute('data-theme-mode', mode);
    const systemPrefersDark = mediaDark ? mediaDark.matches : false;
    const isDark = mode === 'dark' || (mode === 'system' && systemPrefersDark);
    if (isDark) {
      root.setAttribute('data-textbook-dark', '');
    } else {
      root.removeAttribute('data-textbook-dark');
    }

    if (persist) {
      writeStorage(STORAGE_THEME_KEY, mode);
    }

    const themeButtons = document.querySelectorAll<HTMLButtonElement>('[data-set-theme]');
    themeButtons.forEach((btn) => {
      const btnMode = btn.getAttribute('data-set-theme');
      const active = btnMode === mode;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });
  }

  if (mediaDark) {
    mediaDark.addEventListener('change', () => {
      if (state.theme === 'system') {
        applyTheme('system', false);
      }
    });
  }

  document.querySelectorAll<HTMLButtonElement>('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetMode = parseTheme(btn.getAttribute('data-set-theme'));
      applyTheme(targetMode, true);
    });
  });

  /* -------------------- 2. Instant KO / EN Bilingual Toggle -------------------- */
  function syncLanguageAwareLinks(lang: PortalLang): void {
    document.querySelectorAll<HTMLAnchorElement>('a[data-href-ko][data-href-en]').forEach((anchor) => {
      const nextHref = anchor.getAttribute(lang === 'ko' ? 'data-href-ko' : 'data-href-en');
      if (nextHref) {
        anchor.href = nextHref;
      }
    });
    const paletteInput = document.querySelector<HTMLInputElement>('#palette-input');
    if (paletteInput) {
      paletteInput.placeholder =
        lang === 'ko'
          ? '7권 전체 장·절, Lean 4 모듈, 용어집, 워크북, 45권 PDF 검색… (예: Kleene, NbE, 분리 논리, W04, 모듈로)'
          : 'Search 155+ chapters, Lean 4 modules, glossaries, workbooks & 45 PDFs… (e.g. Kleene, NbE, Separation Logic)';
    }
    document.title =
      lang === 'ko'
        ? '프로그래밍 언어 · 형식 검증 · 컴파일러 오픈코스웨어 시리즈 (7권 통합 허브)'
        : 'Programming Languages, Formal Verification & Compiler OpenCourseWare Series';
  }

  function applyLang(lang: PortalLang, persist: boolean): void {
    state.lang = lang;
    root.setAttribute('lang', lang);
    root.setAttribute('data-lang', lang);
    if (persist) {
      writeStorage(STORAGE_LANG_KEY, lang);
    }

    document.querySelectorAll<HTMLButtonElement>('[data-set-lang]').forEach((btn) => {
      const active = btn.getAttribute('data-set-lang') === lang;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });

    syncLanguageAwareLinks(lang);
    renderPaletteResults();
  }

  document.querySelectorAll<HTMLButtonElement>('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = parseLang(btn.getAttribute('data-set-lang'));
      applyLang(nextLang, true);
    });
  });

  /* -------------------- 3. Guided Tracks & SVG Curriculum Graph -------------------- */
  function updateGraphAndCatalog(): void {
    const activeTrackObj =
      state.track === 'all'
        ? null
        : GUIDED_TRACKS.find((t) => t.id === state.track) ?? null;

    // Update track filter chips
    document.querySelectorAll<HTMLButtonElement>('[data-track-chip]').forEach((chip) => {
      const id = chip.getAttribute('data-track-chip');
      const active = id === state.track;
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      chip.classList.toggle('is-active', active);
    });

    // Update track guide callout banner
    document.querySelectorAll<HTMLElement>('[data-track-banner]').forEach((banner) => {
      const bannerTrack = banner.getAttribute('data-track-banner');
      banner.hidden = bannerTrack !== state.track;
    });

    // Compute highlighted books & edges
    const highlightedBooks = new Set<BookId>();
    const highlightedEdges = new Set<string>();
    const stepNumberByBook = new Map<BookId, number>();

    if (state.hoveredBook) {
      highlightedBooks.add(state.hoveredBook);
      for (const edge of PREREQUISITE_EDGES) {
        if (edge.from === state.hoveredBook || edge.to === state.hoveredBook) {
          highlightedEdges.add(edge.id);
          highlightedBooks.add(edge.from);
          highlightedBooks.add(edge.to);
        }
      }
    } else if (activeTrackObj) {
      activeTrackObj.sequence.forEach((bookId, idx) => {
        highlightedBooks.add(bookId);
        stepNumberByBook.set(bookId, idx + 1);
      });
      activeTrackObj.edgeIds.forEach((edgeId) => {
        highlightedEdges.add(edgeId);
      });
    }

    const hasFocusFilter = state.hoveredBook !== null || activeTrackObj !== null;

    // Apply SVG node states
    document.querySelectorAll<SVGGElement>('[data-svg-book]').forEach((node) => {
      const bookId = node.getAttribute('data-svg-book') as BookId | null;
      if (!bookId) return;
      const isHighlighted = !hasFocusFilter || highlightedBooks.has(bookId);
      const isPrimaryHover = state.hoveredBook === bookId;
      node.classList.toggle('is-dimmed', hasFocusFilter && !isHighlighted);
      node.classList.toggle('is-highlighted', hasFocusFilter && isHighlighted);
      node.classList.toggle('is-hovered', isPrimaryHover);

      const stepBadge = node.querySelector<SVGGElement>('[data-svg-step]');
      const stepText = node.querySelector<SVGTextElement>('[data-svg-step-num]');
      const stepNo = stepNumberByBook.get(bookId);
      if (stepBadge && stepText) {
        if (stepNo !== undefined && state.hoveredBook === null) {
          stepBadge.removeAttribute(' hidden');
          stepBadge.style.display = '';
          stepText.textContent = String(stepNo);
        } else {
          stepBadge.style.display = 'none';
        }
      }
    });

    // Apply SVG edge states
    document.querySelectorAll<SVGGElement>('[data-svg-edge]').forEach((edgeEl) => {
      const edgeId = edgeEl.getAttribute('data-svg-edge');
      if (!edgeId) return;
      const isHighlighted = !hasFocusFilter || highlightedEdges.has(edgeId);
      edgeEl.classList.toggle('is-dimmed', hasFocusFilter && !isHighlighted);
      edgeEl.classList.toggle('is-highlighted', hasFocusFilter && isHighlighted);
    });

    // Filter & order the 7 book catalog cards
    const catalogGrid = document.querySelector<HTMLElement>('#book-catalog-grid');
    const countStatus = document.querySelector<HTMLElement>('#catalog-filter-count');
    if (catalogGrid) {
      const cards = Array.from(catalogGrid.querySelectorAll<HTMLElement>('[data-book-card]'));
      if (activeTrackObj) {
        const seqIndex = new Map<BookId, number>(
          activeTrackObj.sequence.map((id, idx) => [id, idx]),
        );
        cards.forEach((card) => {
          const id = card.getAttribute('data-book-card') as BookId;
          const pos = seqIndex.get(id);
          const visible = pos !== undefined;
          card.hidden = !visible;
          card.style.order = pos !== undefined ? String(pos + 1) : '99';
          const stepPill = card.querySelector<HTMLElement>('[data-card-step]');
          if (stepPill) {
            if (pos !== undefined) {
              stepPill.hidden = false;
              stepPill.textContent = `STEP ${pos + 1}`;
            } else {
              stepPill.hidden = true;
            }
          }
        });
        if (countStatus) {
          countStatus.setAttribute('data-visible-count', String(activeTrackObj.sequence.length));
          const koSpan = countStatus.querySelector<HTMLElement>('[data-ko]');
          const enSpan = countStatus.querySelector<HTMLElement>('[data-en]');
          if (koSpan) {
            koSpan.textContent = `${activeTrackObj.shortLabel.ko} · ${activeTrackObj.sequence.length}권 순서대로 표시 중`;
          }
          if (enSpan) {
            enSpan.textContent = `Showing ${activeTrackObj.sequence.length} books in ${activeTrackObj.shortLabel.en}`;
          }
        }
      } else {
        cards.forEach((card) => {
          const defaultOrder = card.getAttribute('data-default-order') ?? '0';
          card.hidden = false;
          card.style.order = defaultOrder;
          const stepPill = card.querySelector<HTMLElement>('[data-card-step]');
          if (stepPill) {
            stepPill.hidden = true;
          }
        });
        if (countStatus) {
          countStatus.setAttribute('data-visible-count', '7');
          const koSpan = countStatus.querySelector<HTMLElement>('[data-ko]');
          const enSpan = countStatus.querySelector<HTMLElement>('[data-en]');
          if (koSpan) koSpan.textContent = '시리즈 전체 7권 표시 중 (6개 저장소)';
          if (enSpan) enSpan.textContent = 'Showing all 7 textbooks across 6 repositories';
        }
      }
    }
  }

  function setTrack(track: TrackId, persist: boolean): void {
    state.track = track;
    if (persist) {
      writeStorage(STORAGE_TRACK_KEY, track);
    }
    updateGraphAndCatalog();
  }

  document.querySelectorAll<HTMLButtonElement>('[data-track-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const nextTrack = parseTrack(chip.getAttribute('data-track-chip'));
      setTrack(nextTrack, true);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-reset-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTrack('all', true);
    });
  });

  // Interactive SVG node hover, focus, and click-to-card scroll
  document.querySelectorAll<SVGGElement>('[data-svg-book]').forEach((node) => {
    const bookId = node.getAttribute('data-svg-book') as BookId | null;
    if (!bookId) return;

    node.addEventListener('mouseenter', () => {
      state.hoveredBook = bookId;
      updateGraphAndCatalog();
    });
    node.addEventListener('mouseleave', () => {
      state.hoveredBook = null;
      updateGraphAndCatalog();
    });
    node.addEventListener('focus', () => {
      state.hoveredBook = bookId;
      updateGraphAndCatalog();
    });
    node.addEventListener('blur', () => {
      state.hoveredBook = null;
      updateGraphAndCatalog();
    });

    const activateNode = (): void => {
      let card = document.querySelector<HTMLElement>(`[data-book-card="${bookId}"]`);
      if (card && card.hidden) {
        setTrack('all', true);
        card = document.querySelector<HTMLElement>(`[data-book-card="${bookId}"]`);
      }
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.remove('is-spotlight');
        // Trigger reflow for spotlight animation
        void card.offsetWidth;
        card.classList.add('is-spotlight');
      }
    };

    node.addEventListener('click', activateNode);
    node.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        activateNode();
      }
    });
  });

  /* -------------------- 4. 45-Volume A4 PDF Bookshelf Filtering -------------------- */
  function updatePdfBookshelf(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-pdf-lang-filter]').forEach((btn) => {
      const active = btn.getAttribute('data-pdf-lang-filter') === state.pdfLang;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-pdf-vol-filter]').forEach((btn) => {
      const active = btn.getAttribute('data-pdf-vol-filter') === state.pdfVolume;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });

    let totalVisible = 0;
    document.querySelectorAll<HTMLDetailsElement>('[data-pdf-shelf]').forEach((shelf) => {
      let shelfVisible = 0;
      shelf.querySelectorAll<HTMLElement>('[data-pdf-item]').forEach((item) => {
        const itemLang = item.getAttribute('data-pdf-lang');
        const itemVol = item.getAttribute('data-pdf-kind');
        const langOk = state.pdfLang === 'all' || itemLang === state.pdfLang;
        const volOk =
          state.pdfVolume === 'all' ||
          (state.pdfVolume === 'full' ? itemVol === 'full' : itemVol !== 'full');
        const visible = langOk && volOk;
        item.hidden = !visible;
        if (visible) {
          shelfVisible += 1;
          totalVisible += 1;
        }
      });
      shelf.hidden = shelfVisible === 0;
      const countBadge = shelf.querySelector<HTMLElement>('[data-shelf-count]');
      if (countBadge) {
        countBadge.textContent = `${shelfVisible} PDF${shelfVisible === 1 ? '' : 's'}`;
      }
    });

    const totalEl = document.querySelector<HTMLElement>('#pdf-visible-total');
    if (totalEl) {
      const koSpan = totalEl.querySelector<HTMLElement>('[data-ko]');
      const enSpan = totalEl.querySelector<HTMLElement>('[data-en]');
      if (koSpan) koSpan.textContent = `${totalVisible}권 표시 중 (전체 45권)`;
      if (enSpan) enSpan.textContent = `Showing ${totalVisible} of 45 A4 PDFs`;
    }
  }

  document.querySelectorAll<HTMLButtonElement>('[data-pdf-lang-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-pdf-lang-filter');
      if (val === 'all' || val === 'ko' || val === 'en') {
        state.pdfLang = val;
        updatePdfBookshelf();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pdf-vol-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-pdf-vol-filter');
      if (val === 'all' || val === 'full' || val === 'part') {
        state.pdfVolume = val;
        updatePdfBookshelf();
      }
    });
  });

  document.querySelector<HTMLButtonElement>('#pdf-expand-all')?.addEventListener('click', () => {
    document.querySelectorAll<HTMLDetailsElement>('[data-pdf-shelf]').forEach((d) => {
      d.open = true;
    });
  });

  document.querySelector<HTMLButtonElement>('#pdf-collapse-all')?.addEventListener('click', () => {
    document.querySelectorAll<HTMLDetailsElement>('[data-pdf-shelf]').forEach((d) => {
      d.open = false;
    });
  });

  // Card "Jump to PDF shelf" buttons open that book's PDF drawer smoothly
  document.querySelectorAll<HTMLAnchorElement>('[data-open-pdf-shelf]').forEach((link) => {
    link.addEventListener('click', () => {
      const targetBook = link.getAttribute('data-open-pdf-shelf');
      if (!targetBook) return;
      state.pdfLang = 'all';
      state.pdfVolume = 'all';
      updatePdfBookshelf();
      const shelf = document.querySelector<HTMLDetailsElement>(
        `[data-pdf-shelf="${targetBook}"]`,
      );
      if (shelf) {
        shelf.open = true;
      }
    });
  });

  /* -------------------- 5. Live release.json Progressive Fetch -------------------- */
  async function hydrateLiveReleases(): Promise<void> {
    if (typeof window.fetch !== 'function') {
      return;
    }
    const uniqueUrls = Array.from(new Set(SERIES_BOOKS.map((b) => b.releaseJsonUrl)));

    await Promise.all(
      uniqueUrls.map(async (url) => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        try {
          const response = await window.fetch(url, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          if (!response.ok) return;
          const payload = (await response.json()) as ReleaseJsonPayload;
          const sha = payload.source_commit;
          if (typeof sha !== 'string' || !/^[0-9a-f]{7,40}$/i.test(sha)) {
            return;
          }
          const shortSha = sha.slice(0, 7).toLowerCase();
          document
            .querySelectorAll<HTMLAnchorElement>(`[data-release-url="${url}"]`)
            .forEach((badge) => {
              const repoUrl = badge.getAttribute('data-repo-url') ?? '';
              const shaEl = badge.querySelector<HTMLElement>('[data-release-sha]');
              const statusDot = badge.querySelector<HTMLElement>('[data-release-dot]');
              if (shaEl) {
                shaEl.textContent = shortSha;
              }
              if (repoUrl) {
                badge.href = `${repoUrl}/commit/${sha}`;
              }
              badge.setAttribute('data-release-state', 'live');
              if (statusDot) {
                statusDot.classList.add('is-live');
              }
            });
        } catch {
          // Keep static snapshot commit badge silently when offline or blocked.
        } finally {
          window.clearTimeout(timer);
        }
      }),
    );
  }

  /* -------------------- 6. Unified Cross-Series Command Palette (⌘K / /) -------------------- */
  const dialog = document.querySelector<HTMLDialogElement>('#command-palette');
  const paletteInput = document.querySelector<HTMLInputElement>('#palette-input');
  const paletteResults = document.querySelector<HTMLElement>('#palette-results');
  const paletteMeta = document.querySelector<HTMLElement>('#palette-meta');

  function ensureIndexLoaded(): Promise<SeriesIndexPayload | null> {
    return loadSeriesIndex(state, (input, init) => window.fetch(input, init));
  }

  function triggerIndexLoad(): void {
    const loading = ensureIndexLoaded();
    renderPaletteResults();
    void loading.then(() => {
      renderPaletteResults();
    });
  }

  let currentMatchedEntries: SeriesIndexEntry[] = [];

  function resolveEntryUrl(entry: SeriesIndexEntry): string {
    return state.lang === 'ko' ? entry.urlKo : entry.urlEn;
  }

  function updateActiveOptionHighlight(): void {
    if (!paletteResults) return;
    const options = paletteResults.querySelectorAll<HTMLElement>('[data-result-idx]');
    options.forEach((opt, idx) => {
      const active = idx === state.activeResultIndex;
      opt.classList.toggle('is-active', active);
      opt.setAttribute('aria-selected', active ? 'true' : 'false');
      if (active) {
        opt.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function renderPaletteResults(): void {
    if (!paletteResults) return;
    const payload = state.indexPayload;
    if (!payload) {
      currentMatchedEntries = [];
      if (state.indexError) {
        if (paletteMeta) {
          paletteMeta.textContent =
            state.lang === 'ko'
              ? '검색 색인을 불러오지 못했습니다.'
              : 'Failed to load the cross-series search index.';
        }
        const errMsg =
          state.lang === 'ko'
            ? '통합 검색 색인을 불러오지 못했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
            : 'Could not load the cross-series search index. Check your connection and try again.';
        const retryLabel = state.lang === 'ko' ? '다시 시도' : 'Retry';
        paletteResults.innerHTML = `<div class="palette-empty palette-error" role="alert"><p>${escapeHtml(
          errMsg,
        )}</p><button type="button" class="palette-retry-btn" data-palette-retry>${escapeHtml(
          retryLabel,
        )}</button></div>`;
        paletteResults
          .querySelector<HTMLButtonElement>('[data-palette-retry]')
          ?.addEventListener('click', () => {
            triggerIndexLoad();
            paletteInput?.focus();
          });
        return;
      }
      if (paletteMeta) {
        paletteMeta.textContent = '';
      }
      paletteResults.innerHTML = `<div class="palette-empty">${
        state.lang === 'ko'
          ? '통합 검색 색인을 불러오는 중입니다…'
          : 'Loading cross-series search index…'
      }</div>`;
      return;
    }

    const rawQuery = state.searchQuery.trim();
    const tokens = rawQuery
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 0);

    const matchedAll = searchSeriesEntries(
      payload.entries,
      rawQuery,
      state.searchCategory,
      state.lang,
    );
    const totalMatches = matchedAll.length;
    const sliceLimit = tokens.length === 0 && state.searchCategory === 'all' ? 28 : 50;
    currentMatchedEntries = matchedAll.slice(0, sliceLimit);

    if (state.activeResultIndex >= currentMatchedEntries.length) {
      state.activeResultIndex = 0;
    }

    if (paletteMeta) {
      paletteMeta.textContent =
        state.lang === 'ko'
          ? rawQuery.length > 0
            ? `검색 결과 ${totalMatches}건 (전체 ${payload.counts.total}개 항목 중 상위 ${currentMatchedEntries.length}건 표시)`
            : `추천 바로가기 ${currentMatchedEntries.length}건 · 전체 색인 ${payload.counts.total}개 (장·절 ${payload.counts.chapters}, 워크북 ${payload.counts.workbooks}, PDF ${payload.counts.pdfs})`
          : rawQuery.length > 0
            ? `${totalMatches} matches across 7 books (showing top ${currentMatchedEntries.length})`
            : `Featured quick jumps · ${payload.counts.total} indexed items (${payload.counts.chapters} chapters, ${payload.counts.workbooks} workbooks, ${payload.counts.pdfs} PDFs)`;
    }

    if (currentMatchedEntries.length === 0) {
      paletteResults.innerHTML = `<div class="palette-empty">${
        state.lang === 'ko'
          ? `“${escapeHtml(rawQuery)}”와 일치하는 항목이 없습니다. 다른 키워드(예: Kleene, STLC, NbE, 분리 논리, W04, PDF)로 검색해 보세요.`
          : `No matches for “${escapeHtml(rawQuery)}”. Try keywords like Kleene, STLC, NbE, Separation Logic, Modulo, or PDF.`
      }</div>`;
      return;
    }

    const itemsHtml = currentMatchedEntries
      .map((entry, idx) => {
        const book = BOOK_MAP.get(entry.bookId);
        const bookName = book
          ? state.lang === 'ko'
            ? book.title.ko
            : book.title.en
          : entry.bookId;
        const title = state.lang === 'ko' ? entry.titleKo : entry.titleEn;
        const subtitle = state.lang === 'ko' ? entry.subtitleKo : entry.subtitleEn;
        const href = resolveEntryUrl(entry);
        const active = idx === state.activeResultIndex;
        return `<a
          class="palette-item${active ? ' is-active' : ''}"
          role="option"
          aria-selected="${active ? 'true' : 'false'}"
          data-result-idx="${idx}"
          href="${escapeHtml(href)}"
        >
          <div class="palette-item-top">
            <span class="palette-kind palette-kind--${entry.kind}">${escapeHtml(
              kindBadgeLabel(entry.kind, state.lang),
            )}</span>
            <code class="palette-code">${highlightQuery(entry.code, tokens)}</code>
            <span class="palette-book">${escapeHtml(bookName)}</span>
            <span class="palette-lang-badge">${escapeHtml(entry.langBadge)}</span>
          </div>
          <div class="palette-item-title">${highlightQuery(title, tokens)}</div>
          <div class="palette-item-sub">${highlightQuery(subtitle, tokens)}</div>
        </a>`;
      })
      .join('');

    paletteResults.innerHTML = itemsHtml;

    paletteResults.querySelectorAll<HTMLElement>('[data-result-idx]').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        const idx = Number(el.getAttribute('data-result-idx') ?? '0');
        if (!Number.isNaN(idx)) {
          state.activeResultIndex = idx;
          updateActiveOptionHighlight();
        }
      });
    });
  }

  interface OpenPaletteOptions {
    readonly presetQuery?: string;
    readonly presetCategory?: SearchCategory;
  }

  function openPalette(options?: OpenPaletteOptions): void {
    if (!dialog) return;
    const hasPreset =
      options !== undefined &&
      (options.presetQuery !== undefined || options.presetCategory !== undefined);
    if (hasPreset) {
      const nextQuery = options.presetQuery ?? '';
      const nextCategory = options.presetCategory ?? 'all';
      state.searchQuery = nextQuery;
      if (paletteInput) {
        paletteInput.value = nextQuery;
      }
      state.searchCategory = nextCategory;
      syncPaletteCategoryTabs();
    }
    state.activeResultIndex = 0;

    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
    triggerIndexLoad();
    window.setTimeout(() => {
      paletteInput?.focus();
      paletteInput?.select();
    }, 0);
  }

  function closePalette(): void {
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  function syncPaletteCategoryTabs(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-palette-cat]').forEach((tab) => {
      const active = tab.getAttribute('data-palette-cat') === state.searchCategory;
      tab.setAttribute('aria-pressed', active ? 'true' : 'false');
      tab.classList.toggle('is-active', active);
    });
  }

  document.querySelectorAll<HTMLElement>('[data-open-palette]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const rawQuery = trigger.getAttribute('data-preset-query');
      const rawCat = trigger.getAttribute('data-preset-cat') as SearchCategory | null;
      if (rawQuery !== null || rawCat !== null) {
        openPalette({
          presetQuery: rawQuery ?? undefined,
          presetCategory: rawCat ?? undefined,
        });
      } else {
        openPalette();
      }
    });
  });

  document.querySelector<HTMLButtonElement>('#palette-close')?.addEventListener('click', () => {
    closePalette();
  });

  dialog?.addEventListener('click', (ev: MouseEvent) => {
    if (ev.target === dialog) {
      closePalette();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-palette-cat]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const cat = tab.getAttribute('data-palette-cat') as SearchCategory | null;
      if (cat) {
        state.searchCategory = cat;
        state.activeResultIndex = 0;
        syncPaletteCategoryTabs();
        renderPaletteResults();
        paletteInput?.focus();
      }
    });
  });

  paletteInput?.addEventListener('input', () => {
    state.searchQuery = paletteInput.value;
    state.activeResultIndex = 0;
    if (!state.indexPayload && !state.indexLoading) {
      triggerIndexLoad();
      return;
    }
    renderPaletteResults();
  });

  function isImeComposing(ev: KeyboardEvent): boolean {
    return ev.isComposing || ev.keyCode === 229;
  }

  paletteInput?.addEventListener('keydown', (ev: KeyboardEvent) => {
    if (isImeComposing(ev)) {
      return;
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (currentMatchedEntries.length > 0) {
        state.activeResultIndex = (state.activeResultIndex + 1) % currentMatchedEntries.length;
        updateActiveOptionHighlight();
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (currentMatchedEntries.length > 0) {
        state.activeResultIndex =
          (state.activeResultIndex - 1 + currentMatchedEntries.length) %
          currentMatchedEntries.length;
        updateActiveOptionHighlight();
      }
    } else if (ev.key === 'Enter') {
      const chosen = currentMatchedEntries[state.activeResultIndex];
      if (chosen) {
        ev.preventDefault();
        const url = resolveEntryUrl(chosen);
        closePalette();
        window.location.assign(url);
      }
    }
  });

  window.addEventListener('keydown', (ev: KeyboardEvent) => {
    if (isImeComposing(ev)) {
      return;
    }
    const isCmdK = (ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k';
    if (isCmdK) {
      ev.preventDefault();
      if (dialog?.open) {
        closePalette();
      } else {
        openPalette();
      }
      return;
    }

    if (
      ev.key === '/' &&
      !ev.metaKey &&
      !ev.ctrlKey &&
      !ev.altKey &&
      !dialog?.open
    ) {
      const activeEl = document.activeElement;
      const isEditable =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        (activeEl instanceof HTMLElement && activeEl.isContentEditable);
      if (!isEditable) {
        ev.preventDefault();
        openPalette();
      }
    }
  });

  /* -------------------- Initialize UI State -------------------- */
  applyTheme(state.theme, false);
  applyLang(state.lang, false);
  setTrack(state.track, false);
  updatePdfBookshelf();
  syncPaletteCategoryTabs();
  void hydrateLiveReleases();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initSeriesPortal(), { once: true });
  } else {
    initSeriesPortal();
  }
}
