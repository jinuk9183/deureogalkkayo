import type { CSSProperties } from 'react';
import { STATUS_LABELS } from '../data/dimensions.ts';
import { formatCm, formatCmCompact } from '../lib/fitEngine.ts';
import type { OrientationCheck, SpacePreset } from '../types/fit.ts';

interface FitBlueprintSvgProps {
  space: SpacePreset;
  orientation: OrientationCheck;
  clearanceCm: number;
  productLabel: string;
}

type CarBodyType = 'kei' | 'sedan' | 'suv_mpv';

const VERDICT_LINE = {
  ok: '#1B5E3C',
  tight: '#A35B0E',
  no: '#A62E22',
} as const;

const VERDICT_TINT = {
  ok: 'rgba(27, 94, 60, 0.07)',
  tight: 'rgba(163, 91, 14, 0.08)',
  no: 'rgba(166, 46, 34, 0.07)',
} as const;

const HALO_STYLE: CSSProperties = {
  paintOrder: 'stroke',
  stroke: '#FFFFFF',
  strokeWidth: 4.5,
  strokeLinejoin: 'round',
};

const HALO_PAPER: CSSProperties = {
  paintOrder: 'stroke',
  stroke: '#FAF9F5',
  strokeWidth: 4,
  strokeLinejoin: 'round',
};

function classifyCarBody(space: SpacePreset): CarBodyType {
  const seg = space.segment || '';
  const grp = space.group || '';
  const id = space.id || '';
  if (
    seg.includes('경') ||
    grp.includes('경형') ||
    grp.includes('박스카') ||
    id.includes('casper') ||
    id.includes('ray') ||
    id.includes('morning')
  ) {
    return 'kei';
  }
  if (seg === '세단' || grp.includes('세단')) {
    return 'sedan';
  }
  return 'suv_mpv';
}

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

/** Architectural CAD 45° tick mark at dimension endpoints */
function DimTick({ x, y, color = '#63615A' }: { x: number; y: number; color?: string }) {
  return (
    <line
      x1={x - 3.2}
      y1={y + 3.2}
      x2={x + 3.2}
      y2={y - 3.2}
      stroke={color}
      strokeWidth="1.05"
    />
  );
}

