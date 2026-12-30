import type {
  IndexEntryKind,
  PortalLang,
  SeriesIndexEntry,
} from './types.ts';

export type SearchCategory = 'all' | 'chapter' | 'lean' | 'glossary' | 'pdf';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function highlightQuery(text: string, tokens: readonly string[]): string {
  if (tokens.length === 0) {
    return escapeHtml(text);
  }
  const escapedTokens = tokens
    .filter((t) => t.length > 0)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escapedTokens.length === 0) {
    return escapeHtml(text);
  }
  const pattern = new RegExp(`(${escapedTokens.join('|')})`, 'gi');
  const parts = text.split(pattern);
  return parts
    .map((part, idx) =>
      idx % 2 === 1 ? `<mark class="palette-hit">${escapeHtml(part)}</mark>` : escapeHtml(part),
    )
    .join('');
}

export function matchesSearchCategory(kind: IndexEntryKind, category: SearchCategory): boolean {
  switch (category) {
    case 'all':
      return true;
    case 'chapter':
      return kind === 'book' || kind === 'part' || kind === 'chapter';
    case 'lean':
      return kind === 'lean-source' || kind === 'workbook';
    case 'glossary':
      return kind === 'glossary';
    case 'pdf':
      return kind === 'pdf';
  }
}

export function scoreEntry(
  entry: SeriesIndexEntry,
  tokens: readonly string[],
  lang: PortalLang,
): number {
  if (tokens.length === 0) {
    const kindPriority: Record<IndexEntryKind, number> = {
      book: 100,
      'lean-source': 85,
      glossary: 75,
      part: 65,
      workbook: 55,
      chapter: 45,
      pdf: 35,
    };
    return kindPriority[entry.kind];
  }

  const primaryTitle = (lang === 'ko' ? entry.titleKo : entry.titleEn).toLowerCase();
  const secondaryTitle = (lang === 'ko' ? entry.titleEn : entry.titleKo).toLowerCase();
  const code = entry.code.toLowerCase();
  const subKo = entry.subtitleKo.toLowerCase();
  const subEn = entry.subtitleEn.toLowerCase();
  const kwJoined = entry.keywords.join(' ').toLowerCase();
  const haystack = `${code} ${primaryTitle} ${secondaryTitle} ${subKo} ${subEn} ${kwJoined}`;

  let score = 0;
  for (const tok of tokens) {
    if (!haystack.includes(tok)) {
      return -1;
    }
    if (code === tok) {
      score += 120;
    } else if (code.startsWith(tok)) {
      score += 80;
    }
    if (primaryTitle.startsWith(tok)) {
      score += 90;
    } else if (primaryTitle.includes(tok)) {
      score += 55;
    }
    if (secondaryTitle.includes(tok)) {
      score += 42;
    }
    if (kwJoined.includes(tok)) {
      score += 36;
    }
    if (subKo.includes(tok) || subEn.includes(tok)) {
      score += 16;
    }
  }

  if (entry.kind === 'book') {
    score += 24;
  } else if (entry.kind === 'chapter') {
    score += 12;
  }
  return score;
}

export function searchSeriesEntries(
  entries: readonly SeriesIndexEntry[],
  rawQuery: string,
  category: SearchCategory,
  lang: PortalLang,
): SeriesIndexEntry[] {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0);

  const scored: { entry: SeriesIndexEntry; score: number }[] = [];
  for (const entry of entries) {
    if (!matchesSearchCategory(entry.kind, category)) {
      continue;
    }
    const s = scoreEntry(entry, tokens, lang);
    if (s >= 0) {
      scored.push({ entry, score: s });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((x) => x.entry);
}
