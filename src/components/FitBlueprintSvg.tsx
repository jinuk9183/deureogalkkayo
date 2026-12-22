import type { CSSProperties } from 'react';
import { formatCm, formatCmCompact } from '../lib/fitEngine.ts';
import type { OrientationCheck, SpacePreset } from '../types/fit.ts';

interface FitBlueprintSvgProps {
  space: SpacePreset;
  orientation: OrientationCheck;
  clearanceCm: number;
  productLabel: string;
}

const VERDICT_LINE = {
  ok: '#1B5E3C',
  tight: '#A35B0E',
  no: '#A62E22',
} as const;

const VERDICT_TINT = {
  ok: 'rgba(27, 94, 60, 0.06)',
  tight: 'rgba(163, 91, 14, 0.07)',
  no: 'rgba(166, 46, 34, 0.06)',
} as const;

const HALO_STYLE: CSSProperties = {
  paintOrder: 'stroke',
  stroke: '#FFFFFF',
  strokeWidth: 4.5,
  strokeLinejoin: 'round',
};

function computeRect(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number,
  canvasW: number,
  canvasH: number,
  padLeft: number,
  padRight: number,
  padTop: number,
  padBottom: number,
) {
  const maxW = Math.max(outerW, innerW, 1);
  const maxH = Math.max(outerH, innerH, 1);
  const availW = canvasW - padLeft - padRight;
  const availH = canvasH - padTop - padBottom;
  const scale = Math.min(availW / maxW, availH / maxH);

  const spaceW = outerW * scale;
  const spaceH = outerH * scale;
  const boxW = innerW * scale;
  const boxH = innerH * scale;

  const centerX = padLeft + availW / 2;
  const baseY = padTop + availH;

  return {
    scale,
    spaceX: centerX - spaceW / 2,
    spaceY: baseY - spaceH,
    spaceW,
    spaceH,
    boxX: centerX - boxW / 2,
    boxY: baseY - boxH,
    boxW,
    boxH,
    centerX,
    baseY,
  };
}

