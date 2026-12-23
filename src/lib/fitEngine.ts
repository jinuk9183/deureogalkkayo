import type {
  Dimensions3D,
  EvaluatedRow,
  FitEvaluation,
  FitVerdict,
  OrientationCheck,
  SpacePreset,
} from '../types/fit.ts';

export const TIGHT_THRESHOLD_CM = 5;

const ORIENTATION_TEMPLATES: Array<{
  id: string;
  label: string;
  axisMap: { x: 'W' | 'D' | 'H'; y: 'W' | 'D' | 'H'; z: 'W' | 'D' | 'H' };
  isUpright: boolean;
}> = [
  { id: 'WDH', label: '정방향 세움 (W×D×H)', axisMap: { x: 'W', y: 'D', z: 'H' }, isUpright: true },
  { id: 'DWH', label: '수평 90° 회전 세움 (D×W×H)', axisMap: { x: 'D', y: 'W', z: 'H' }, isUpright: true },
  { id: 'WHD', label: '앞뒤 눕힘 (W×H×D)', axisMap: { x: 'W', y: 'H', z: 'D' }, isUpright: false },
  { id: 'HWD', label: '앞뒤 눕혀 90° 회전 (H×W×D)', axisMap: { x: 'H', y: 'W', z: 'D' }, isUpright: false },
  { id: 'DHW', label: '옆으로 눕힘 (D×H×W)', axisMap: { x: 'D', y: 'H', z: 'W' }, isUpright: false },
  { id: 'HDW', label: '옆으로 눕혀 90° 회전 (H×D×W)', axisMap: { x: 'H', y: 'D', z: 'W' }, isUpright: false },
];

