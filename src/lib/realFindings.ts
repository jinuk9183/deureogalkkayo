import { evaluateFit } from './fitEngine.ts';
import type { ProductDimensionEntry, SpacePreset } from '../types/fit.ts';

export const GENRANK_BASE_URL = 'https://www.genrank.com/ko-kr';

export const TARGET_COMPARE_CAR_IDS = [
  'kia-ray',
  'avante-cn7',
  'sorento-mq4',
  'tesla-modely',
  'carnival-ka4',
] as const;

/** 일반 항공사 대표 기내 반입 기준 (cm, 긴 변 → 짧은 변 정렬) */
export const CABIN_LIMIT_SORTED_CM = [55, 40, 20] as const;

export interface CarPassRateRow {
  carId: string;
  carName: string;
  group: string;
  passed: number;
  okCount: number;
  tightCount: number;
  failCount: number;
  total: number;
  passPct: number;
  genrankUrl: string;
}

export interface CabinBaggageItem {
  specId: string;
  brand: string;
  modelName: string;
  sortedDims: [number, number, number];
  diffs: [number, number, number];
  maxOverCm: number;
  exceeds: boolean;
  overLabels: string[];
  isPortableOrCompact: boolean;
  source: string;
  sourceUrl?: string;
  genrankUrl: string;
}

export interface CabinBaggageSummary {
  limit: readonly [number, number, number];
  totalStrollers: number;
  exceedStrollers: number;
  portableCount: number;
  portableExceedCount: number;
  items: CabinBaggageItem[];
}

export interface FeaturedSwapExample {
  carId: string;
  carName: string;
  fromId: string;
  fromLabel: string;
  fromVerdict: 'ok' | 'tight' | 'no' | 'unknown';
  fromMarginCm: number | null;
  fromLimitingFactor: string;
  toId: string;
  toLabel: string;
  toVerdict: 'ok' | 'tight' | 'no' | 'unknown';
  toMarginCm: number | null;
  toLimitingFactor: string;
}

export interface NextMeasurementSchedule {
  dateStr: string; // YYYY-MM-DD (KST 일요일)
  daysLeft: number; // D-N
  compactDate: string; // YYYYMMDD for .ics
}

const PORTABLE_RE = /기내|휴대|절충|초소형|초경량|원핸드/;
const AXIS_NAMES = ['길이', '폭', '두께'] as const;

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function getGenRankCategoryUrl(categoryKey?: string): string {
  const key = categoryKey || 'products-baby-strollers';
  return `${GENRANK_BASE_URL}/c/${encodeURIComponent(key)}`;
}

/**
 * 실제 fitEngine 계산으로 대표 5개 차종의 공식 제원(32종) 통과율을 산출한다.
 */
export function computeCarPassRates(
  cars: SpacePreset[],
  specs: ProductDimensionEntry[],
  clearanceCm = 3,
): CarPassRateRow[] {
  const officialSpecs = specs.filter((s) => s.status === 'official');
  const total = officialSpecs.length;
  const rows: CarPassRateRow[] = [];

  for (const carId of TARGET_COMPARE_CAR_IDS) {
    const car = cars.find((c) => c.id === carId);
    if (!car) continue;

    let okCount = 0;
    let tightCount = 0;
    let failCount = 0;

    for (const spec of officialSpecs) {
      const fit = evaluateFit(spec.dimensions, car, {
        clearanceCm,
        uprightOnly: spec.defaultUprightOnly,
      });
      if (fit.verdict === 'ok') okCount += 1;
      else if (fit.verdict === 'tight') tightCount += 1;
      else failCount += 1;
    }

    const passed = okCount + tightCount;
    const passPct = total > 0 ? round1((passed / total) * 100) : 0;

    rows.push({
      carId: car.id,
      carName: car.name,
      group: car.group,
      passed,
      okCount,
      tightCount,
      failCount,
      total,
      passPct,
      genrankUrl: getGenRankCategoryUrl('products-baby-strollers'),
    });
  }

  return rows;
}

/**
 * data/official-specs.json의 공식 유모차 접이 크기를 3축 내림차순 정렬해
 * 일반 항공사 대표 기내 반입 기준(55×40×20 cm) 초과 여부를 검증한다.
 */
