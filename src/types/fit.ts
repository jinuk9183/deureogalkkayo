export type SpaceMode = 'car';

export type DimensionStatus = 'official' | 'measured' | 'sample_pending';

export type FitVerdict = 'ok' | 'tight' | 'no' | 'unknown';

export interface Dimensions3D {
  width: number;  // W (cm)
  depth: number;  // D (cm)
  height: number; // H (cm)
}

export interface Opening2D {
  width: number;  // 유효폭 (cm)
  height: number; // 유효높이 (cm)
}

export interface SpacePreset {
  id: string;
  mode: SpaceMode;
  segment?: string;
  group: string;
  name: string;
  subtitle: string;
  interior: Dimensions3D;        // 내부 공간 (적재 폭 × 바닥 길이 × 유효 높이)
  opening: Opening2D;            // 트렁크 입구
  openingLabel: string;
  source: string;
  sourceUrl?: string;
  status: DimensionStatus;
}

export interface ProductDimensionEntry {
  id: string;
  categoryHint: string;       // 유모차 | 카시트 | 캠핑 | 캐리어 | 골프백
  categoryKey?: string;       // GenRank 카테고리 키
  brand: string;              // 브랜드명
  brandTokens?: string[];     // 정확한 브랜드 확인 토큰
  modelPatterns?: string[];   // 정확한 모델명 패턴 (빈 배열이면 GenRank 자동 매칭 안 함)
  excludePatterns?: string[]; // 혼동 방지 제외 패턴
  matchable?: boolean;        // false면 참고 규격 전용 (GenRank 엔티티 자동 매칭 금지)
  modelName: string;          // 대표 모델명
  dimensions: Dimensions3D;   // cm
  defaultUprightOnly: boolean;
  measureNote: string;
  source: string;
  sourceUrl?: string;
  status: DimensionStatus;
}

export interface OrientationCheck {
  id: string;
  label: string;
  mapped: Dimensions3D;
  axisMap: { x: 'W' | 'D' | 'H'; y: 'W' | 'D' | 'H'; z: 'W' | 'D' | 'H' };
  isUpright: boolean;
  allowed: boolean;
  rawInteriorMargins: { x: number; y: number; z: number };
  interiorMargins: { x: number; y: number; z: number };
  openingMargins: { w: number; h: number };
  minInteriorMargin: number;
  minOpeningMargin: number;
  minMargin: number;
  fitsInterior: boolean;
  fitsOpening: boolean;
  limitingFactor: string;
  verdict: Exclude<FitVerdict, 'unknown'>;
}

export interface FitEvaluation {
  verdict: FitVerdict;
  best: OrientationCheck | null;
  orientations: OrientationCheck[];
  clearanceCm: number;
  uprightOnly: boolean;
  diagonalCheckNote?: string;
}

export interface GenRankCategory {
  key: string;
  name: string;
  description?: string;
  weekStart?: string;
  genrankUrl: string;
}

export interface GenRankRankingItem {
  id: string;
  rank: number;
  name: string;
  slug?: string;
  score?: number;
  mentionShare?: number;
  aiCount?: number;
  weekStart?: string;
  genrankUrl: string;
  raw?: Record<string, unknown>;
}

export interface GenRankQuestion {
  id: string;
  slug?: string;
  text: string;
  topic?: string;
  genrankUrl: string;
}

export interface GenRankResponseSample {
  categoryKey?: string;
  slug: string;
  question: string;
  model: string;
  responseText: string;
  weekStart?: string;
  genrankUrl: string;
}

export interface GenRankMatrixCell {
  model: string;
  value: number;
}

export interface GenRankMatrixRow {
  entity: string;
  slug?: string;
  cells: GenRankMatrixCell[];
  weeksCount?: number;
  genrankUrl: string;
}

export interface GenRankContradiction {
  brand: string;
  modelName: string;
  specId: string;
  specDims: Dimensions3D;
  carName: string;
  openingMarginCm: number;
  limitingFactor: string;
  excerpt: string;
  aiModel: string;
  slug: string;
  genrankUrl: string;
}

export interface GenRankModelStat {
  modelId: string;
  name: string;
  mentions: number;
  trials: number;
  rate: number;
}

export interface GenRankModelVariance {
  entity: string;
  rank?: number;
  topModel: string;
  topValue: number;
  topMentions?: number;
  topTrials?: number;
  lowModel: string;
  lowValue: number;
  lowMentions?: number;
  lowTrials?: number;
  spread: number;
  unit: '%' | '%p' | '회';
  models?: GenRankModelStat[];
  genrankUrl: string;
}

export interface GenRankCitationTypeStat {
  type: string;
  label: string;
  count: number;
  pct: number;
}

export interface GenRankCitationDomain {
  domain: string;
  type?: string;
  count: number;
  pct?: number;
  urls: Array<{ url: string; title?: string; count?: number }>;
}