function getAxisValue(dims: Dimensions3D, axis: 'W' | 'D' | 'H'): number {
  if (axis === 'W') return dims.width;
  if (axis === 'D') return dims.depth;
  return dims.height;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function classifyMargin(minMargin: number): Exclude<FitVerdict, 'unknown'> {
  if (minMargin < 0) return 'no';
  if (minMargin < TIGHT_THRESHOLD_CM) return 'tight';
  return 'ok';
}

export function formatCm(value: number, withSign = false): string {
  const rounded = round1(value);
  const absNum = Math.abs(rounded).toFixed(1);
  if (rounded < 0) return `-${absNum} cm`;
  if (withSign && rounded > 0) return `+${absNum} cm`;
  return `${absNum} cm`;
}

export function formatCmCompact(value: number): string {
  const rounded = round1(value);
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function formatDims3D(dims: Dimensions3D): string {
  return `${formatCmCompact(dims.width)} × ${formatCmCompact(dims.depth)} × ${formatCmCompact(dims.height)} cm`;
}

export function formatDims2D(width: number, height: number): string {
  return `${formatCmCompact(width)} × ${formatCmCompact(height)} cm`;
}

/** 한국어 받침 유무에 따라 주격 조사 '이' 또는 '가'를 붙여 반환한다. */
export function withSubjectParticle(word: string): string {
  const trimmed = word.trim();
  if (!trimmed) return word;
  const code = trimmed.charCodeAt(trimmed.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) {
    return `${trimmed}${(code - 0xac00) % 28 !== 0 ? '이' : '가'}`;
  }
  return `${trimmed}이(가)`;
}

export function isValidDimensions(dims: Dimensions3D | null | undefined): dims is Dimensions3D {
  if (!dims) return false;
  return (
    Number.isFinite(dims.width) &&
    Number.isFinite(dims.depth) &&
    Number.isFinite(dims.height) &&
    dims.width > 0 &&
    dims.depth > 0 &&
    dims.height > 0
  );
}

/**
 * 3D 6방향 회전 + 입구(개구부) 통과 여부를 함께 판정한다.
 * - 각 축 여유 = 공간 치수 - 여유 간격(clearanceCm) - 제품 치수
 * - 트렁크 개구부(폭 × 높이)와 내부 적재 공간(폭 × 길이 × 높이)을 함께 검사한다.
 * - 최소 여유 < 0cm: 불가('no'), 0cm <= 최소 여유 < 5cm: 빠듯함('tight'), >= 5cm: 여유('ok')
 */
export function evaluateFit(
  product: Dimensions3D | null,
  space: SpacePreset,
  options: { clearanceCm: number; uprightOnly: boolean },
): FitEvaluation {
  const clearanceCm = Math.max(0, Math.min(20, Number.isFinite(options.clearanceCm) ? options.clearanceCm : 3));
  const uprightOnly = Boolean(options.uprightOnly);

  if (!isValidDimensions(product)) {
    return {
      verdict: 'unknown',
      best: null,
      orientations: [],
      clearanceCm,
      uprightOnly,
    };
  }

  const orientations: OrientationCheck[] = ORIENTATION_TEMPLATES.map((tpl) => {
    const mapped: Dimensions3D = {
      width: round1(getAxisValue(product, tpl.axisMap.x)),
      depth: round1(getAxisValue(product, tpl.axisMap.y)),
      height: round1(getAxisValue(product, tpl.axisMap.z)),
    };

    const rawInteriorMargins = {
      x: round1(space.interior.width - mapped.width),
      y: round1(space.interior.depth - mapped.depth),
      z: round1(space.interior.height - mapped.height),
    };

    const interiorMargins = {
      x: round1(space.interior.width - clearanceCm - mapped.width),
      y: round1(space.interior.depth - clearanceCm - mapped.depth),
      z: round1(space.interior.height - clearanceCm - mapped.height),
    };

    const openingMargins = {
      w: round1(space.opening.width - clearanceCm - mapped.width),
      h: round1(space.opening.height - clearanceCm - mapped.height),
    };

    const checks: Array<{ label: string; value: number }> = [
      { label: '적재 폭', value: interiorMargins.x },
      { label: '바닥 길이', value: interiorMargins.y },
      { label: '유효 높이', value: interiorMargins.z },
      { label: `${space.openingLabel} 폭`, value: openingMargins.w },
      { label: `${space.openingLabel} 높이`, value: openingMargins.h },
    ];

    const minInteriorMargin = round1(
      Math.min(interiorMargins.x, interiorMargins.y, interiorMargins.z),
    );
    const minOpeningMargin = round1(Math.min(openingMargins.w, openingMargins.h));

    let worst = checks[0];
    for (const check of checks) {
      if (check.value < worst.value) worst = check;
    }

    const minMargin = round1(worst.value);
    const allowed = !uprightOnly || tpl.isUpright;

    return {
      id: tpl.id,
      label: tpl.label,
      mapped,
      axisMap: tpl.axisMap,
      isUpright: tpl.isUpright,
      allowed,
      rawInteriorMargins,
      interiorMargins,
      openingMargins,
      minInteriorMargin,
      minOpeningMargin,
      minMargin,
      fitsInterior: minInteriorMargin >= 0,
      fitsOpening: minOpeningMargin >= 0,
      limitingFactor: worst.label,
      verdict: classifyMargin(minMargin),
    };
  });

  const allowedList = orientations.filter((o) => o.allowed);
  const sorted = [...allowedList].sort((a, b) => {
    if (b.minMargin !== a.minMargin) return b.minMargin - a.minMargin;
    if (a.isUpright !== b.isUpright) return a.isUpright ? -1 : 1;
    return b.minOpeningMargin - a.minOpeningMargin;
  });

  const best = sorted[0] ?? null;
  let diagonalCheckNote: string | undefined;

  if (best && !best.fitsOpening && best.fitsInterior) {
    diagonalCheckNote = '내부 공간에는 들어가지만 입구(개구부)에서 걸립니다. 대각선 기울임 삽입 가능 여부는 현장 확인이 필요합니다.';
  } else if (best && best.verdict === 'no' && uprightOnly) {
    const anyLayingFits = orientations.some((o) => !o.isUpright && o.minMargin >= 0);
    if (anyLayingFits) {
      diagonalCheckNote = '세워서 운반 조건에서는 들어가지 않습니다. 눕혀서 이동 가능한 제품인지 제조사 기준을 확인해 주세요.';
    }
  }

  return {
    verdict: best ? best.verdict : 'unknown',
    best,
    orientations,
    clearanceCm,
    uprightOnly,
    diagonalCheckNote,
  };
}

/**
 * 설명서 말투의 짧은 판정 문장을 생성한다.
 * 예: "트렁크 입구 높이가 2.4 cm 부족해 세워 넣을 수 없습니다. 눕혀서 넣으면 6.0 cm 남습니다."
 */
export function describeFitResult(fit: FitEvaluation): string {
  if (!fit.best) {
    return '대표 모델 치수가 등록되지 않았습니다. 가로 · 깊이 · 높이(cm)를 입력하면 즉시 계산합니다.';
  }

  const best = fit.best;
  const bestUpright = fit.orientations
    .filter((o) => o.isUpright)
    .sort((a, b) => b.minMargin - a.minMargin)[0];
  const bestLaying = fit.orientations
    .filter((o) => !o.isUpright)
    .sort((a, b) => b.minMargin - a.minMargin)[0];

  if (best.verdict === 'no') {
    if (fit.uprightOnly && bestLaying && bestLaying.minMargin >= 0) {
      return `${withSubjectParticle(best.limitingFactor)} ${Math.abs(best.minMargin).toFixed(1)} cm 부족해 세워 넣을 수 없습니다. 눕혀서 넣으면 ${bestLaying.minMargin.toFixed(1)} cm 남습니다.`;
    }
    if (!best.fitsOpening && best.fitsInterior) {
      return `내부 공간에는 들어가지만 ${withSubjectParticle(best.limitingFactor)} ${Math.abs(best.minMargin).toFixed(1)} cm 부족합니다.`;
    }
    return `모든 허용 방향에서 걸립니다. 가장 유리한 배치에서도 ${withSubjectParticle(best.limitingFactor)} ${Math.abs(best.minMargin).toFixed(1)} cm 부족합니다.`;
  }

  if (!best.isUpright && bestUpright && bestUpright.minMargin < 0) {
    return `${withSubjectParticle(bestUpright.limitingFactor)} ${Math.abs(bestUpright.minMargin).toFixed(1)} cm 부족해 세워 넣을 수 없습니다. 눕혀서 넣으면 ${best.minMargin.toFixed(1)} cm 남습니다.`;
  }

  const poseText = best.isUpright ? '세워' : '눕혀서';
  if (best.verdict === 'tight') {
    return `${poseText} 넣을 수 있지만 ${best.limitingFactor} 여유가 ${best.minMargin.toFixed(1)} cm로 빠듯합니다.`;
  }

  return `${poseText} 넣을 수 있습니다. 가장 좁은 ${best.limitingFactor}에서 ${best.minMargin.toFixed(1)} cm 남습니다.`;
}

const VERDICT_ORDER: Record<FitVerdict, number> = {
  ok: 0,
  tight: 1,
  unknown: 2,
  no: 3,
};

/**
 * 판정 가능 여부(여유 → 빠듯함 → 미등록 → 불가) 우선, 동일 판정 내에서는 GenRank 순위·여유 cm 순으로 정렬한다.
 */
export function sortEvaluatedRows(rows: EvaluatedRow[]): EvaluatedRow[] {
  return [...rows].sort((a, b) => {
    const orderDiff = VERDICT_ORDER[a.fit.verdict] - VERDICT_ORDER[b.fit.verdict];
    if (orderDiff !== 0) return orderDiff;
    if (a.isGenRank !== b.isGenRank) return a.isGenRank ? -1 : 1;
    if (a.rank !== b.rank) return a.rank - b.rank;
    const am = a.fit.best?.minMargin ?? -9999;
    const bm = b.fit.best?.minMargin ?? -9999;
    return bm - am;
  });
}