export function computeCabinBaggageChecks(
  specs: ProductDimensionEntry[],
): CabinBaggageSummary {
  const strollers = specs.filter(
    (s) => s.status === 'official' && s.categoryHint === '유모차',
  );

  const items: CabinBaggageItem[] = strollers.map((s) => {
    const sorted = [s.dimensions.width, s.dimensions.depth, s.dimensions.height].sort(
      (a, b) => b - a,
    ) as [number, number, number];
    const diffs = [
      round1(sorted[0] - CABIN_LIMIT_SORTED_CM[0]),
      round1(sorted[1] - CABIN_LIMIT_SORTED_CM[1]),
      round1(sorted[2] - CABIN_LIMIT_SORTED_CM[2]),
    ] as [number, number, number];

    const overLabels: string[] = [];
    diffs.forEach((d, idx) => {
      if (d > 0) overLabels.push(`${AXIS_NAMES[idx]} +${d.toFixed(1)} cm`);
    });

    const maxOverCm = Math.max(0, ...diffs);
    const isPortableOrCompact = PORTABLE_RE.test(`${s.modelName} ${s.measureNote}`);

    return {
      specId: s.id,
      brand: s.brand,
      modelName: s.modelName,
      sortedDims: sorted,
      diffs,
      maxOverCm,
      exceeds: maxOverCm > 0,
      overLabels,
      isPortableOrCompact,
      source: s.source,
      sourceUrl: s.sourceUrl,
      genrankUrl: getGenRankCategoryUrl(s.categoryKey || 'products-baby-strollers'),
    };
  });

  // Sort portable/compact first, then smallest overage first so readers immediately see near-misses
  items.sort((a, b) => {
    if (a.isPortableOrCompact !== b.isPortableOrCompact) {
      return a.isPortableOrCompact ? -1 : 1;
    }
    return a.maxOverCm - b.maxOverCm;
  });

  const portableItems = items.filter((i) => i.isPortableOrCompact);

  return {
    limit: CABIN_LIMIT_SORTED_CM,
    totalStrollers: items.length,
    exceedStrollers: items.filter((i) => i.exceeds).length,
    portableCount: portableItems.length,
    portableExceedCount: portableItems.filter((i) => i.exceeds).length,
    items,
  };
}

/**
 * 아반떼 CN7 기준 실제 대체 모델 교체 예시 (드래곤플라이 → 버터플라이 2)
 */
export function computeFeaturedSwapExample(
  cars: SpacePreset[],
  specs: ProductDimensionEntry[],
  carId = 'avante-cn7',
  fromId = 'stroller-dragonfly',
  toId = 'stroller-butterfly2',
  clearanceCm = 3,
): FeaturedSwapExample | null {
  const car = cars.find((c) => c.id === carId);
  const fromSpec = specs.find((s) => s.id === fromId);
  const toSpec = specs.find((s) => s.id === toId);
  if (!car || !fromSpec || !toSpec) return null;

  const fromFit = evaluateFit(fromSpec.dimensions, car, {
    clearanceCm,
    uprightOnly: fromSpec.defaultUprightOnly,
  });
  const toFit = evaluateFit(toSpec.dimensions, car, {
    clearanceCm,
    uprightOnly: toSpec.defaultUprightOnly,
  });

  return {
    carId: car.id,
    carName: car.name,
    fromId: fromSpec.id,
    fromLabel: `${fromSpec.brand} ${fromSpec.modelName.replace(/\s*\([^)]*\)\s*/g, '')}`,
    fromVerdict: fromFit.verdict,
    fromMarginCm: fromFit.best ? fromFit.best.minMargin : null,
    fromLimitingFactor: fromFit.best?.limitingFactor || '',
    toId: toSpec.id,
    toLabel: `${toSpec.brand} ${toSpec.modelName.replace(/\s*\([^)]*\)\s*/g, '')}`,
    toVerdict: toFit.verdict,
    toMarginCm: toFit.best ? toFit.best.minMargin : null,
    toLimitingFactor: toFit.best?.limitingFactor || '',
  };
}

/**
 * 매주 일요일 KST 기준 다음 측정 주 날짜와 D-N을 계산한다.
 */
export function getNextMeasurementSundayKst(now = new Date()): NextMeasurementSchedule {
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kstDate = new Date(kstMs);
  const kstDay = kstDate.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const daysLeft = kstDay === 0 ? 7 : 7 - kstDay;

  const nextMs = Date.UTC(
    kstDate.getUTCFullYear(),
    kstDate.getUTCMonth(),
    kstDate.getUTCDate() + daysLeft,
  );
  const nextDate = new Date(nextMs);
  const yyyy = nextDate.getUTCFullYear();
  const mm = String(nextDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(nextDate.getUTCDate()).padStart(2, '0');

  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    daysLeft,
    compactDate: `${yyyy}${mm}${dd}`,
  };
}

function escapeIcsText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function nextDayCompact(compactDate: string): string {
  const y = Number(compactDate.slice(0, 4));
  const m = Number(compactDate.slice(4, 6)) - 1;
  const d = Number(compactDate.slice(6, 8));
  const next = new Date(Date.UTC(y, m, d + 1));
  return `${next.getUTCFullYear()}${String(next.getUTCMonth() + 1).padStart(2, '0')}${String(next.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Google/Apple 캘린더에서 바로 열 수 있는 RFC 5545 .ics 문자열 생성
 */
export function buildMeasurementIcs(opts: {
  carName: string;
  itemName: string;
  verdictLabel: string;
  schedule: NextMeasurementSchedule;
  url: string;
}): string {
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const dtStart = opts.schedule.compactDate;
  const dtEnd = nextDayCompact(dtStart);
  const uid = `deureogalkkayo-${dtStart}-${Math.random().toString(36).slice(2, 8)}@vercel.app`;
  const summary = `[들어갈까요?] ${opts.carName} × ${opts.itemName} 새 측정 주 순위 확인`;
  const description = [
    `차종: ${opts.carName}`,
    `관심 제품: ${opts.itemName} (현재 판정: ${opts.verdictLabel})`,
    `다음 GenRank 측정 주(${opts.schedule.dateStr}, KST 일요일) 업데이트 후 AI 추천 순위와 적재 여부를 다시 확인하세요.`,
    `확인 링크: ${opts.url}`,
    `출처: GenRank.com`,
  ].join('\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Deureogalkkayo//Trunk Fit Check//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${opts.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
