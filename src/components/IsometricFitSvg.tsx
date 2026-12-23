import { useMemo, useState, type CSSProperties } from 'react';
import { formatCm, formatCmCompact, formatDims3D } from '../lib/fitEngine.ts';
import type { FitEvaluation, OrientationCheck, SpacePreset } from '../types/fit.ts';
import { VerdictTag } from './VerdictTag.tsx';

export type PoseMode = 'best' | 'upright' | 'flat';

interface IsometricFitSvgProps {
  space: SpacePreset;
  evaluation: FitEvaluation;
  clearanceCm: number;
  productLabel: string;
  poseMode?: PoseMode;
  rotated90?: boolean;
  onPoseModeChange?: (mode: PoseMode) => void;
  onRotated90Change?: (rotated: boolean) => void;
}

const COS30 = Math.cos(Math.PI / 6); // 0.866025
const SIN30 = 0.5;

const VERDICT_COLORS = {
  ok: {
    stroke: '#1B5E3C',
    top: 'rgba(27, 94, 60, 0.24)',
    left: 'rgba(27, 94, 60, 0.14)',
    right: 'rgba(27, 94, 60, 0.08)',
  },
  tight: {
    stroke: '#A35B0E',
    top: 'rgba(163, 91, 14, 0.24)',
    left: 'rgba(163, 91, 14, 0.15)',
    right: 'rgba(163, 91, 14, 0.09)',
  },
  no: {
    stroke: '#A62E22',
    top: 'rgba(166, 46, 34, 0.16)',
    left: 'rgba(166, 46, 34, 0.10)',
    right: 'rgba(166, 46, 34, 0.06)',
  },
} as const;

const HALO_STYLE: CSSProperties = {
  paintOrder: 'stroke',
  stroke: '#FFFFFF',
  strokeWidth: 4,
  strokeLinejoin: 'round',
};

const TRANSITION_STYLE: CSSProperties = {
  transition: 'all 220ms cubic-bezier(0.16, 1, 0.3, 1)',
};