/** Subtle vehicle REAR VIEW silhouette outer envelope for Drawing A */
function VehicleRearSilhouette({
  bodyType,
  spaceX,
  spaceY,
  spaceW,
  spaceH,
  centerX,
  baseY,
}: {
  bodyType: CarBodyType;
  spaceX: number;
  spaceY: number;
  spaceW: number;
  spaceH: number;
  centerX: number;
  baseY: number;
}) {
  const isSedan = bodyType === 'sedan';
  const isKei = bodyType === 'kei';

  // Side shoulder flare and roof proportions tuned per segment
  const shoulderPad = isSedan ? 28 : isKei ? 20 : 25;
  const roofInset = isSedan ? 40 : isKei ? 12 : 18;
  const roofTopOffset = isSedan ? Math.max(44, spaceH * 0.62) : isKei ? Math.max(38, spaceH * 0.42) : Math.max(40, spaceH * 0.48);
  const bumperDrop = 20;
  const tireW = isKei ? 18 : 22;
  const tireH = 14;
  const rearL = spaceX - shoulderPad;
  const rearR = spaceX + spaceW + shoulderPad;
  const sillY = baseY + 5;
  const bumperBottomY = baseY + bumperDrop;
  const roofY = Math.max(28, spaceY - roofTopOffset);
  const shoulderY = spaceY + (isSedan ? 4 : 8);
  const windowTopY = roofY + 8;
  const windowBottomY = Math.max(windowTopY + 14, spaceY - (isSedan ? 6 : 8));
  const lampW = isSedan ? 24 : isKei ? 11 : 18;
  const lampH = isSedan ? 12 : isKei ? 24 : 18;
  const lampY = spaceY + (isSedan ? 6 : 10);

  // Outer vehicle body outline
  const bodyPath = isSedan
    ? `M ${rearL + 6},${bumperBottomY}
       L ${rearL},${baseY - 4}
       Q ${rearL - 2},${shoulderY + 10} ${rearL + 6},${shoulderY}
       Q ${rearL + 16},${spaceY - 12} ${spaceX + roofInset - 14},${roofY + 4}
       Q ${centerX},${roofY - 3} ${spaceX + spaceW - roofInset + 14},${roofY + 4}
       Q ${rearR - 16},${spaceY - 12} ${rearR - 6},${shoulderY}
       Q ${rearR + 2},${shoulderY + 10} ${rearR},${baseY - 4}
       L ${rearR - 6},${bumperBottomY}
       Z`
    : `M ${rearL + 6},${bumperBottomY}
       L ${rearL},${baseY - 6}
       Q ${rearL - 1},${shoulderY + 12} ${rearL + 4},${shoulderY - 6}
       L ${spaceX + roofInset - 12},${roofY + 6}
       Q ${centerX},${roofY - 4} ${spaceX + spaceW - roofInset + 12},${roofY + 6}
       L ${rearR - 4},${shoulderY - 6}
       Q ${rearR + 1},${shoulderY + 12} ${rearR},${baseY - 6}
       L ${rearR - 6},${bumperBottomY}
       Z`;

  return (
    <g fill="none" stroke="#C9C4B8" strokeWidth="1.2">
      {/* Rear tires resting on ground baseline */}
      <rect
        x={rearL + 8}
        y={bumperBottomY - 3}
        width={tireW}
        height={tireH}
        rx="2"
        fill="#F4F2EC"
        stroke="#B8B3A6"
        strokeWidth="1"
      />
      <rect
        x={rearR - 8 - tireW}
        y={bumperBottomY - 3}
        width={tireW}
        height={tireH}
        rx="2"
        fill="#F4F2EC"
        stroke="#B8B3A6"
        strokeWidth="1"
      />
      {/* Ground line under tires */}
      <line
        x1={rearL - 10}
        y1={bumperBottomY + tireH - 3}
        x2={rearR + 10}
        y2={bumperBottomY + tireH - 3}
        stroke="#D9D5CA"
        strokeWidth="0.9"
      />

      {/* Main rear body silhouette */}
      <path d={bodyPath} fill="#FAF9F5" stroke="#C9C4B8" strokeWidth="1.25" />

      {/* Rear glass outline */}
      <path
        d={`M ${spaceX + roofInset - 4},${windowTopY}
            L ${spaceX + spaceW - roofInset + 4},${windowTopY}
            L ${spaceX + spaceW + (isSedan ? 4 : 10)},${windowBottomY}
            L ${spaceX - (isSedan ? 4 : 10)},${windowBottomY}
            Z`}
        fill="#FFFFFF"
        stroke="#C9C4B8"
        strokeWidth="0.95"
      />

      {/* Geometric rear tail-lamp outlines */}
      <rect
        x={rearL + 6}
        y={lampY}
        width={lampW}
        height={lampH}
        rx="1.5"
        fill="#FFFFFF"
        stroke="#B8B3A6"
        strokeWidth="1"
      />
      <line
        x1={rearL + 6}
        y1={lampY + lampH / 2}
        x2={rearL + 6 + lampW}
        y2={lampY + lampH / 2}
        stroke="#D9D5CA"
        strokeWidth="0.75"
      />
      <rect
        x={rearR - 6 - lampW}
        y={lampY}
        width={lampW}
        height={lampH}
        rx="1.5"
        fill="#FFFFFF"
        stroke="#B8B3A6"
        strokeWidth="1"
      />
      <line
        x1={rearR - 6 - lampW}
        y1={lampY + lampH / 2}
        x2={rearR - 6}
        y2={lampY + lampH / 2}
        stroke="#D9D5CA"
        strokeWidth="0.75"
      />

      {/* Tailgate/deck shoulder crease line */}
      <line
        x1={rearL + 6}
        y1={spaceY + 1}
        x2={spaceX - 2}
        y2={spaceY + 1}
        stroke="#D9D5CA"
        strokeWidth="0.85"
      />
      <line
        x1={spaceX + spaceW + 2}
        y1={spaceY + 1}
        x2={rearR - 6}
        y2={spaceY + 1}
        stroke="#D9D5CA"
        strokeWidth="0.85"
      />

      {/* Rear bumper lip (loading sill) */}
      <line
        x1={rearL + 3}
        y1={sillY}
        x2={rearR - 3}
        y2={sillY}
        stroke="#B8B3A6"
        strokeWidth="1.15"
      />
      <rect
        x={centerX - 22}
        y={sillY + 4}
        width={44}
        height={8}
        rx="1"
        fill="none"
        stroke="#D9D5CA"
        strokeWidth="0.8"
      />

      {/* Vertical centerline (CAD 6-3-1-3 dash pattern) */}
      <line
        x1={centerX}
        y1={roofY - 10}
        x2={centerX}
        y2={bumperBottomY + tireH}
        stroke="#C9C4B8"
        strokeWidth="0.85"
        strokeDasharray="6 3 1 3"
      />
    </g>
  );
}

/** Architectural door frame elevation for Home mode Drawing A */
function DoorwayElevationSilhouette({
  spaceX,
  spaceY,
  spaceW,
  spaceH,
  centerX,
  baseY,
  hatchId,
}: {
  spaceX: number;
  spaceY: number;
  spaceW: number;
  spaceH: number;
  centerX: number;
  baseY: number;
  hatchId: string;
}) {
  const casing = 10;
  const handleY = Math.min(baseY - 22, spaceY + spaceH * 0.54);
  const hingeYs = [spaceY + spaceH * 0.16, spaceY + spaceH * 0.5, spaceY + spaceH * 0.84];

  return (
    <g fill="none">
      {/* Hatched floor slab beneath threshold */}
      <rect
        x={spaceX - 42}
        y={baseY + 2}
        width={spaceW + 84}
        height={11}
        fill={`url(#${hatchId})`}
        stroke="#C9C4B8"
        strokeWidth="0.85"
      />
      {/* Floor datum line */}
      <line
        x1={spaceX - 46}
        y1={baseY + 2}
        x2={spaceX + spaceW + 46}
        y2={baseY + 2}
        stroke="#9C978B"
        strokeWidth="1.2"
      />
      {/* Threshold sill */}
      <rect
        x={spaceX - casing}
        y={baseY - 1}
        width={spaceW + casing * 2}
        height={3}
        fill="#EAE7DF"
        stroke="#B8B3A6"
        strokeWidth="0.8"
      />
      {/* Outer door casing/trim */}
      <rect
        x={spaceX - casing}
        y={spaceY - casing}
        width={spaceW + casing * 2}
        height={spaceH + casing}
        fill="#FAF9F5"
        stroke="#B8B3A6"
        strokeWidth="1.2"
      />
      {/* Inner door jamb */}
      <rect
        x={spaceX - 2}
        y={spaceY - 2}
        width={spaceW + 4}
        height={spaceH + 2}
        fill="#FFFFFF"
        stroke="#C9C4B8"
        strokeWidth="0.9"
      />
      {/* Door hinges on left jamb */}
      {hingeYs.map((hy, i) => (
        <rect
          key={i}
          x={spaceX - 3.5}
          y={hy - 4}
          width={3}
          height={8}
          fill="#FFFFFF"
          stroke="#9C978B"
          strokeWidth="0.9"
        />
      ))}
      {/* Door lever handle on right side */}
      <circle cx={spaceX + spaceW - 9} cy={handleY} r="2.8" fill="#FFFFFF" stroke="#9C978B" strokeWidth="1" />
      <line x1={spaceX + spaceW - 9} y1={handleY} x2={spaceX + spaceW - 21} y2={handleY} stroke="#9C978B" strokeWidth="1.35" />
      {/* Centerline */}
      <line
        x1={centerX}
        y1={spaceY - casing - 8}
        x2={centerX}
        y2={baseY + 18}
        stroke="#C9C4B8"
        strokeWidth="0.8"
        strokeDasharray="6 3 1 3"
      />
    </g>
  );
}