export function FitBlueprintSvg({
  space,
  orientation,
  clearanceCm,
  productLabel,
}: FitBlueprintSvgProps) {
  const lineColor = VERDICT_LINE[orientation.verdict];
  const tintColor = VERDICT_TINT[orientation.verdict];
  const uid = `bp-${orientation.id}-${orientation.verdict}`;

  const W = 390;
  const H = 252;

  // Front opening cross-section (extra bottom/left breathing room for vertical labels)
  const front = computeRect(
    space.opening.width,
    space.opening.height,
    orientation.mapped.width,
    orientation.mapped.height,
    W,
    H,
    62,
    64,
    40,
    56,
  );

  const frontUsableW = Math.max(0, space.opening.width - clearanceCm) * front.scale;
  const frontUsableH = Math.max(0, space.opening.height - clearanceCm) * front.scale;

  // Keep short opening vertical label centered comfortably above bottom axis
  const frontHeightLabelY = Math.min(front.baseY - 14, front.spaceY + front.spaceH / 2);

  // Top interior plan view
  const plan = computeRect(
    space.interior.width,
    space.interior.depth,
    orientation.mapped.width,
    orientation.mapped.depth,
    W,
    H,
    62,
    64,
    40,
    56,
  );

  const planUsableW = Math.max(0, space.interior.width - clearanceCm) * plan.scale;
  const planUsableH = Math.max(0, space.interior.depth - clearanceCm) * plan.scale;
  const planDepthLabelY = Math.min(plan.baseY - 14, plan.spaceY + plan.spaceH / 2);

  // Position margin callout outside dashed line (right edge + 8px) so it never sits on dashed lines
  const frontMarginX = Math.max(front.spaceX + front.spaceW, front.boxX + front.boxW) + 8;
  const planMarginX = Math.max(plan.spaceX + plan.spaceW, plan.boxX + plan.boxW) + 8;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-2 border border-[#D9D5CA] bg-[#FFFFFF]">
        {/* Left Drawing: Opening Front Elevation */}
        <div className="p-3.5 border-b md:border-b-0 md:border-r border-[#D9D5CA]">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#EAE7DF] text-[11px]">
            <span className="font-semibold text-[#1A1A18]">
              도면 A · 입구 정면 ({space.openingLabel})
            </span>
            <span
              className="font-mono tabular-nums font-medium whitespace-nowrap"
              style={{ color: orientation.fitsOpening ? '#1B5E3C' : '#A62E22' }}
            >
              {orientation.fitsOpening ? '통과 가능' : '개구부 걸림'}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto drafting-grid"
            role="img"
            aria-label={`${space.openingLabel} 정면 단면 도면: 개구부 ${space.opening.width} × ${space.opening.height} cm 대비 제품 ${orientation.mapped.width} × ${orientation.mapped.height} cm`}
          >
            <defs>
              <marker
                id={`${uid}-arrow`}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 7 4 L 0 7 z" fill="#63615A" />
              </marker>
              <marker
                id={`${uid}-arrow-v`}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 7 4 L 0 7 z" fill={lineColor} />
              </marker>
              <pattern
                id={`${uid}-hatch-f`}
                width="7"
                height="7"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="7" stroke={lineColor} strokeWidth="1" strokeOpacity="0.35" />
              </pattern>
            </defs>

            {/* Opening dashed boundary */}
            <rect
              x={front.spaceX}
              y={front.spaceY}
              width={front.spaceW}
              height={front.spaceH}
              fill="none"
              stroke="#63615A"
              strokeWidth="1"
              strokeDasharray="5 3"
            />

            {/* Clearance allowance guide */}
            {clearanceCm > 0 && frontUsableW > 4 && frontUsableH > 4 && (
              <rect
                x={front.centerX - frontUsableW / 2}
                y={front.baseY - frontUsableH}
                width={frontUsableW}
                height={frontUsableH}
                fill="none"
                stroke="#B8B3A6"
                strokeWidth="0.85"
                strokeDasharray="2 3"
              />
            )}

            {/* Product solid box */}
            <rect
              x={front.boxX}
              y={front.boxY}
              width={front.boxW}
              height={front.boxH}
              fill={orientation.fitsOpening ? tintColor : `url(#${uid}-hatch-f)`}
              stroke={lineColor}
              strokeWidth="1.25"
            />

            {/* Product center label with white halo */}
            <text
              x={front.centerX}
              y={front.boxH > 30 ? front.boxY + front.boxH / 2 - 2 : Math.max(18, front.boxY - 9)}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill={lineColor}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              {formatCmCompact(orientation.mapped.width)} × {formatCmCompact(orientation.mapped.height)} cm
            </text>
            {front.boxH > 42 && (
              <text
                x={front.centerX}
                y={front.boxY + front.boxH / 2 + 12}
                textAnchor="middle"
                fontSize="9.5"
                fill="#63615A"
                style={HALO_STYLE}
              >
                {productLabel.length > 15 ? `${productLabel.slice(0, 14)}…` : productLabel}
              </text>
            )}

            {/* Bottom horizontal dimension line with arrowheads */}
            <line
              x1={front.spaceX}
              y1={front.baseY}
              x2={front.spaceX}
              y2={front.baseY + 20}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={front.spaceX + front.spaceW}
              y1={front.baseY}
              x2={front.spaceX + front.spaceW}
              y2={front.baseY + 20}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={front.spaceX + 1}
              y1={front.baseY + 15}
              x2={front.spaceX + front.spaceW - 1}
              y2={front.baseY + 15}
              stroke="#63615A"
              strokeWidth="0.9"
              markerStart={`url(#${uid}-arrow)`}
              markerEnd={`url(#${uid}-arrow)`}
            />
            <text
              x={front.centerX}
              y={front.baseY + 32}
              textAnchor="middle"
              fontSize="10"
              fontWeight="500"
              fill="#1A1A18"
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              개구부 폭 {formatCmCompact(space.opening.width)} cm ({formatCm(orientation.openingMargins.w, true)})
            </text>
            <text
              x={front.centerX}
              y={front.baseY + 46}
              textAnchor="middle"
              fontSize="9"
              fill="#63615A"
              style={HALO_STYLE}
            >
              (여유 간격 {formatCm(clearanceCm)} 차감 후)
            </text>

            {/* Left vertical dimension line with arrowheads */}
            <line
              x1={front.spaceX - 20}
              y1={front.spaceY}
              x2={front.spaceX}
              y2={front.spaceY}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={front.spaceX - 20}
              y1={front.baseY}
              x2={front.spaceX}
              y2={front.baseY}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={front.spaceX - 15}
              y1={front.spaceY + 1}
              x2={front.spaceX - 15}
              y2={front.baseY - 1}
              stroke="#63615A"
              strokeWidth="0.9"
              markerStart={`url(#${uid}-arrow)`}
              markerEnd={`url(#${uid}-arrow)`}
            />
            <text
              x={front.spaceX - 24}
              y={frontHeightLabelY}
              textAnchor="middle"
              fontSize="9.5"
              fill="#1A1A18"
              style={HALO_STYLE}
              className="font-mono tabular-nums"
              transform={`rotate(-90 ${front.spaceX - 24} ${frontHeightLabelY})`}
            >
              {formatCmCompact(space.opening.height)} cm
            </text>

            {/* Right-side height remaining margin callout outside frame */}
            {front.spaceY < front.boxY - 6 && (
              <>
                <line
                  x1={front.boxX + front.boxW}
                  y1={front.boxY}
                  x2={frontMarginX + 3}
                  y2={front.boxY}
                  stroke="#D9D5CA"
                  strokeWidth="0.75"
                />
                <line
                  x1={frontMarginX}
                  y1={front.spaceY + 1}
                  x2={frontMarginX}
                  y2={front.boxY - 1}
                  stroke={lineColor}
                  strokeWidth="0.9"
                  markerStart={`url(#${uid}-arrow-v)`}
                  markerEnd={`url(#${uid}-arrow-v)`}
                />
                <text
                  x={frontMarginX + 6}
                  y={(front.spaceY + front.boxY) / 2 + 3.5}
                  fontSize="9.5"
                  fontWeight="600"
                  fill={lineColor}
                  style={HALO_STYLE}
                  className="font-mono tabular-nums"
                >
                  {formatCm(orientation.openingMargins.h, true)}
                </text>
              </>
            )}

            <text
              x={W - 8}
              y={16}
              textAnchor="end"
              fontSize="9.5"
              fill={orientation.openingMargins.h < 0 ? '#A62E22' : orientation.openingMargins.h < 5 ? '#A35B0E' : '#63615A'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              높이 여유 {formatCm(orientation.openingMargins.h, true)}
            </text>
          </svg>
        </div>

        {/* Right Drawing: Interior Plan View */}
        <div className="p-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#EAE7DF] text-[11px]">
            <span className="font-semibold text-[#1A1A18]">
              도면 B · 내부 평면 (폭 × 바닥 길이)
            </span>
            <span
              className="font-mono tabular-nums font-medium whitespace-nowrap"
              style={{ color: orientation.fitsInterior ? '#1B5E3C' : '#A62E22' }}
            >
              {orientation.fitsInterior ? '적재 가능' : '공간 초과'}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto drafting-grid"
            role="img"
            aria-label={`내부 평면 도면: 공간 ${space.interior.width} × ${space.interior.depth} cm 대비 제품 ${orientation.mapped.width} × ${orientation.mapped.depth} cm`}
          >
            <defs>
              <pattern
                id={`${uid}-hatch-p`}
                width="7"
                height="7"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="7" stroke={lineColor} strokeWidth="1" strokeOpacity="0.35" />
              </pattern>
            </defs>

            {/* Interior dashed boundary */}
            <rect
              x={plan.spaceX}
              y={plan.spaceY}
              width={plan.spaceW}
              height={plan.spaceH}
              fill="none"
              stroke="#63615A"
              strokeWidth="1"
              strokeDasharray="5 3"
            />

            {/* Clearance allowance guide */}
            {clearanceCm > 0 && planUsableW > 4 && planUsableH > 4 && (
              <rect
                x={plan.centerX - planUsableW / 2}
                y={plan.baseY - planUsableH}
                width={planUsableW}
                height={planUsableH}
                fill="none"
                stroke="#B8B3A6"
                strokeWidth="0.85"
                strokeDasharray="2 3"
              />
            )}

            {/* Product solid box */}
            <rect
              x={plan.boxX}
              y={plan.boxY}
              width={plan.boxW}
              height={plan.boxH}
              fill={orientation.fitsInterior ? tintColor : `url(#${uid}-hatch-p)`}
              stroke={lineColor}
              strokeWidth="1.25"
            />

            <text
              x={plan.centerX}
              y={plan.boxH > 30 ? plan.boxY + plan.boxH / 2 - 2 : Math.max(18, plan.boxY - 9)}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill={lineColor}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              {formatCmCompact(orientation.mapped.width)} × {formatCmCompact(orientation.mapped.depth)} cm
            </text>
            {plan.boxH > 42 && (
              <text
                x={plan.centerX}
                y={plan.boxY + plan.boxH / 2 + 12}
                textAnchor="middle"
                fontSize="9.5"
                fill="#63615A"
                style={HALO_STYLE}
              >
                {orientation.isUpright ? '세움 배치' : '눕힘 배치'}
              </text>
            )}

            {/* Bottom horizontal dimension line with arrowheads */}
            <line
              x1={plan.spaceX}
              y1={plan.baseY}
              x2={plan.spaceX}
              y2={plan.baseY + 20}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={plan.spaceX + plan.spaceW}
              y1={plan.baseY}
              x2={plan.spaceX + plan.spaceW}
              y2={plan.baseY + 20}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={plan.spaceX + 1}
              y1={plan.baseY + 15}
              x2={plan.spaceX + plan.spaceW - 1}
              y2={plan.baseY + 15}
              stroke="#63615A"
              strokeWidth="0.9"
              markerStart={`url(#${uid}-arrow)`}
              markerEnd={`url(#${uid}-arrow)`}
            />
            <text
              x={plan.centerX}
              y={plan.baseY + 32}
              textAnchor="middle"
              fontSize="10"
              fontWeight="500"
              fill="#1A1A18"
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              적재 폭 {formatCmCompact(space.interior.width)} cm ({formatCm(orientation.interiorMargins.x, true)})
            </text>
            <text
              x={plan.centerX}
              y={plan.baseY + 46}
              textAnchor="middle"
              fontSize="9"
              fill="#63615A"
              style={HALO_STYLE}
            >
              (여유 간격 {formatCm(clearanceCm)} 차감 후)
            </text>

            {/* Left vertical dimension line with arrowheads */}
            <line
              x1={plan.spaceX - 20}
              y1={plan.spaceY}
              x2={plan.spaceX}
              y2={plan.spaceY}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={plan.spaceX - 20}
              y1={plan.baseY}
              x2={plan.spaceX}
              y2={plan.baseY}
              stroke="#B8B3A6"
              strokeWidth="0.75"
            />
            <line
              x1={plan.spaceX - 15}
              y1={plan.spaceY + 1}
              x2={plan.spaceX - 15}
              y2={plan.baseY - 1}
              stroke="#63615A"
              strokeWidth="0.9"
              markerStart={`url(#${uid}-arrow)`}
              markerEnd={`url(#${uid}-arrow)`}
            />
            <text
              x={plan.spaceX - 24}
              y={planDepthLabelY}
              textAnchor="middle"
              fontSize="9.5"
              fill="#1A1A18"
              style={HALO_STYLE}
              className="font-mono tabular-nums"
              transform={`rotate(-90 ${plan.spaceX - 24} ${planDepthLabelY})`}
            >
              {formatCmCompact(space.interior.depth)} cm
            </text>

            {/* Right-side depth remaining margin callout outside dashed line */}
            {plan.spaceY < plan.boxY - 6 && (
              <>
                <line
                  x1={plan.boxX + plan.boxW}
                  y1={plan.boxY}
                  x2={planMarginX + 3}
                  y2={plan.boxY}
                  stroke="#D9D5CA"
                  strokeWidth="0.75"
                />
                <line
                  x1={planMarginX}
                  y1={plan.spaceY + 1}
                  x2={planMarginX}
                  y2={plan.boxY - 1}
                  stroke={lineColor}
                  strokeWidth="0.9"
                  markerStart={`url(#${uid}-arrow-v)`}
                  markerEnd={`url(#${uid}-arrow-v)`}
                />
                <text
                  x={planMarginX + 6}
                  y={(plan.spaceY + plan.boxY) / 2 + 3.5}
                  fontSize="9.5"
                  fontWeight="600"
                  fill={lineColor}
                  style={HALO_STYLE}
                  className="font-mono tabular-nums"
                >
                  {formatCm(orientation.interiorMargins.y, true)}
                </text>
              </>
            )}

            <text
              x={W - 8}
              y={16}
              textAnchor="end"
              fontSize="9.5"
              fill={orientation.interiorMargins.y < 0 ? '#A62E22' : orientation.interiorMargins.y < 5 ? '#A35B0E' : '#63615A'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              길이 여유 {formatCm(orientation.interiorMargins.y, true)}
            </text>
          </svg>
        </div>
      </div>

      {/* True 1px Inline SVG Legend */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] text-[#63615A]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <svg width="20" height="6" viewBox="0 0 20 6" aria-hidden="true">
              <line x1="0" y1="3" x2="20" y2="3" stroke="#63615A" strokeWidth="1" strokeDasharray="4 2.5" />
            </svg>
            공간 · 개구부 기준선
          </span>
          {clearanceCm > 0 && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <svg width="20" height="6" viewBox="0 0 20 6" aria-hidden="true">
                <line x1="0" y1="3" x2="20" y2="3" stroke="#B8B3A6" strokeWidth="1" strokeDasharray="2 2.5" />
              </svg>
              여유 간격 {formatCm(clearanceCm)} 선
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
              <rect x="0.75" y="0.75" width="14.5" height="8.5" fill={tintColor} stroke={lineColor} strokeWidth="1.2" />
            </svg>
            물건 외경 ({orientation.label})
          </span>
        </div>
        <span className="font-mono tabular-nums whitespace-nowrap">
          내부 유효 높이 {formatCmCompact(space.interior.height)} cm (여유 {formatCm(orientation.interiorMargins.z, true)})
        </span>
      </div>
    </div>
  );
}