function pointsStr(pts: Array<[number, number]>): string {
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function swapXYPairId(id: string): string {
  const map: Record<string, string> = {
    WDH: 'DWH',
    DWH: 'WDH',
    WHD: 'HWD',
    HWD: 'WHD',
    DHW: 'HDW',
    HDW: 'DHW',
  };
  return map[id] || id;
}

export function resolvePoseOrientation(
  evaluation: FitEvaluation,
  poseMode: PoseMode,
  rotated90: boolean,
): OrientationCheck | null {
  if (evaluation.orientations.length === 0) return null;

  let base: OrientationCheck | undefined;
  if (poseMode === 'best') {
    base = evaluation.best ?? evaluation.orientations[0];
  } else if (poseMode === 'upright') {
    base = [...evaluation.orientations]
      .filter((o) => o.isUpright)
      .sort((a, b) => b.minMargin - a.minMargin)[0];
  } else {
    base = [...evaluation.orientations]
      .filter((o) => !o.isUpright)
      .sort((a, b) => b.minMargin - a.minMargin)[0];
  }

  if (!base) return evaluation.best;
  if (!rotated90) return base;

  const swappedId = swapXYPairId(base.id);
  return evaluation.orientations.find((o) => o.id === swappedId) ?? base;
}

export function describePoseLabel(poseMode: PoseMode, rotated90: boolean): string {
  const base = poseMode === 'best' ? '최적 배치' : poseMode === 'upright' ? '세우기' : '눕히기';
  return rotated90 ? `${base} · 90° 회전` : base;
}

export function IsometricFitSvg({
  space,
  evaluation,
  clearanceCm,
  productLabel,
  poseMode: controlledPoseMode,
  rotated90: controlledRotated90,
  onPoseModeChange,
  onRotated90Change,
}: IsometricFitSvgProps) {
  const [internalPoseMode, setInternalPoseMode] = useState<PoseMode>('best');
  const [internalRotated90, setInternalRotated90] = useState(false);

  const poseMode = controlledPoseMode ?? internalPoseMode;
  const rotated90 = controlledRotated90 ?? internalRotated90;

  const setPoseMode = (next: PoseMode) => {
    if (onPoseModeChange) onPoseModeChange(next);
    else setInternalPoseMode(next);
  };

  const setRotated90 = (next: boolean) => {
    if (onRotated90Change) onRotated90Change(next);
    else setInternalRotated90(next);
  };

  const activeOrientation: OrientationCheck | null = useMemo(
    () => resolvePoseOrientation(evaluation, poseMode, rotated90),
    [evaluation, poseMode, rotated90],
  );

  if (!activeOrientation) return null;

  const palette = VERDICT_COLORS[activeOrientation.verdict];
  const isOverflow = activeOrientation.verdict === 'no';
  const uid = `iso-${activeOrientation.id}-${activeOrientation.verdict}-${space.mode}`;

  const sw = space.interior.width;
  const sd = space.interior.depth;
  const sh = space.interior.height;
  const ow = space.opening.width;
  const oh = space.opening.height;

  const bx = activeOrientation.mapped.width;
  const by = activeOrientation.mapped.depth;
  const bz = activeOrientation.mapped.height;

  // Position product centered in X, pushed inside slightly from opening front plane (Y)
  const px0 = (sw - bx) / 2;
  const px1 = px0 + bx;
  const py0 = (sd - by) / 2;
  const py1 = py0 + by;
  const pz0 = 0;
  const pz1 = bz;

  // Bounding extents for framing both space & potentially overflowing box
  const minX = Math.min(0, px0);
  const maxX = Math.max(sw, px1);
  const minY = Math.min(0, py0);
  const maxY = Math.max(sd, py1);
  const minZ = 0;
  const maxZ = Math.max(sh, oh, pz1);

  const isoRaw = (x: number, y: number, z: number): [number, number] => [
    (x - y) * COS30,
    (x + y) * SIN30 - z,
  ];

  // Project all 8 corners of bounding envelope to fit SVG cleanly
  const envPts: Array<[number, number]> = [];
  for (const x of [minX, maxX]) {
    for (const y of [minY, maxY]) {
      for (const z of [minZ, maxZ]) {
        envPts.push(isoRaw(x, y, z));
      }
    }
  }
  const rawMinU = Math.min(...envPts.map((p) => p[0]));
  const rawMaxU = Math.max(...envPts.map((p) => p[0]));
  const rawMinV = Math.min(...envPts.map((p) => p[1]));
  const rawMaxV = Math.max(...envPts.map((p) => p[1]));

  const viewW = 680;
  const viewH = 308;
  const padX = 112;
  const padTop = 36;
  const padBottom = 64;
  const spanU = Math.max(rawMaxU - rawMinU, 1);
  const spanV = Math.max(rawMaxV - rawMinV, 1);
  const scale = Math.min((viewW - padX * 2) / spanU, (viewH - padTop - padBottom) / spanV);

  const offsetX = viewW / 2 - ((rawMinU + rawMaxU) / 2) * scale;
  const offsetY = padTop + (viewH - padTop - padBottom) / 2 - ((rawMinV + rawMaxV) / 2) * scale;

  const p = (x: number, y: number, z: number): [number, number] => {
    const [u, v] = isoRaw(x, y, z);
    return [offsetX + u * scale, offsetY + v * scale];
  };

  // Space corners
  const s000 = p(0, 0, 0);
  const s100 = p(sw, 0, 0);
  const s110 = p(sw, sd, 0);
  const s010 = p(0, sd, 0);
  const s001 = p(0, 0, sh);
  const s101 = p(sw, 0, sh);
  const s111 = p(sw, sd, sh);
  const s011 = p(0, sd, sh);

  // Opening frame centered at front plane (y = sd, closest face facing the viewer).
  // In isoRaw (x-y, (x+y)*0.5-z): +x goes down-right, +y goes down-left toward viewer, +z goes up.
  const ox0 = (sw - ow) / 2;
  const ox1 = ox0 + ow;
  const openFront00 = p(ox0, sd, 0);
  const openFront10 = p(ox1, sd, 0);
  const openFront11 = p(ox1, sd, oh);
  const openFront01 = p(ox0, sd, oh);

  // Product corners
  const b001 = p(px0, py0, pz1);
  const b101 = p(px1, py0, pz1);
  const b111 = p(px1, py1, pz1);
  const b011 = p(px0, py1, pz1);
  const b010 = p(px0, py1, pz0);
  const b110 = p(px1, py1, pz0);
  const b100 = p(px1, py0, pz0);

  // Overflow flags for clear feedback
  const overflowItems: string[] = [];
  if (activeOrientation.interiorMargins.x < 0) {
    overflowItems.push(`적재 폭 ${formatCm(activeOrientation.interiorMargins.x)}`);
  }
  if (activeOrientation.interiorMargins.y < 0) {
    overflowItems.push(`바닥 길이 ${formatCm(activeOrientation.interiorMargins.y)}`);
  }
  if (activeOrientation.interiorMargins.z < 0) {
    overflowItems.push(`유효 높이 ${formatCm(activeOrientation.interiorMargins.z)}`);
  }
  if (activeOrientation.openingMargins.w < 0) {
    overflowItems.push(`입구 폭 ${formatCm(activeOrientation.openingMargins.w)}`);
  }
  if (activeOrientation.openingMargins.h < 0) {
    overflowItems.push(`입구 높이 ${formatCm(activeOrientation.openingMargins.h)}`);
  }

  // Leader line anchor on top-right corner of product box
  const topAnchor = b101;
  const labelTargetX = Math.min(viewW - 14, Math.max(b101[0] + 44, s101[0] + 22));
  const labelTargetY = Math.max(24, Math.min(topAnchor[1] - 18, viewH - 60));

  // Silhouette guides
  const seatBackTopLeft = p(0, Math.max(0, sd * 0.14), sh);
  const seatBackTopRight = p(sw, Math.max(0, sd * 0.14), sh);
  const bumperLeft = p(ox0 - 10, sd + 8, 0);
  const bumperRight = p(ox1 + 10, sd + 8, 0);
  const archMid = p((ox0 + ox1) / 2, sd, Math.min(sh + 6, oh + (sh - oh) * 0.55 + 4));

  // Home door frame & handle
  const casingL0 = p(ox0 - 7, sd, 0);
  const casingL1 = p(ox0 - 7, sd, oh + 7);
  const casingR1 = p(ox1 + 7, sd, oh + 7);
  const casingR0 = p(ox1 + 7, sd, 0);
  const handlePos = p(ox1 - 6, sd, Math.min(oh - 20, 100));
  const floorL = p(-18, sd, 0);
  const floorR = p(sw + 18, sd, 0);

  return (
    <div className="border border-[#D9D5CA] bg-[#FFFFFF]">
      {/* Header + Mini Orientation Toggle Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-[#EAE7DF] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
          <span className="font-bold text-[#1A1A18]">입체 투시 (Isometric 3D)</span>
          <span className="text-[#63615A] font-mono tabular-nums">
            {formatDims3D(activeOrientation.mapped)}
          </span>
          <VerdictTag verdict={activeOrientation.verdict} compact />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1" role="group" aria-label="입체 배치 방향 전환">
          {([
            ['best', '최적 배치'],
            ['upright', '세우기'],
            ['flat', '눕히기'],
          ] as Array<[PoseMode, string]>).map(([key, text]) => {
            const active = poseMode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setPoseMode(key);
                  if (key === 'best') setRotated90(false);
                }}
                className={`h-7 px-2.5 text-[11px] border transition-colors cursor-pointer whitespace-nowrap rounded-[2px] ${
                  active
                    ? 'border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] font-medium'
                    : 'border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] hover:border-[#1A1A18] hover:text-[#1A1A18]'
                }`}
              >
                {text}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setRotated90(!rotated90)}
            className={`h-7 px-2.5 text-[11px] border transition-colors cursor-pointer whitespace-nowrap rounded-[2px] ${
              rotated90
                ? 'border-[#1A1A18] bg-[#F4F2EC] text-[#1A1A18] font-medium'
                : 'border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] hover:border-[#1A1A18] hover:text-[#1A1A18]'
            }`}
          >
            90° 회전
          </button>
        </div>
      </div>

      {/* Isometric SVG Canvas */}
      <div className="p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="w-full h-auto drafting-grid"
          role="img"
          aria-label={`등각 투영 3D 도면: ${space.name} 내부 대비 ${productLabel} (${activeOrientation.label})`}
        >
          <defs>
            <pattern
              id={`${uid}-hatch`}
              width="7"
              height="7"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="7" stroke="#A62E22" strokeWidth="1.2" strokeOpacity="0.45" />
            </pattern>
            <marker
              id={`${uid}-dot`}
              viewBox="0 0 6 6"
              refX="3"
              refY="3"
              markerWidth="4.5"
              markerHeight="4.5"
            >
              <circle cx="3" cy="3" r="2" fill={palette.stroke} />
            </marker>
          </defs>

          {/* Subtle real-space silhouette guides behind wireframe */}
          {space.mode === 'car' ? (
            <g fill="none" stroke="#C5C0B4" strokeWidth="1">
              {/* 2nd-row backrest slope plane at back of trunk */}
              <polygon
                points={pointsStr([s000, s100, seatBackTopRight, seatBackTopLeft])}
                fill="rgba(26, 26, 24, 0.02)"
                stroke="#C5C0B4"
                strokeDasharray="3 3"
              />
              {/* Rear bumper floor contour */}
              <line x1={bumperLeft[0]} y1={bumperLeft[1]} x2={bumperRight[0]} y2={bumperRight[1]} stroke="#B8B3A6" />
              {/* Tailgate arch curve above opening */}
              <path
                d={`M ${openFront01[0]},${openFront01[1]} Q ${archMid[0]},${archMid[1]} ${openFront11[0]},${openFront11[1]}`}
                stroke="#B8B3A6"
                strokeDasharray="4 3"
              />
            </g>
          ) : (
            <g fill="none" stroke="#C5C0B4" strokeWidth="1">
              {/* Floor datum line */}
              <line x1={floorL[0]} y1={floorL[1]} x2={floorR[0]} y2={floorR[1]} stroke="#B8B3A6" />
              {/* Outer doorway casing */}
              <polyline points={pointsStr([casingL0, casingL1, casingR1, casingR0])} stroke="#B8B3A6" />
              {/* Door handle mark */}
              <circle cx={handlePos[0]} cy={handlePos[1]} r="2.6" fill="#FFFFFF" stroke="#63615A" strokeWidth="1" />
              <line
                x1={handlePos[0]}
                y1={handlePos[1]}
                x2={handlePos[0] - 8}
                y2={handlePos[1] - 4}
                stroke="#63615A"
                strokeWidth="1"
              />
            </g>
          )}

          {/* Back space wireframe edges */}
          <g fill="none" stroke="#9C978B" strokeWidth="0.9" strokeDasharray="4 3">
            <line x1={s000[0]} y1={s000[1]} x2={s100[0]} y2={s100[1]} />
            <line x1={s000[0]} y1={s000[1]} x2={s010[0]} y2={s010[1]} />
            <line x1={s000[0]} y1={s000[1]} x2={s001[0]} y2={s001[1]} />
            <line x1={s001[0]} y1={s001[1]} x2={s101[0]} y2={s101[1]} />
            <line x1={s001[0]} y1={s001[1]} x2={s011[0]} y2={s011[1]} />
            <line x1={s100[0]} y1={s100[1]} x2={s101[0]} y2={s101[1]} />
            <line x1={s010[0]} y1={s010[1]} x2={s011[0]} y2={s011[1]} />
          </g>

          {/* Subtle translucent floor plane */}
          <polygon
            points={pointsStr([s000, s100, s110, s010])}
            fill="rgba(244, 242, 236, 0.45)"
            stroke="#B8B3A6"
            strokeWidth="0.75"
          />

          {/* Product 3D Isometric Solid Box (3 shaded faces + red hatch when overflowing) */}
          <g>
            {/* Right-front face (x = px1) */}
            <polygon
              points={pointsStr([b100, b110, b111, b101])}
              fill={isOverflow ? `url(#${uid}-hatch)` : palette.right}
              stroke={palette.stroke}
              strokeWidth="1.2"
              style={TRANSITION_STYLE}
            />
            {/* Left-front face (y = py1) */}
            <polygon
              points={pointsStr([b010, b110, b111, b011])}
              fill={isOverflow ? `url(#${uid}-hatch)` : palette.left}
              stroke={palette.stroke}
              strokeWidth="1.2"
              style={TRANSITION_STYLE}
            />
            {/* Top face (z = pz1) */}
            <polygon
              points={pointsStr([b001, b101, b111, b011])}
              fill={palette.top}
              stroke={palette.stroke}
              strokeWidth="1.25"
              style={TRANSITION_STYLE}
            />
            {isOverflow && (
              <polygon
                points={pointsStr([b001, b101, b111, b011])}
                fill={`url(#${uid}-hatch)`}
                stroke="none"
                style={TRANSITION_STYLE}
              />
            )}
          </g>

          {/* Front Opening Frame (closest face at y = sd, drawn on top for clear passage check) */}
          <polygon
            points={pointsStr([openFront00, openFront10, openFront11, openFront01])}
            fill="none"
            stroke={activeOrientation.fitsOpening ? '#1A1A18' : '#A62E22'}
            strokeWidth="1.15"
            strokeDasharray="6 3"
          />

          {/* Space Outer Front Vertical/Top Wireframe */}
          <g fill="none" stroke="#9C978B" strokeWidth="0.9">
            <line x1={s110[0]} y1={s110[1]} x2={s111[0]} y2={s111[1]} strokeDasharray="3 3" />
            <line x1={s101[0]} y1={s101[1]} x2={s111[0]} y2={s111[1]} strokeDasharray="3 3" />
            <line x1={s011[0]} y1={s011[1]} x2={s111[0]} y2={s111[1]} strokeDasharray="3 3" />
          </g>

          {/* Leader Line + Product Label outside box to prevent overlap */}
          <polyline
            points={`${topAnchor[0].toFixed(1)},${topAnchor[1].toFixed(1)} ${(labelTargetX - 10).toFixed(1)},${labelTargetY.toFixed(1)} ${labelTargetX.toFixed(1)},${labelTargetY.toFixed(1)}`}
            fill="none"
            stroke={palette.stroke}
            strokeWidth="0.9"
            markerStart={`url(#${uid}-dot)`}
          />
          <text
            x={labelTargetX + 5}
            y={labelTargetY - 2}
            fontSize="10.5"
            fontWeight="600"
            fill={palette.stroke}
            style={HALO_STYLE}
            className="font-mono tabular-nums"
          >
            {formatCmCompact(bx)} × {formatCmCompact(by)} × {formatCmCompact(bz)} cm
          </text>
          <text
            x={labelTargetX + 5}
            y={labelTargetY + 12}
            fontSize="9.5"
            fill={isOverflow ? '#A62E22' : '#63615A'}
            style={HALO_STYLE}
          >
            {isOverflow
              ? overflowItems.slice(0, 2).join(' · ')
              : `최소 여유 ${formatCm(activeOrientation.minMargin, true)}`}
          </text>

          {/* Opening & Space Axis Labels (offset into clear margin with #FAF9F5 backing halo) */}
          {(() => {
            const labelText = `${space.openingLabel} ${formatCmCompact(ow)} × ${formatCmCompact(oh)} cm`;
            const lx = (openFront00[0] + openFront10[0]) / 2;
            const ly = Math.min(viewH - 34, Math.max(openFront00[1], openFront10[1]) + 26);
            const boxW = Math.max(126, labelText.length * 6.4 + 14);
            return (
              <g>
                <rect
                  x={lx - boxW / 2}
                  y={ly - 11}
                  width={boxW}
                  height={17}
                  rx="2"
                  fill="#FAF9F5"
                  stroke="#D9D5CA"
                  strokeWidth="0.75"
                />
                <text
                  x={lx}
                  y={ly + 1}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#1A1A18"
                  style={{ paintOrder: 'stroke', stroke: '#FAF9F5', strokeWidth: 3, strokeLinejoin: 'round' }}
                  className="font-mono tabular-nums"
                >
                  {labelText}
                </text>
              </g>
            );
          })()}
          <text
            x={10}
            y={viewH - 12}
            fontSize="9.5"
            fill="#63615A"
            style={HALO_STYLE}
          >
            {space.mode === 'car' ? '점선 실루엣: 2열 시트 경사 · 개구부 아치 · 범퍼선' : '실루엣: 문틀 프레임 · 손잡이 위치 · 바닥 기준선'}
          </text>
          <text
            x={viewW - 10}
            y={viewH - 12}
            textAnchor="end"
            fontSize="9.5"
            fill="#63615A"
            style={HALO_STYLE}
            className="font-mono tabular-nums"
          >
            여유 간격 {formatCm(clearanceCm)} 적용
          </text>
        </svg>
      </div>

      {/* Concise Pose Verdict Strip */}
      <div className="px-3.5 py-2 border-t border-[#EAE7DF] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#63615A]">
        <span>
          현재 보기: <strong className="text-[#1A1A18] font-medium">{activeOrientation.label}</strong>
          {!activeOrientation.allowed && (
            <span className="ml-1.5 text-[#A62E22]">(세움 고정 규칙상 실제 판정에서는 제외)</span>
          )}
        </span>
        <span className="font-mono tabular-nums">
          {isOverflow
            ? overflowItems.join(' · ')
            : `가장 좁은 축: ${activeOrientation.limitingFactor} ${formatCm(activeOrientation.minMargin, true)}`}
        </span>
      </div>
    </div>
  );
}