/** Realistic trunk TOP VIEW floorplan silhouette for Drawing B */
function VehicleTopViewSilhouette({
  spaceX,
  spaceY,
  spaceW,
  spaceH,
  centerX,
  baseY,
  wheelHatchId,
}: {
  spaceX: number;
  spaceY: number;
  spaceW: number;
  spaceH: number;
  centerX: number;
  baseY: number;
  wheelHatchId: string;
}) {
  const seatTopY = spaceY - 24;
  const splitX = spaceX + spaceW * 0.6; // 6:4 split seatback
  const wheelW = Math.min(18, spaceW * 0.12);
  const wheelH = Math.min(54, spaceH * 0.44);
  const wheelY = spaceY + spaceH * 0.24;
  const sideOuter = 20;

  // 3 headrests positioned across 6:4 seatback
  const headrests = [
    spaceX + spaceW * 0.16,
    spaceX + spaceW * 0.44,
    spaceX + spaceW * 0.80,
  ];

  return (
    <g fill="none">
      {/* Outer quarter-panel body walls */}
      <path
        d={`M ${spaceX - sideOuter},${seatTopY + 4}
            L ${spaceX - sideOuter},${baseY + 10}
            Q ${spaceX - sideOuter},${baseY + 20} ${spaceX},${baseY + 20}
            L ${spaceX + spaceW},${baseY + 20}
            Q ${spaceX + spaceW + sideOuter},${baseY + 20} ${spaceX + spaceW + sideOuter},${baseY + 10}
            L ${spaceX + spaceW + sideOuter},${seatTopY + 4}`}
        fill="#FAF9F5"
        stroke="#C9C4B8"
        strokeWidth="1.2"
      />

      {/* 2nd-row seat backrest (6:4 split contour + headrests) */}
      <rect
        x={spaceX - 4}
        y={seatTopY}
        width={spaceW + 8}
        height={22}
        rx="3"
        fill="#F4F2EC"
        stroke="#B8B3A6"
        strokeWidth="1.1"
      />
      {/* 6:4 split seam */}
      <line x1={splitX} y1={seatTopY} x2={splitX} y2={seatTopY + 22} stroke="#9C978B" strokeWidth="1" />
      <text
        x={splitX - 3}
        y={seatTopY + 19}
        textAnchor="end"
        fontSize="7"
        fill="#9C978B"
        className="font-mono"
      >
        60
      </text>
      <text
        x={splitX + 3}
        y={seatTopY + 19}
        textAnchor="start"
        fontSize="7"
        fill="#9C978B"
        className="font-mono"
      >
        40
      </text>
      {/* Headrests */}
      {headrests.map((hx, i) => (
        <rect
          key={i}
          x={hx - 11}
          y={seatTopY + 2}
          width={22}
          height={9}
          rx="2"
          fill="#FFFFFF"
          stroke="#B8B3A6"
          strokeWidth="0.9"
        />
      ))}

      {/* Clean non-overlapping label ABOVE seat contour with halo */}
      <text
        x={centerX}
        y={seatTopY - 6}
        textAnchor="middle"
        fontSize="9"
        fontWeight="500"
        fill="#63615A"
        style={HALO_STYLE}
      >
        2열 시트 등받이 방향 (6:4 분할)
      </text>

      {/* Rear wheel-well protrusions (subtle diagonal hatch) */}
      <path
        d={`M ${spaceX - sideOuter + 2},${wheelY}
            L ${spaceX + wheelW},${wheelY + 8}
            L ${spaceX + wheelW},${wheelY + wheelH - 8}
            L ${spaceX - sideOuter + 2},${wheelY + wheelH}
            Z`}
        fill={`url(#${wheelHatchId})`}
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />
      <path
        d={`M ${spaceX + spaceW + sideOuter - 2},${wheelY}
            L ${spaceX + spaceW - wheelW},${wheelY + 8}
            L ${spaceX + spaceW - wheelW},${wheelY + wheelH - 8}
            L ${spaceX + spaceW + sideOuter - 2},${wheelY + wheelH}
            Z`}
        fill={`url(#${wheelHatchId})`}
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />
      <text
        x={spaceX - sideOuter + 9}
        y={wheelY + wheelH / 2}
        textAnchor="middle"
        fontSize="7"
        fill="#8A8579"
        style={HALO_PAPER}
        transform={`rotate(-90 ${spaceX - sideOuter + 9} ${wheelY + wheelH / 2})`}
      >
        휠하우스
      </text>
      <text
        x={spaceX + spaceW + sideOuter - 9}
        y={wheelY + wheelH / 2}
        textAnchor="middle"
        fontSize="7"
        fill="#8A8579"
        style={HALO_PAPER}
        transform={`rotate(90 ${spaceX + spaceW + sideOuter - 9} ${wheelY + wheelH / 2})`}
      >
        휠하우스
      </text>

      {/* Tailgate / rear bumper lip at bottom */}
      <path
        d={`M ${spaceX - 10},${baseY + 2}
            L ${spaceX + spaceW + 10},${baseY + 2}
            L ${spaceX + spaceW + 6},${baseY + 12}
            Q ${centerX},${baseY + 17} ${spaceX - 6},${baseY + 12}
            Z`}
        fill="#EAE7DF"
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />

      {/* Vertical centerline */}
      <line
        x1={centerX}
        y1={seatTopY - 1}
        x2={centerX}
        y2={baseY + 22}
        stroke="#C9C4B8"
        strokeWidth="0.8"
        strokeDasharray="6 3 1 3"
      />
    </g>
  );
}