export interface GenRankCitationsInsight {
  categoryKey: string;
  categoryName: string;
  weekStart: string | null;
  totalCitations: number;
  types: GenRankCitationTypeStat[];
  blogCommunityPct: number;
  officialRefPct: number;
  domains: GenRankCitationDomain[];
  genrankUrl: string;
}

export interface GenRankHistoryPoint {
  week: string;
  rank: number | null;
  score?: number | null;
  mentionRate?: number | null;
}

export interface GenRankHistoryEntity {
  id: string;
  slug?: string;
  name: string;
  categoryKey: string;
  latestRank: number | null;
  prevRank: number | null;
  weeklyDelta: number | null; // positive = climbed up (e.g. #8 -> #3 => +5)
  trend12wDelta: number | null; // positive = climbed up over available weeks
  latestScore?: number | null;
  prevScore?: number | null;
  scoreDelta?: number | null;
  points: GenRankHistoryPoint[];
  genrankUrl: string;
}

export interface GenRankHistoryInsight {
  weeks: string[];
  entities: GenRankHistoryEntity[];
  risers: GenRankHistoryEntity[];
  fallers: GenRankHistoryEntity[];
  genrankUrl: string;
}

export interface GenRankGraphNode {
  id: string;
  slug?: string;
  name: string;
  type?: string;
  count?: number;
  categoryKey: string;
}

export interface GenRankGraphEdge {
  source: string;
  target: string;
  sourceName: string;
  targetName: string;
  answers: number;
  weight?: number;
  categoryKey: string;
}

export interface GenRankGraphInsight {
  nodes: GenRankGraphNode[];
  edges: GenRankGraphEdge[];
  genrankUrl: string;
}

export interface GenRankInsights {
  sample_count: number;
  analyzed_week_start: string | null;
  keyword_match: {
    count: number;
    total: number;
    pct: number;
    sample_slug: string | null;
    sample_url: string | null;
  } | null;
  no_numeric_spec: {
    count: number;
    total: number;
    pct: number;
    sample_slug: string | null;
    sample_url: string | null;
  } | null;
  contradictions: GenRankContradiction[];
  model_variance: GenRankModelVariance[];
  citations?: GenRankCitationsInsight | null;
  citations_by_category?: Record<string, GenRankCitationsInsight>;
  history?: GenRankHistoryInsight | null;
  history_by_category?: Record<string, GenRankHistoryInsight>;
  graph?: GenRankGraphInsight | null;
  graph_by_category?: Record<string, GenRankGraphInsight>;
}

export interface GenRankSnapshotCategory {
  key: string;
  name: string;
  week_start: string | null;
  category_url: string;
  rankings: GenRankRankingItem[];
  questions: GenRankQuestion[];
  matrix: unknown;
  citations?: unknown;
  history?: unknown;
  graph?: unknown;
}

export interface GenRankSnapshot {
  schema_version: number;
  source: 'GenRank.com';
  language: 'ko';
  status: 'live' | 'awaiting_key';
  week_start: string | null;
  fetched_at: string | null;
  note?: string;
  categories: Record<string, GenRankSnapshotCategory>;
  insights: GenRankInsights;
}

export interface GenRankEntityDetail {
  id: string;
  name: string;
  summary?: string;
  mentionRate?: number;
  rank?: number;
  weekStart?: string;
  aiBreakdown: Array<{ label: string; value: string }>;
  citations: Array<{ title: string; url: string }>;
  genrankUrl: string;
}

export interface ApiErrorInfo {
  code: string;
  status: number;
  message: string;
  hint: string;
}

export interface EvaluatedRow {
  rowKey: string;
  rank: number;
  brand: string;
  entityId?: string;
  specId?: string;
  categoryKey?: string;
  categoryHint: string;
  weekStart?: string;
  score?: number;
  mentionShare?: number;
  genrankUrl?: string;
  isGenRank: boolean;
  modelName: string;
  dimensions: Dimensions3D | null;
  defaultUprightOnly: boolean;
  measureNote: string;
  source: string;
  sourceUrl?: string;
  status: DimensionStatus | 'unregistered';
  isUserOverride: boolean;
  fit: FitEvaluation;
}

export interface SavedUserSettings {
  carPresetId: string;
  customCar: SpacePreset | null;
  clearanceCm: number;
  uprightOverride: boolean | null;
  productOverrides: Record<
    string,
    {
      modelName: string;
      dimensions: Dimensions3D;
      uprightOnly: boolean;
    }
  >;
}

export interface CarMemoryState {
  carId: string;
  carName: string;
  rememberedAt: string;
  lastWeekStart: string | null;
  lastRankings: Record<string, Record<string, number>>; // categoryKey -> { entityName/id -> rank }
}

export interface SavedCandidateItem {
  rowKey: string;
  specId?: string;
  entityId?: string;
  categoryKey?: string;
  categoryHint: string;
  brand: string;
  modelName: string;
  savedRank: number | null;
  savedWeekStart: string | null;
  savedAt: string;
  genrankUrl?: string;
}
