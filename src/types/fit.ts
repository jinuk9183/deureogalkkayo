export type SpaceMode = 'car' | 'home';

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
  opening: Opening2D;            // 주 개구부 (트렁크 입구 또는 현관문)
  openingLabel: string;
  secondaryOpening?: Opening2D;  // 보조 개구부 (엘리베이터 도어)
  secondaryOpeningLabel?: string;
  source: string;
  sourceUrl?: string;
  status: DimensionStatus;
}

export interface ProductDimensionEntry {
  id: string;
  categoryHint: string;       // GenRank 카테고리 검색·매칭 힌트
  brand: string;              // 브랜드명
  brandTokens?: string[];     // 정확한 브랜드 확인 토큰
  modelPatterns?: string[];   // 정확한 모델명 패턴 (빈 배열이면 GenRank 자동 매칭 안 함)
  excludePatterns?: string[]; // 혼동 방지 제외 패턴
  matchable?: boolean;        // false면 참고 규격 계산기 전용 (GenRank 엔티티 자동 매칭 금지)
  modelName: string;          // 대표 모델명
  dimensions: Dimensions3D;   // cm
  defaultUprightOnly: boolean;
  measureNote: string;        // 예: "시트 장착 폴딩 기준", "설치 박스 기준"
  source: string;
  sourceUrl?: string;
  status: DimensionStatus;
}

export interface OrientationCheck {
  id: string;
  label: string;
  mapped: Dimensions3D; // x=적재폭 방향, y=바닥깊이 방향, z=유효높이 방향
  axisMap: { x: 'W' | 'D' | 'H'; y: 'W' | 'D' | 'H'; z: 'W' | 'D' | 'H' };
  isUpright: boolean;
  allowed: boolean;
  rawInteriorMargins: { x: number; y: number; z: number };
  interiorMargins: { x: number; y: number; z: number }; // clearance 적용 후
  openingMargins: { w: number; h: number };             // clearance 적용 후
  secondaryMargins?: { w: number; h: number };          // clearance 적용 후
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
  score?: number;
  mentionShare?: number;
  aiCount?: number;
  weekStart?: string;
  genrankUrl: string;
  raw?: Record<string, unknown>;
}

export interface GenRankQuestion {
  id: string;
  text: string;
  topic?: string;
  genrankUrl?: string;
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
  mode: SpaceMode;
  carPresetId: string;
  homePresetId: string;
  customSpaces: Record<SpaceMode, SpacePreset | null>;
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