/** Architectural floorplan with wall hatch and 90° dashed door swing arc for Home mode Drawing B */
function HomePlanViewSilhouette({
  spaceX,
  spaceY,
  spaceW,
  centerX,
  baseY,
  wallHatchId,
}: {
  spaceX: number;
  spaceY: number;
  spaceW: number;
  centerX: number;
  baseY: number;
  wallHatchId: string;
}) {
  const wallThickness = 11;
  const swingRadius = Math.min(spaceW * 0.56, 72);

  return (
    <g fill="none">
      {/* Top interior directional label */}
      <text
        x={centerX}
        y={spaceY - 8}
        textAnchor="middle"
        fontSize="9"
        fontWeight="500"
        fill="#63615A"
        style={HALO_STYLE}
      >
        실내 안쪽 방향
      </text>

      {/* Left & right hatched masonry walls flanking the doorway */}
      <rect
        x={spaceX - 38}
        y={baseY + 1}
        width={38}
        height={wallThickness}
        fill={`url(#${wallHatchId})`}
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />
      <rect
        x={spaceX + spaceW}
        y={baseY + 1}
        width={38}
        height={wallThickness}
        fill={`url(#${wallHatchId})`}
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />

      {/* 90° dashed door swing arc hinged on bottom-left jamb */}
      <line
        x1={spaceX}
        y1={baseY}
        x2={spaceX}
        y2={baseY - swingRadius}
        stroke="#9C978B"
        strokeWidth="1.4"
      />
      <path
        d={`M ${spaceX + swingRadius},${baseY} A ${swingRadius} ${swingRadius} 0 0 0 ${spaceX},${baseY - swingRadius}`}
        fill="none"
        stroke="#B8B3A6"
        strokeWidth="0.95"
        strokeDasharray="4 3"
      />
      <text
        x={spaceX + swingRadius * 0.58}
        y={baseY - swingRadius * 0.52}
        fontSize="7.5"
        fill="#8A8579"
        style={HALO_STYLE}
      >
        90° 개방
      </text>
    </g>
  );
}

