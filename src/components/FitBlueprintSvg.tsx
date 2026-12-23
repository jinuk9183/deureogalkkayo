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

/** Catalog / owner's-manual grade vehicle REAR VIEW silhouette for Drawing A */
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
  const isSuvMpv = bodyType === 'suv_mpv';

  // Sculpted proportions per segment
  const shoulderPad = isSedan ? 34 : isKei ? 26 : 32;
  const roofInset = isSedan ? 44 : isKei ? 14 : 22;
  const roofTopOffset = isSedan
    ? Math.max(48, spaceH * 0.62)
    : isKei
      ? Math.max(44, spaceH * 0.44)
      : Math.max(48, spaceH * 0.50);
  const bumperDrop = 24;
  const tireW = isKei ? 20 : 26;
  const tireH = 15;
  const rearL = spaceX - shoulderPad;
  const rearR = spaceX + spaceW + shoulderPad;
  const sillY = baseY + 5;
  const bumperBottomY = baseY + bumperDrop;
  const groundY = bumperBottomY + tireH - 3;
  const roofY = Math.max(36, spaceY - roofTopOffset);
  const shoulderY = spaceY + (isSedan ? 4 : 7);
  const windowTopY = roofY + 9;
  const windowBottomY = Math.max(windowTopY + 14, spaceY - (isSedan ? 6 : 8));
  const lampW = isSedan ? 28 : isKei ? 13 : 22;
  const lampH = isSedan ? 12 : isKei ? 25 : 17;
  const lampY = spaceY + (isSedan ? 6 : 9);

  // Subtle tapered rear quarter-panel curves matching real automotive rear geometry
  const bodyPath = isSedan
    ? `M ${rearL + 10},${bumperBottomY}
       C ${rearL + 2},${bumperBottomY - 1} ${rearL - 1},${baseY + 8} ${rearL},${baseY - 4}
       L ${rearL + 2},${shoulderY + 16}
       Q ${rearL + 3},${shoulderY + 3} ${rearL + 12},${shoulderY - 2}
       C ${rearL + 24},${spaceY - 14} ${spaceX + roofInset - 18},${roofY + 8} ${spaceX + roofInset - 6},${roofY + 2}
       Q ${centerX},${roofY - 4} ${spaceX + spaceW - roofInset + 6},${roofY + 2}
       C ${spaceX + spaceW - roofInset + 18},${roofY + 8} ${rearR - 24},${spaceY - 14} ${rearR - 12},${shoulderY - 2}
       Q ${rearR - 3},${shoulderY + 3} ${rearR - 2},${shoulderY + 16}
       L ${rearR},${baseY - 4}
       C ${rearR + 1},${baseY + 8} ${rearR - 2},${bumperBottomY - 1} ${rearR - 10},${bumperBottomY}
       Q ${centerX},${bumperBottomY + 2} ${rearL + 10},${bumperBottomY}
       Z`
    : `M ${rearL + 10},${bumperBottomY}
       C ${rearL + 2},${bumperBottomY - 1} ${rearL - 1},${baseY + 8} ${rearL},${baseY - 6}
       L ${rearL + 1},${shoulderY + 12}
       Q ${rearL + 2},${shoulderY - 6} ${rearL + 8},${shoulderY - 14}
       C ${rearL + 16},${spaceY - 24} ${spaceX + roofInset - 12},${roofY + 6} ${spaceX + roofInset - 4},${roofY + 2}
       Q ${centerX},${roofY - 4} ${spaceX + spaceW - roofInset + 4},${roofY + 2}
       C ${spaceX + spaceW - roofInset + 12},${roofY + 6} ${rearR - 16},${spaceY - 24} ${rearR - 8},${shoulderY - 14}
       Q ${rearR - 2},${shoulderY - 6} ${rearR - 1},${shoulderY + 12}
       L ${rearR},${baseY - 6}
       C ${rearR + 1},${baseY + 8} ${rearR - 2},${bumperBottomY - 1} ${rearR - 10},${bumperBottomY}
       Q ${centerX},${bumperBottomY + 2} ${rearL + 10},${bumperBottomY}
       Z`;

  const glassPath = isSedan
    ? `M ${spaceX + roofInset + 2},${windowTopY}
       Q ${centerX},${windowTopY - 2} ${spaceX + spaceW - roofInset - 2},${windowTopY}
       L ${spaceX + spaceW + 4},${windowBottomY}
       Q ${centerX},${windowBottomY + 1.5} ${spaceX - 4},${windowBottomY}
       Z`
    : `M ${spaceX + roofInset - 1},${windowTopY}
       Q ${centerX},${windowTopY - 2} ${spaceX + spaceW - roofInset + 1},${windowTopY}
       C ${spaceX + spaceW + 9},${windowTopY + 8} ${spaceX + spaceW + 12},${windowBottomY - 5} ${spaceX + spaceW + 11},${windowBottomY}
       Q ${centerX},${windowBottomY + 1.5} ${spaceX - 11},${windowBottomY}
       C ${spaceX - 12},${windowBottomY - 5} ${spaceX - 9},${windowTopY + 8} ${spaceX + roofInset - 1},${windowTopY}
       Z`;

  const diffuserW = Math.min(spaceW * 0.72, 176);

  return (
    <g fill="none" stroke="#C9C4B8" strokeWidth="1.2">
      {/* Ground contact shadows beneath rear tires */}
      <ellipse
        cx={rearL + 10 + tireW / 2}
        cy={groundY + 0.5}
        rx={tireW * 0.72}
        ry={2.8}
        fill="#E3E0D6"
        stroke="none"
      />
      <ellipse
        cx={rearR - 10 - tireW / 2}
        cy={groundY + 0.5}
        rx={tireW * 0.72}
        ry={2.8}
        fill="#E3E0D6"
        stroke="none"
      />
      <ellipse
        cx={centerX}
        cy={groundY + 0.5}
        rx={(rearR - rearL) * 0.42}
        ry={1.8}
        fill="#ECEAE2"
        stroke="none"
      />

      {/* Rear tires with subtle tread lines */}
      {[rearL + 10, rearR - 10 - tireW].map((tx, idx) => (
        <g key={idx}>
          <rect
            x={tx}
            y={bumperBottomY - 4}
            width={tireW}
            height={tireH + 1}
            rx="3.5"
            fill="#EAE7DF"
            stroke="#9C978B"
            strokeWidth="1.05"
          />
          <line
            x1={tx + tireW * 0.35}
            y1={bumperBottomY + 2}
            x2={tx + tireW * 0.35}
            y2={groundY - 1}
            stroke="#C9C4B8"
            strokeWidth="0.7"
          />
          <line
            x1={tx + tireW * 0.65}
            y1={bumperBottomY + 2}
            x2={tx + tireW * 0.65}
            y2={groundY - 1}
            stroke="#C9C4B8"
            strokeWidth="0.7"
          />
        </g>
      ))}

      {/* Ground baseline */}
      <line
        x1={rearL - 12}
        y1={groundY}
        x2={rearR + 12}
        y2={groundY}
        stroke="#D4D0C5"
        strokeWidth="0.9"
      />

      {/* Roof rails for SUV / MPV */}
      {isSuvMpv && (
        <>
          <path
            d={`M ${spaceX + roofInset + 6},${roofY + 2} L ${spaceX + roofInset + 10},${roofY - 3.5} L ${spaceX + roofInset + 22},${roofY - 3.5} L ${spaceX + roofInset + 25},${roofY + 0.5}`}
            fill="#FAF9F5"
            stroke="#B8B3A6"
            strokeWidth="1"
          />
          <path
            d={`M ${spaceX + spaceW - roofInset - 6},${roofY + 2} L ${spaceX + spaceW - roofInset - 10},${roofY - 3.5} L ${spaceX + spaceW - roofInset - 22},${roofY - 3.5} L ${spaceX + spaceW - roofInset - 25},${roofY + 0.5}`}
            fill="#FAF9F5"
            stroke="#B8B3A6"
            strokeWidth="1"
          />
        </>
      )}

      {/* Main rear body silhouette */}
      <path d={bodyPath} fill="#FAF9F5" stroke="#B8B3A6" strokeWidth="1.25" />

      {/* Subtle shark-fin antenna */}
      <path
        d={`M ${centerX - 4},${roofY - 1} Q ${centerX},${roofY - 9} ${centerX + 4},${roofY - 1}`}
        fill="#FAF9F5"
        stroke="#C9C4B8"
        strokeWidth="0.9"
      />

      {/* Roof spoiler accent & high-mount stop lamp bar */}
      <path
        d={`M ${spaceX + roofInset - 3},${roofY + 5} Q ${centerX},${roofY + 1} ${spaceX + spaceW - roofInset + 3},${roofY + 5}`}
        stroke="#C9C4B8"
        strokeWidth="0.9"
      />
      <rect
        x={centerX - 18}
        y={roofY + 4}
        width={36}
        height={2.5}
        rx="1"
        fill="#EAE7DF"
        stroke="#B8B3A6"
        strokeWidth="0.7"
      />

      {/* Subtle tinted rear windshield glass */}
      <path d={glassPath} fill="#ECEAE2" stroke="#B8B3A6" strokeWidth="1" />
      {/* Diagonal glass reflection hints */}
      <line
        x1={spaceX + roofInset + 14}
        y1={windowTopY + 3}
        x2={spaceX + roofInset + 2}
        y2={windowBottomY - 3}
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeOpacity="0.65"
      />
      <line
        x1={spaceX + roofInset + 21}
        y1={windowTopY + 3}
        x2={spaceX + roofInset + 9}
        y2={windowBottomY - 3}
        stroke="#FFFFFF"
        strokeWidth="0.7"
        strokeOpacity="0.55"
      />
      {/* Rear wiper on hatch / SUV / kei */}
      {!isSedan && (
        <g stroke="#9C978B" strokeWidth="1" strokeLinecap="round">
          <circle cx={centerX} cy={windowBottomY - 1.5} r="1.4" fill="#9C978B" />
          <line x1={centerX} y1={windowBottomY - 1.5} x2={centerX + 20} y2={windowBottomY - 10} />
        </g>
      )}

      {/* Tailgate split seam */}
      <path
        d={`M ${spaceX - 2},${spaceY - 2} L ${spaceX - 2},${sillY} M ${spaceX + spaceW + 2},${spaceY - 2} L ${spaceX + spaceW + 2},${sillY}`}
        stroke="#D4D0C5"
        strokeWidth="0.75"
      />

      {/* Dual-chamber LED tail-lamps */}
      {[
        { x: rearL + 5, innerSide: 'right' as const },
        { x: rearR - 5 - lampW, innerSide: 'left' as const },
      ].map(({ x, innerSide }, idx) => (
        <g key={idx}>
          <rect
            x={x}
            y={lampY}
            width={lampW}
            height={lampH}
            rx="2.5"
            fill="#FFFFFF"
            stroke="#9C978B"
            strokeWidth="1"
          />
          <rect
            x={x + 2}
            y={lampY + 2}
            width={lampW - 4}
            height={Math.max(3, lampH * 0.36)}
            rx="1"
            fill="#F4F2EC"
            stroke="#B8B3A6"
            strokeWidth="0.65"
          />
          <line
            x1={x + 2.5}
            y1={lampY + lampH * 0.68}
            x2={x + lampW - 2.5}
            y2={lampY + lampH * 0.68}
            stroke="#B8B3A6"
            strokeWidth="0.8"
          />
          <line
            x1={innerSide === 'right' ? x + lampW - 5 : x + 5}
            y1={lampY + 2}
            x2={innerSide === 'right' ? x + lampW - 5 : x + 5}
            y2={lampY + lampH - 2}
            stroke="#D9D5CA"
            strokeWidth="0.6"
          />
        </g>
      ))}

      {/* Shoulder character line */}
      <line
        x1={rearL + 4}
        y1={spaceY + 1}
        x2={spaceX - 2}
        y2={spaceY + 1}
        stroke="#D4D0C5"
        strokeWidth="0.85"
      />
      <line
        x1={spaceX + spaceW + 2}
        y1={spaceY + 1}
        x2={rearR - 4}
        y2={spaceY + 1}
        stroke="#D4D0C5"
        strokeWidth="0.85"
      />

      {/* Sculpted rear bumper loading sill */}
      <path
        d={`M ${rearL + 2},${sillY} Q ${centerX},${sillY + 1.5} ${rearR - 2},${sillY}`}
        stroke="#9C978B"
        strokeWidth="1.15"
      />

      {/* License-plate recess frame */}
      <rect
        x={centerX - 25}
        y={sillY + 4}
        width={50}
        height={10.5}
        rx="1.5"
        fill="#FFFFFF"
        stroke="#C9C4B8"
        strokeWidth="0.85"
      />
      <line x1={centerX - 18} y1={sillY + 9.2} x2={centerX + 18} y2={sillY + 9.2} stroke="#E3E0D6" strokeWidth="0.8" />

      {/* Rear bumper diffuser & side reflectors */}
      <path
        d={`M ${centerX - diffuserW / 2},${bumperBottomY}
            L ${centerX - diffuserW / 2 + 8},${bumperBottomY - 5.5}
            L ${centerX + diffuserW / 2 - 8},${bumperBottomY - 5.5}
            L ${centerX + diffuserW / 2},${bumperBottomY}`}
        fill="#EAE7DF"
        stroke="#B8B3A6"
        strokeWidth="0.9"
      />
      <rect x={rearL + 10} y={sillY + 9} width={14} height={2.8} rx="1" fill="#EAE7DF" stroke="#B8B3A6" strokeWidth="0.7" />
      <rect x={rearR - 24} y={sillY + 9} width={14} height={2.8} rx="1" fill="#EAE7DF" stroke="#B8B3A6" strokeWidth="0.7" />

      {/* Vertical centerline (CAD 6-3-1-3 dash pattern) */}
      <line
        x1={centerX}
        y1={roofY - 12}
        x2={centerX}
        y2={groundY + 3}
        stroke="#C9C4B8"
        strokeWidth="0.8"
        strokeDasharray="6 3 1 3"
      />
    </g>
  );
}

