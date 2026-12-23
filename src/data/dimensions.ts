import carsData from '../../data/cars.json';
import officialSpecsData from '../../data/official-specs.json';
import type { DimensionStatus, ProductDimensionEntry, SpacePreset } from '../types/fit.ts';

export const STATUS_LABELS: Record<DimensionStatus | 'unregistered', string> = {
  official: '공식 제원',
  measured: '실측 기준',
  sample_pending: '참고치(실측 권장)',
  unregistered: '치수 미등록',
};

export interface QuickCategoryItem {
  query: string;
  label: string;
  categoryKey?: string;
  defaultUprightOnly: boolean;
}

export const CAR_SEGMENTS = ['전체', '경·소형', '세단', 'SUV', '미니밴·전기'] as const;

export const QUICK_CATEGORIES: QuickCategoryItem[] = [
  { query: '유모차', label: '유모차', categoryKey: 'products-baby-strollers', defaultUprightOnly: false },
  { query: '카시트', label: '카시트', categoryKey: 'products-baby-strollers', defaultUprightOnly: false },
  { query: '캠핑용품', label: '캠핑용품', categoryKey: 'products-sports-camping', defaultUprightOnly: false },
  { query: '골프백', label: '골프백', defaultUprightOnly: false },
  { query: '캐리어', label: '캐리어', categoryKey: 'products-fashion-luggage', defaultUprightOnly: false },
];

/**
 * 자동차 트렁크는 연식·옵션·트림에 따라 유효 치수가 다르므로
 * data/cars.json의 모든 프리셋을 참고치(실측 권장)로 표기하고 사용자가 수정·저장할 수 있게 한다.
 */
export const SPACE_PRESETS: SpacePreset[] = carsData as SpacePreset[];

/**
 * 제조사 공식 치수와 출처 URL은 data/official-specs.json에 분리 저장해
 * GenRank API 데이터와 투명하게 구분 표기한다.
 */
export const PRODUCT_DIMENSIONS: ProductDimensionEntry[] = officialSpecsData as ProductDimensionEntry[];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsToken(text: string, token: string): boolean {
  const cleanText = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const cleanToken = token.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleanText || !cleanToken) return false;

  if (/^[a-z0-9+ .&-]+$/.test(cleanToken)) {
    const escaped = escapeRegExp(cleanToken).replace(/\s+/g, '\\s+');
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'i');
    return pattern.test(cleanText);
  }

  return cleanText.includes(cleanToken);
}

/**
 * 엄격한 모델명 일치 매칭:
 * 브랜드명만 같고 모델명이 다르거나 확인되지 않은 제품은 절대 다른 모델 치수를 붙이지 않고 null을 반환한다.
 */
export function matchProductDimension(
  entityName: string,
  _categoryHint?: string,
): ProductDimensionEntry | null {
  const normalized = entityName.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;

  for (const item of PRODUCT_DIMENSIONS) {
    if (item.matchable === false) continue;
    if (!item.modelPatterns || item.modelPatterns.length === 0) continue;

    if (item.excludePatterns && item.excludePatterns.some((ex) => containsToken(normalized, ex))) {
      continue;
    }

    const brandTokens = item.brandTokens && item.brandTokens.length > 0
      ? item.brandTokens
      : [item.brand];
    const hasBrand = brandTokens.some((bt) => containsToken(normalized, bt));
    if (!hasBrand) continue;

    const hasExactModel = item.modelPatterns.some((mp) => containsToken(normalized, mp));
    if (hasExactModel) {
      return item;
    }
  }

  return null;
}