export function FitBlueprintSvg({
  space,
  orientation,
  clearanceCm,
  productLabel,
}: FitBlueprintSvgProps) {
  const lineColor = VERDICT_LINE[orientation.verdict];
  const tintColor = VERDICT_TINT[orientation.verdict];
  const uid = `bp-${orientation.id}-${orientation.verdict}-${space.mode}`;
  const bodyType = classifyCarBody(space);

  const W = 408;
  const H = 304;

  // Generous CAD margins so roof silhouette, tires, 6:4 seats, bumper & dimension ticks never collide
  const front = computeRect(
    space.opening.width,
    space.opening.height,
    orientation.mapped.width,
    orientation.mapped.height,
    W,
    H,
    78,
    80,
    space.mode === 'car' ? 76 : 44,
    82,
  );

  const frontFailW = orientation.openingMargins.w < 0;
  const frontFailH = orientation.openingMargins.h < 0;
  const frontUsableW = Math.max(0, space.opening.width - clearanceCm) * front.scale;
  const frontUsableH = Math.max(0, space.opening.height - clearanceCm) * front.scale;
  const frontHeightLabelY = Math.min(front.baseY - 12, front.spaceY + front.spaceH / 2);

  const plan = computeRect(
    space.interior.width,
    space.interior.depth,
    orientation.mapped.width,
    orientation.mapped.depth,
    W,
    H,
    78,
    80,
    space.mode === 'car' ? 68 : 48,
    84,
  );

  const planFailW = orientation.interiorMargins.x < 0;
  const planFailD = orientation.interiorMargins.y < 0;
  const planUsableW = Math.max(0, space.interior.width - clearanceCm) * plan.scale;
  const planUsableH = Math.max(0, space.interior.depth - clearanceCm) * plan.scale;
  const planDepthLabelY = Math.min(plan.baseY - 12, plan.spaceY + plan.spaceH / 2);

  const frontMarginX = Math.max(front.spaceX + front.spaceW, front.boxX + front.boxW) + 12;
  const planMarginX = Math.max(plan.spaceX + plan.spaceW, plan.boxX + plan.boxW) + 12;

  const frontDimY = front.baseY + (space.mode === 'car' ? 39 : 26);
  const planDimY = plan.baseY + (space.mode === 'car' ? 32 : 26);

  const frontLabelText = `${formatCmCompact(orientation.mapped.width)} × ${formatCmCompact(orientation.mapped.height)} cm`;
  const frontNeedsLeader = front.boxW < frontLabelText.length * 6.4 + 10 || front.boxH < 24;

  const planLabelText = `${formatCmCompact(orientation.mapped.width)} × ${formatCmCompact(orientation.mapped.depth)} cm`;
  const planNeedsLeader = plan.boxW < planLabelText.length * 6.4 + 10 || plan.boxH < 24;

  const frontCadTag =
    space.mode === 'car' ? 'REAR VIEW · 트렁크 입구 정면' : 'ELEVATION · 출입구 입면도';
  const planCadTag =
    space.mode === 'car' ? 'TOP VIEW · 내부 평면' : 'PLAN VIEW · 내부 평면';

  return (
    <div className="border border-[#D9D5CA] bg-[#FFFFFF]">
      <div className="grid grid-cols-1 md:grid-cols-2">
        {/* Left Drawing: Opening Front Elevation / Rear View */}
        <div className="p-3.5 border-b md:border-b-0 md:border-r border-[#D9D5CA]">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#EAE7DF] text-[11px]">
            <span className="font-semibold text-[#1A1A18]">
              도면 A · 입구 정면 ({space.openingLabel})
            </span>
            <span
              className="font-mono tabular-nums font-semibold whitespace-nowrap"
              style={{ color: orientation.fitsOpening ? '#1B5E3C' : '#A62E22' }}
            >
              {orientation.fitsOpening ? '통과 가능' : '개구부 걸림'}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto drafting-grid"
            role="img"
            aria-label={`${space.openingLabel} 정면 도면: 개구부 ${space.opening.width} × ${space.opening.height} cm 대비 제품 ${orientation.mapped.width} × ${orientation.mapped.height} cm`}
          >
            <defs>
              <marker
                id={`${uid}-dot-f`}
                viewBox="0 0 6 6"
                refX="3"
                refY="3"
                markerWidth="4.5"
                markerHeight="4.5"
              >
                <circle cx="3" cy="3" r="2" fill={lineColor} />
              </marker>
              <pattern
                id={`${uid}-hatch-fail-f`}
                width="7"
                height="7"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="7" stroke="#A62E22" strokeWidth="1.15" strokeOpacity="0.45" />
              </pattern>
              <pattern
                id={`${uid}-floor-hatch`}
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="6" stroke="#B8B3A6" strokeWidth="0.95" />
              </pattern>
            </defs>

            {/* Inner CAD corner notation */}
            <text
              x={8}
              y={14}
              fontSize="8.5"
              fontWeight="600"
              fill="#63615A"
              style={HALO_STYLE}
              className="font-mono"
            >
              {frontCadTag}
            </text>
            <text
              x={W - 8}
              y={14}
              textAnchor="end"
              fontSize="9"
              fontWeight="600"
              fill={frontFailH ? '#A62E22' : orientation.openingMargins.h < 5 ? '#A35B0E' : '#63615A'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              높이 여유 {formatCm(orientation.openingMargins.h, true)}
            </text>

            {/* Realistic outer vehicle rear silhouette OR architectural doorway elevation */}
            {space.mode === 'car' ? (
              <VehicleRearSilhouette
                bodyType={bodyType}
                spaceX={front.spaceX}
                spaceY={front.spaceY}
                spaceW={front.spaceW}
                spaceH={front.spaceH}
                centerX={front.centerX}
                baseY={front.baseY}
              />
            ) : (
              <DoorwayElevationSilhouette
                spaceX={front.spaceX}
                spaceY={front.spaceY}
                spaceW={front.spaceW}
                spaceH={front.spaceH}
                centerX={front.centerX}
                baseY={front.baseY}
                hatchId={`${uid}-floor-hatch`}
              />
            )}

            {/* Opening dashed boundary */}
            <rect
              x={front.spaceX}
              y={front.spaceY}
              width={front.spaceW}
              height={front.spaceH}
              fill="none"
              stroke={orientation.fitsOpening ? '#1A1A18' : '#A62E22'}
              strokeWidth="1.15"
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

            {/* Product box (red hatched & dashed if failing opening) */}
            <rect
              x={front.boxX}
              y={front.boxY}
              width={front.boxW}
              height={front.boxH}
              fill={orientation.fitsOpening ? tintColor : `url(#${uid}-hatch-fail-f)`}
              stroke={lineColor}
              strokeWidth="1.35"
              strokeDasharray={orientation.fitsOpening ? undefined : '4 2.5'}
            />

            {/* Product dimension label: inside if roomy, leader line outside if narrow */}
            {frontNeedsLeader ? (() => {
              const elbowX = Math.min(W - 102, front.centerX + 18);
              const tipX = elbowX + 10;
              const targetY = Math.max(26, front.boxY - 12);
              return (
                <g>
                  <polyline
                    points={`${front.centerX.toFixed(1)},${Math.max(front.boxY + 5, front.boxY + front.boxH * 0.35).toFixed(1)} ${elbowX.toFixed(1)},${targetY.toFixed(1)} ${tipX.toFixed(1)},${targetY.toFixed(1)}`}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth="0.9"
                    markerStart={`url(#${uid}-dot-f)`}
                  />
                  <text
                    x={tipX + 4}
                    y={targetY + 3}
                    fontSize="9.5"
                    fontWeight="600"
                    fill={lineColor}
                    style={HALO_STYLE}
                    className="font-mono tabular-nums"
                  >
                    {frontLabelText}
                  </text>
                </g>
              );
            })() : (
              <>
                <text
                  x={front.centerX}
                  y={front.boxY + front.boxH / 2 - 2}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill={lineColor}
                  style={HALO_STYLE}
                  className="font-mono tabular-nums"
                >
                  {frontLabelText}
                </text>
                {front.boxH > 38 && (
                  <text
                    x={front.centerX}
                    y={front.boxY + front.boxH / 2 + 12}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#63615A"
                    style={HALO_STYLE}
                  >
                    {productLabel.length > 14 ? `${productLabel.slice(0, 13)}…` : productLabel}
                  </text>
                )}
              </>
            )}

            {/* Bottom horizontal dimension line with CAD ticks & extension lines */}
            <line
              x1={front.spaceX}
              y1={front.baseY + 2}
              x2={front.spaceX}
              y2={frontDimY + 4}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={front.spaceX + front.spaceW}
              y1={front.baseY + 2}
              x2={front.spaceX + front.spaceW}
              y2={frontDimY + 4}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={front.spaceX}
              y1={frontDimY}
              x2={front.spaceX + front.spaceW}
              y2={frontDimY}
              stroke={frontFailW ? '#A62E22' : '#63615A'}
              strokeWidth="0.95"
              strokeDasharray={frontFailW ? '3 2' : undefined}
            />
            <DimTick x={front.spaceX} y={frontDimY} color={frontFailW ? '#A62E22' : '#63615A'} />
            <DimTick x={front.spaceX + front.spaceW} y={frontDimY} color={frontFailW ? '#A62E22' : '#63615A'} />
            <text
              x={front.centerX}
              y={frontDimY + 14}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill={frontFailW ? '#A62E22' : '#1A1A18'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              개구부 폭 {formatCmCompact(space.opening.width)} cm ({formatCm(orientation.openingMargins.w, true)})
            </text>
            <text
              x={front.centerX}
              y={frontDimY + 26}
              textAnchor="middle"
              fontSize="8.5"
              fill="#63615A"
              style={HALO_STYLE}
            >
              여유 간격 {formatCm(clearanceCm)} 차감 기준
            </text>

            {/* Left vertical dimension line with CAD ticks */}
            <line
              x1={front.spaceX - (space.mode === 'car' ? 50 : 28)}
              y1={front.spaceY}
              x2={front.spaceX}
              y2={front.spaceY}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={front.spaceX - (space.mode === 'car' ? 50 : 28)}
              y1={front.baseY}
              x2={front.spaceX}
              y2={front.baseY}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={front.spaceX - (space.mode === 'car' ? 44 : 22)}
              y1={front.spaceY}
              x2={front.spaceX - (space.mode === 'car' ? 44 : 22)}
              y2={front.baseY}
              stroke={frontFailH ? '#A62E22' : '#63615A'}
              strokeWidth="0.95"
              strokeDasharray={frontFailH ? '3 2' : undefined}
            />
            <DimTick
              x={front.spaceX - (space.mode === 'car' ? 44 : 22)}
              y={front.spaceY}
              color={frontFailH ? '#A62E22' : '#63615A'}
            />
            <DimTick
              x={front.spaceX - (space.mode === 'car' ? 44 : 22)}
              y={front.baseY}
              color={frontFailH ? '#A62E22' : '#63615A'}
            />
            <text
              x={front.spaceX - (space.mode === 'car' ? 54 : 32)}
              y={frontHeightLabelY}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill={frontFailH ? '#A62E22' : '#1A1A18'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
              transform={`rotate(-90 ${front.spaceX - (space.mode === 'car' ? 54 : 32)} ${frontHeightLabelY})`}
            >
              {formatCmCompact(space.opening.height)} cm
            </text>

            {/* Right vertical height-margin indicator */}
            {Math.abs(front.spaceY - front.boxY) > 6 && (
              <g>
                <line
                  x1={front.boxX + front.boxW}
                  y1={front.boxY}
                  x2={frontMarginX + 5}
                  y2={front.boxY}
                  stroke={frontFailH ? '#A62E22' : '#C9C4B8'}
                  strokeWidth="0.7"
                />
                <line
                  x1={front.spaceX + front.spaceW}
                  y1={front.spaceY}
                  x2={frontMarginX + 5}
                  y2={front.spaceY}
                  stroke={frontFailH ? '#A62E22' : '#C9C4B8'}
                  strokeWidth="0.7"
                />
                <line
                  x1={frontMarginX}
                  y1={Math.min(front.spaceY, front.boxY)}
                  x2={frontMarginX}
                  y2={Math.max(front.spaceY, front.boxY)}
                  stroke={lineColor}
                  strokeWidth="0.95"
                  strokeDasharray={frontFailH ? '3 2' : undefined}
                />
                <DimTick x={frontMarginX} y={front.spaceY} color={lineColor} />
                <DimTick x={frontMarginX} y={front.boxY} color={lineColor} />
                <text
                  x={frontMarginX + 6}
                  y={(front.spaceY + front.boxY) / 2 + 3.5}
                  fontSize="9"
                  fontWeight="600"
                  fill={lineColor}
                  style={HALO_STYLE}
                  className="font-mono tabular-nums"
                >
                  {formatCm(orientation.openingMargins.h, true)}
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Right Drawing: Interior TOP VIEW Floorplan */}
        <div className="p-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#EAE7DF] text-[11px]">
            <span className="font-semibold text-[#1A1A18]">
              도면 B · 내부 평면 (폭 × 바닥 길이)
            </span>
            <span
              className="font-mono tabular-nums font-semibold whitespace-nowrap"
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
              <marker
                id={`${uid}-dot-p`}
                viewBox="0 0 6 6"
                refX="3"
                refY="3"
                markerWidth="4.5"
                markerHeight="4.5"
              >
                <circle cx="3" cy="3" r="2" fill={lineColor} />
              </marker>
              <pattern
                id={`${uid}-hatch-fail-p`}
                width="7"
                height="7"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="7" stroke="#A62E22" strokeWidth="1.15" strokeOpacity="0.45" />
              </pattern>
              <pattern
                id={`${uid}-wheel-hatch`}
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="6" stroke="#C9C4B8" strokeWidth="0.9" />
              </pattern>
            </defs>

            {/* Inner CAD corner notation */}
            <text
              x={8}
              y={14}
              fontSize="8.5"
              fontWeight="600"
              fill="#63615A"
              style={HALO_STYLE}
              className="font-mono"
            >
              {planCadTag}
            </text>
            <text
              x={W - 8}
              y={14}
              textAnchor="end"
              fontSize="9"
              fontWeight="600"
              fill={planFailD ? '#A62E22' : orientation.interiorMargins.y < 5 ? '#A35B0E' : '#63615A'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              길이 여유 {formatCm(orientation.interiorMargins.y, true)}
            </text>

            {/* Realistic trunk TOP VIEW floorplan OR architectural door plan */}
            {space.mode === 'car' ? (
              <VehicleTopViewSilhouette
                spaceX={plan.spaceX}
                spaceY={plan.spaceY}
                spaceW={plan.spaceW}
                spaceH={plan.spaceH}
                centerX={plan.centerX}
                baseY={plan.baseY}
                wheelHatchId={`${uid}-wheel-hatch`}
              />
            ) : (
              <HomePlanViewSilhouette
                spaceX={plan.spaceX}
                spaceY={plan.spaceY}
                spaceW={plan.spaceW}
                centerX={plan.centerX}
                baseY={plan.baseY}
                wallHatchId={`${uid}-wheel-hatch`}
              />
            )}

            {/* Interior dashed boundary */}
            <rect
              x={plan.spaceX}
              y={plan.spaceY}
              width={plan.spaceW}
              height={plan.spaceH}
              fill="none"
              stroke={orientation.fitsInterior ? '#1A1A18' : '#A62E22'}
              strokeWidth="1.15"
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

            {/* Product box */}
            <rect
              x={plan.boxX}
              y={plan.boxY}
              width={plan.boxW}
              height={plan.boxH}
              fill={orientation.fitsInterior ? tintColor : `url(#${uid}-hatch-fail-p)`}
              stroke={lineColor}
              strokeWidth="1.35"
              strokeDasharray={orientation.fitsInterior ? undefined : '4 2.5'}
            />

            {/* Product label: inside if roomy, leader line outside if narrow */}
            {planNeedsLeader ? (() => {
              const elbowX = Math.min(W - 102, plan.centerX + 18);
              const tipX = elbowX + 10;
              const targetY = Math.max(26, plan.boxY - 12);
              return (
                <g>
                  <polyline
                    points={`${plan.centerX.toFixed(1)},${Math.max(plan.boxY + 5, plan.boxY + plan.boxH * 0.35).toFixed(1)} ${elbowX.toFixed(1)},${targetY.toFixed(1)} ${tipX.toFixed(1)},${targetY.toFixed(1)}`}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth="0.9"
                    markerStart={`url(#${uid}-dot-p)`}
                  />
                  <text
                    x={tipX + 4}
                    y={targetY + 3}
                    fontSize="9.5"
                    fontWeight="600"
                    fill={lineColor}
                    style={HALO_STYLE}
                    className="font-mono tabular-nums"
                  >
                    {planLabelText}
                  </text>
                </g>
              );
            })() : (
              <>
                <text
                  x={plan.centerX}
                  y={plan.boxY + plan.boxH / 2 - 2}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill={lineColor}
                  style={HALO_STYLE}
                  className="font-mono tabular-nums"
                >
                  {planLabelText}
                </text>
                {plan.boxH > 38 && (
                  <text
                    x={plan.centerX}
                    y={plan.boxY + plan.boxH / 2 + 12}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#63615A"
                    style={HALO_STYLE}
                  >
                    {orientation.isUpright ? '세움 배치' : '눕힘 배치'}
                  </text>
                )}
              </>
            )}

            {/* Bottom horizontal dimension line with CAD ticks */}
            <line
              x1={plan.spaceX}
              y1={plan.baseY + 2}
              x2={plan.spaceX}
              y2={planDimY + 4}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={plan.spaceX + plan.spaceW}
              y1={plan.baseY + 2}
              x2={plan.spaceX + plan.spaceW}
              y2={planDimY + 4}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={plan.spaceX}
              y1={planDimY}
              x2={plan.spaceX + plan.spaceW}
              y2={planDimY}
              stroke={planFailW ? '#A62E22' : '#63615A'}
              strokeWidth="0.95"
              strokeDasharray={planFailW ? '3 2' : undefined}
            />
            <DimTick x={plan.spaceX} y={planDimY} color={planFailW ? '#A62E22' : '#63615A'} />
            <DimTick x={plan.spaceX + plan.spaceW} y={planDimY} color={planFailW ? '#A62E22' : '#63615A'} />

            <text
              x={plan.centerX}
              y={planDimY + 14}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill={planFailW ? '#A62E22' : '#1A1A18'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
            >
              적재 폭 {formatCmCompact(space.interior.width)} cm ({formatCm(orientation.interiorMargins.x, true)})
            </text>
            {/* Clean entry marker placed BELOW the solid bumper & dimension text */}
            <text
              x={plan.centerX}
              y={planDimY + 29}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fill="#63615A"
              style={HALO_STYLE}
            >
              {space.mode === 'car' ? '▼ 입구 (범퍼 쪽)' : '▼ 출입 방향'}
            </text>

            {/* Left vertical dimension line with CAD ticks */}
            <line
              x1={plan.spaceX - (space.mode === 'car' ? 38 : 28)}
              y1={plan.spaceY}
              x2={plan.spaceX}
              y2={plan.spaceY}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={plan.spaceX - (space.mode === 'car' ? 38 : 28)}
              y1={plan.baseY}
              x2={plan.spaceX}
              y2={plan.baseY}
              stroke="#B8B3A6"
              strokeWidth="0.7"
            />
            <line
              x1={plan.spaceX - (space.mode === 'car' ? 32 : 22)}
              y1={plan.spaceY}
              x2={plan.spaceX - (space.mode === 'car' ? 32 : 22)}
              y2={plan.baseY}
              stroke={planFailD ? '#A62E22' : '#63615A'}
              strokeWidth="0.95"
              strokeDasharray={planFailD ? '3 2' : undefined}
            />
            <DimTick
              x={plan.spaceX - (space.mode === 'car' ? 32 : 22)}
              y={plan.spaceY}
              color={planFailD ? '#A62E22' : '#63615A'}
            />
            <DimTick
              x={plan.spaceX - (space.mode === 'car' ? 32 : 22)}
              y={plan.baseY}
              color={planFailD ? '#A62E22' : '#63615A'}
            />
            <text
              x={plan.spaceX - (space.mode === 'car' ? 42 : 32)}
              y={planDepthLabelY}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill={planFailD ? '#A62E22' : '#1A1A18'}
              style={HALO_STYLE}
              className="font-mono tabular-nums"
              transform={`rotate(-90 ${plan.spaceX - (space.mode === 'car' ? 42 : 32)} ${planDepthLabelY})`}
            >
              {formatCmCompact(space.interior.depth)} cm
            </text>

            {/* Right vertical depth-margin indicator */}
            {Math.abs(plan.spaceY - plan.boxY) > 6 && (
              <g>
                <line
                  x1={plan.boxX + plan.boxW}
                  y1={plan.boxY}
                  x2={planMarginX + 5}
                  y2={plan.boxY}
                  stroke={planFailD ? '#A62E22' : '#C9C4B8'}
                  strokeWidth="0.7"
                />
                <line
                  x1={plan.spaceX + plan.spaceW}
                  y1={plan.spaceY}
                  x2={planMarginX + 5}
                  y2={plan.spaceY}
                  stroke={planFailD ? '#A62E22' : '#C9C4B8'}
                  strokeWidth="0.7"
                />
                <line
                  x1={planMarginX}
                  y1={Math.min(plan.spaceY, plan.boxY)}
                  x2={planMarginX}
                  y2={Math.max(plan.spaceY, plan.boxY)}
                  stroke={lineColor}
                  strokeWidth="0.95"
                  strokeDasharray={planFailD ? '3 2' : undefined}
                />
                <DimTick x={planMarginX} y={plan.spaceY} color={lineColor} />
                <DimTick x={planMarginX} y={plan.boxY} color={lineColor} />
                <text
                  x={planMarginX + 6}
                  y={(plan.spaceY + plan.boxY) / 2 + 3.5}
                  fontSize="9"
                  fontWeight="600"
                  fill={lineColor}
                  style={HALO_STYLE}
                  className="font-mono tabular-nums"
                >
                  {formatCm(orientation.interiorMargins.y, true)}
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* CAD Title Block Strip */}
      <div className="px-3.5 py-2 border-t border-[#D9D5CA] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] text-[#63615A]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
          <span className="font-semibold text-[#1A1A18] truncate">{space.name}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{STATUS_LABELS[space.status]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums whitespace-nowrap">UNIT: cm</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[10.5px]">
          <span className="whitespace-nowrap">
            배치: <strong className="font-sans font-medium text-[#1A1A18]">{orientation.label}</strong>
          </span>
          <span className="whitespace-nowrap">
            내부 높이 {formatCmCompact(space.interior.height)} ({formatCm(orientation.interiorMargins.z, true)})
          </span>
        </div>
      </div>

      {/* True 1px Inline SVG Legend */}
      <div className="px-3.5 py-2 border-t border-[#EAE7DF] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#63615A]">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <svg width="20" height="6" viewBox="0 0 20 6" aria-hidden="true">
            <line x1="0" y1="3" x2="20" y2="3" stroke="#1A1A18" strokeWidth="1" strokeDasharray="4 2.5" />
          </svg>
          공간 · 개구부 기준선
        </span>
        {clearanceCm > 0 && (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <svg width="20" height="6" viewBox="0 0 20 6" aria-hidden="true">
              <line x1="0" y1="3" x2="20" y2="3" stroke="#B8B3A6" strokeWidth="1" strokeDasharray="2 2.5" />
            </svg>
            여유 간격 {formatCm(clearanceCm)}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
            <rect
              x="0.75"
              y="0.75"
              width="14.5"
              height="8.5"
              fill={tintColor}
              stroke={lineColor}
              strokeWidth="1.2"
              strokeDasharray={orientation.verdict === 'no' ? '3 2' : undefined}
            />
          </svg>
          물건 외경 ({orientation.verdict === 'no' ? '초과·간섭' : '통과'})
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <svg width="20" height="6" viewBox="0 0 20 6" aria-hidden="true">
            <line x1="0" y1="3" x2="20" y2="3" stroke="#C9C4B8" strokeWidth="0.9" strokeDasharray="6 3 1 3" />
          </svg>
          중심선
        </span>
      </div>
    </div>
  );
}