/** Refined catalog-grade trunk TOP VIEW floorplan silhouette for Drawing B */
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
  const seatTopY = spaceY - 28;
  const splitX = spaceX + spaceW * 0.6; // 6:4 split seatback
  const wheelW = Math.min(20, spaceW * 0.12);
  const wheelH = Math.min(60, spaceH * 0.46);
  const wheelY = spaceY + spaceH * 0.24;
  const sideOuter = 24;

  // 3 sculpted headrests across 6:4 seatback
  const headrests = [
    spaceX + spaceW * 0.17,
    spaceX + spaceW * 0.44,
    spaceX + spaceW * 0.80,
  ];

  return (
    <g fill="none">
      {/* Curved outer quarter-panel body walls */}
      <path
        d={`M ${spaceX - sideOuter},${seatTopY + 8}
            Q ${spaceX - sideOuter - 2},${spaceY + spaceH * 0.5} ${spaceX - sideOuter},${baseY + 8}
            Q ${spaceX - sideOuter + 2},${baseY + 23} ${spaceX + 6},${baseY + 23}
            L ${spaceX + spaceW - 6},${baseY + 23}
            Q ${spaceX + spaceW + sideOuter - 2},${baseY + 23} ${spaceX + spaceW + sideOuter},${baseY + 8}
            Q ${spaceX + spaceW + sideOuter + 2},${spaceY + spaceH * 0.5} ${spaceX + spaceW + sideOuter},${seatTopY + 8}`}
        fill="#FAF9F5"
        stroke="#B8B3A6"
        strokeWidth="1.25"
      />

      {/* Sculpted 2nd-row seat backrest (6:4 split contour) */}
      <path
        d={`M ${spaceX - 4},${seatTopY + 5}
            Q ${spaceX - 4},${seatTopY} ${spaceX + 4},${seatTopY}
            L ${spaceX + spaceW - 4},${seatTopY}
            Q ${spaceX + spaceW + 4},${seatTopY} ${spaceX + spaceW + 4},${seatTopY + 5}
            L ${spaceX + spaceW + 4},${seatTopY + 21}
            Q ${spaceX + spaceW + 4},${seatTopY + 24} ${spaceX + spaceW - 2},${seatTopY + 24}
            L ${spaceX + 2},${seatTopY + 24}
            Q ${spaceX - 4},${seatTopY + 24} ${spaceX - 4},${seatTopY + 21}
            Z`}
        fill="#F4F2EC"
        stroke="#B8B3A6"
        strokeWidth="1.1"
      />
      {/* 6:4 split seam */}
      <line x1={splitX} y1={seatTopY} x2={splitX} y2={seatTopY + 24} stroke="#9C978B" strokeWidth="1" />
      <text
        x={splitX - 3.5}
        y={seatTopY + 20.5}
        textAnchor="end"
        fontSize="6.8"
        fill="#8A8579"
        className="font-mono"
      >
        60
      </text>
      <text
        x={splitX + 3.5}
        y={seatTopY + 20.5}
        textAnchor="start"
        fontSize="6.8"
        fill="#8A8579"
        className="font-mono"
      >
        40
      </text>
      {/* Curved headrests with inner cushion stitching */}
      {headrests.map((hx, i) => (
        <g key={i}>
          <rect
            x={hx - 12}
            y={seatTopY + 3}
            width={24}
            height={10}
            rx="4.5"
            fill="#FFFFFF"
            stroke="#9C978B"
            strokeWidth="0.95"
          />
          <line
            x1={hx - 7}
            y1={seatTopY + 6.5}
            x2={hx + 7}
            y2={seatTopY + 6.5}
            stroke="#E3E0D6"
            strokeWidth="0.7"
          />
        </g>
      ))}

      {/* Clean label ABOVE seat contour with halo */}
      <text
        x={centerX}
        y={seatTopY - 8}
        textAnchor="middle"
        fontSize="9"
        fontWeight="500"
        fill="#63615A"
        style={HALO_STYLE}
      >
        2열 시트 등받이 방향 (6:4 분할)
      </text>

      {/* Smoothly rounded rear wheel-well arcs (diagonal hatch) */}
      <path
        d={`M ${spaceX - sideOuter + 2},${wheelY}
            C ${spaceX + wheelW * 0.6},${wheelY + 2} ${spaceX + wheelW},${wheelY + 10} ${spaceX + wheelW},${wheelY + wheelH * 0.5}
            C ${spaceX + wheelW},${wheelY + wheelH - 10} ${spaceX + wheelW * 0.6},${wheelY + wheelH - 2} ${spaceX - sideOuter + 2},${wheelY + wheelH}
            Z`}
        fill={`url(#${wheelHatchId})`}
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />
      <path
        d={`M ${spaceX + spaceW + sideOuter - 2},${wheelY}
            C ${spaceX + spaceW - wheelW * 0.6},${wheelY + 2} ${spaceX + spaceW - wheelW},${wheelY + 10} ${spaceX + spaceW - wheelW},${wheelY + wheelH * 0.5}
            C ${spaceX + spaceW - wheelW},${wheelY + wheelH - 10} ${spaceX + spaceW - wheelW * 0.6},${wheelY + wheelH - 2} ${spaceX + spaceW + sideOuter - 2},${wheelY + wheelH}
            Z`}
        fill={`url(#${wheelHatchId})`}
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />

      {/* Wheel-well labels centered inside outer body pocket */}
      <text
        x={spaceX - sideOuter / 2 - 1}
        y={wheelY + wheelH / 2}
        textAnchor="middle"
        fontSize="6.8"
        fill="#63615A"
        style={HALO_PAPER}
        transform={`rotate(-90 ${spaceX - sideOuter / 2 - 1} ${wheelY + wheelH / 2})`}
      >
        휠하우스
      </text>
      <text
        x={spaceX + spaceW + sideOuter / 2 + 1}
        y={wheelY + wheelH / 2}
        textAnchor="middle"
        fontSize="6.8"
        fill="#63615A"
        style={HALO_PAPER}
        transform={`rotate(90 ${spaceX + spaceW + sideOuter / 2 + 1} ${wheelY + wheelH / 2})`}
      >
        휠하우스
      </text>

      {/* Tailgate hinge direction ticks near upper/rear opening corners */}
      {[spaceX + 18, spaceX + spaceW - 18].map((hx, idx) => (
        <g key={idx} stroke="#9C978B" strokeWidth="0.9">
          <line x1={hx - 4} y1={baseY + 2} x2={hx + 4} y2={baseY + 2} />
          <path d={`M ${hx - 3},${baseY + 6} L ${hx},${baseY + 9.5} L ${hx + 3},${baseY + 6}`} />
        </g>
      ))}

      {/* Sculpted rear bumper arc & corner tail-lamp hints */}
      <path
        d={`M ${spaceX - 14},${baseY + 3}
            L ${spaceX + spaceW + 14},${baseY + 3}
            L ${spaceX + spaceW + 9},${baseY + 13}
            Q ${centerX},${baseY + 21} ${spaceX - 9},${baseY + 13}
            Z`}
        fill="#EAE7DF"
        stroke="#B8B3A6"
        strokeWidth="0.95"
      />
      <path
        d={`M ${spaceX - sideOuter + 2},${baseY + 6} Q ${spaceX - 14},${baseY + 16} ${spaceX - 4},${baseY + 18}`}
        stroke="#9C978B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d={`M ${spaceX + spaceW + sideOuter - 2},${baseY + 6} Q ${spaceX + spaceW + 14},${baseY + 16} ${spaceX + spaceW + 4},${baseY + 18}`}
        stroke="#9C978B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Vertical centerline */}
      <line
        x1={centerX}
        y1={seatTopY - 2}
        x2={centerX}
        y2={baseY + 25}
        stroke="#C9C4B8"
        strokeWidth="0.8"
        strokeDasharray="6 3 1 3"
      />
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

  const W = 464;
  const H = 344;

  // Generous CAD margins so roof silhouette, tires, 6:4 seats, bumper & dimension ticks never collide
  const front = computeRect(
    space.opening.width,
    space.opening.height,
    orientation.mapped.width,
    orientation.mapped.height,
    W,
    H,
    96,
    104,
    space.mode === 'car' ? 92 : 48,
    96,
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
    96,
    104,
    space.mode === 'car' ? 84 : 52,
    98,
  );

  const planFailW = orientation.interiorMargins.x < 0;
  const planFailD = orientation.interiorMargins.y < 0;
  const planUsableW = Math.max(0, space.interior.width - clearanceCm) * plan.scale;
  const planUsableH = Math.max(0, space.interior.depth - clearanceCm) * plan.scale;
  const planDepthLabelY = Math.min(plan.baseY - 12, plan.spaceY + plan.spaceH / 2);

  const frontMarginX =
    space.mode === 'car'
      ? Math.max(front.spaceX + front.spaceW + 40, front.boxX + front.boxW + 14)
      : Math.max(front.spaceX + front.spaceW, front.boxX + front.boxW) + 14;
  const planMarginX =
    space.mode === 'car'
      ? Math.max(plan.spaceX + plan.spaceW + 32, plan.boxX + plan.boxW + 14)
      : Math.max(plan.spaceX + plan.spaceW, plan.boxX + plan.boxW) + 14;

  const frontDimY = front.baseY + (space.mode === 'car' ? 48 : 28);
  const planDimY = plan.baseY + (space.mode === 'car' ? 38 : 28);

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
            data-export-svg="front"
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

            {/* Realistic outer vehicle rear silhouette */}
            <VehicleRearSilhouette
              bodyType={bodyType}
              spaceX={front.spaceX}
              spaceY={front.spaceY}
              spaceW={front.spaceW}
              spaceH={front.spaceH}
              centerX={front.centerX}
              baseY={front.baseY}
            />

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
            data-export-svg="plan"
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

            {/* Realistic trunk TOP VIEW floorplan */}
            <VehicleTopViewSilhouette
              spaceX={plan.spaceX}
              spaceY={plan.spaceY}
              spaceW={plan.spaceW}
              spaceH={plan.spaceH}
              centerX={plan.centerX}
              baseY={plan.baseY}
              wheelHatchId={`${uid}-wheel-hatch`}
            />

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
