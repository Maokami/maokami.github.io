export type ThemeMode = 'system' | 'light' | 'dark';
export type PortalLang = 'ko' | 'en';

export type BookId =
  | 'programming-languages'
  | 'pl-deep-book'
  | 'ctic-lean-pl'
  | 'ctic-lean'
  | 'lean4-dependent-types'
  | 'lean4-compiler-verification'
  | 'vliw-compiler-book';

export type RepoSlug =
  | 'programming-languages'
  | 'pl-deep-book'
  | 'ctic-lean'
  | 'lean4-dependent-types'
  | 'lean4-compiler-verification'
  | 'vliw-compiler-book';

export type TrackId = 'all' | 'track-1' | 'track-2' | 'track-3' | 'track-4';

export type IndexEntryKind =
  | 'book'
  | 'part'
  | 'chapter'
  | 'glossary'
  | 'lean-source'
  | 'workbook'
  | 'pdf';

export interface BilingualText {
  readonly ko: string;
  readonly en: string;
}

export interface PdfVolumeEntry {
  readonly id: string;
  readonly bookId: BookId;
  readonly repo: RepoSlug;
  readonly filename: string;
  readonly url: string;
  readonly lang: 'ko' | 'en';
  readonly volumeKind: 'full' | 'part' | 'appendix';
  readonly label: BilingualText;
  readonly scope: BilingualText;
}

export interface SeriesBookMeta {
  readonly id: BookId;
  readonly order: number;
  readonly code: string;
  readonly repo: RepoSlug;
  readonly repoUrl: string;
  readonly siteUrlKo: string;
  readonly siteUrlEn: string;
  readonly releaseJsonUrl: string;
  readonly languages: readonly ('ko' | 'en')[];
  readonly title: BilingualText;
  readonly subtitle: BilingualText;
  readonly statsBadge: BilingualText;
  readonly summary: BilingualText;
  readonly highlights: readonly BilingualText[];
  readonly quickLinks: readonly {
    readonly kind: 'read' | 'lean' | 'glossary' | 'workbook' | 'repo';
    readonly label: BilingualText;
    readonly urlKo: string;
    readonly urlEn: string;
  }[];
  readonly pdfCount: number;
  readonly tracks: readonly Exclude<TrackId, 'all'>[];
}

export interface PrerequisiteEdge {
  readonly id: string;
  readonly from: BookId;
  readonly to: BookId;
  readonly label: BilingualText;
  readonly tracks: readonly Exclude<TrackId, 'all'>[];
}

export interface GuidedTrack {
  readonly id: Exclude<TrackId, 'all'>;
  readonly number: string;
  readonly title: BilingualText;
  readonly shortLabel: BilingualText;
  readonly summary: BilingualText;
  readonly sequence: readonly BookId[];
  readonly edgeIds: readonly string[];
}

export interface SeriesIndexEntry {
  readonly id: string;
  readonly bookId: BookId;
  readonly kind: IndexEntryKind;
  readonly code: string;
  readonly titleKo: string;
  readonly titleEn: string;
  readonly subtitleKo: string;
  readonly subtitleEn: string;
  readonly urlKo: string;
  readonly urlEn: string;
  readonly langBadge: 'KO/EN' | 'KO' | 'EN';
  readonly keywords: readonly string[];
}

export interface RepoSnapshotMeta {
  readonly repo: RepoSlug;
  readonly releaseJsonUrl: string;
  readonly sourceCommit: string;
}

export interface SeriesIndexPayload {
  readonly schemaVersion: 1;
  readonly counts: {
    readonly books: number;
    readonly parts: number;
    readonly chapters: number;
    readonly glossaries: number;
    readonly leanSources: number;
    readonly workbooks: number;
    readonly pdfs: number;
    readonly total: number;
  };
  readonly snapshots: Record<RepoSlug, RepoSnapshotMeta>;
  readonly entries: readonly SeriesIndexEntry[];
}

export interface ReleaseJsonPayload {
  readonly source_commit?: string;
}
