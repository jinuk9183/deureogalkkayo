import { useMemo, useState } from 'react';
import { describeFitResult, evaluateFit, formatCm } from '../lib/fitEngine.ts';
import type { SpacePreset } from '../types/fit.ts';
import { FitBlueprintSvg } from './FitBlueprintSvg.tsx';
import {
  IsometricFitSvg,
  resolvePoseOrientation,
  type PoseMode,
} from './IsometricFitSvg.tsx';
import { VerdictTag } from './VerdictTag.tsx';

interface QuickMeasureBoxProps {
  space: SpacePreset;
  clearanceCm: number;
  uprightOverride: boolean | null;
}

export function QuickMeasureBox({ space, clearanceCm, uprightOverride }: QuickMeasureBoxProps) {
  const [label, setLabel] = useState('직접 측정 박스');
  const [width, setWidth] = useState('52');
  const [depth, setDepth] = useState('36');
  const [height, setHeight] = useState('90');
  const [uprightLocal, setUprightLocal] = useState(false);
  const [poseMode, setPoseMode] = useState<PoseMode>('best');
  const [rotated90, setRotated90] = useState(false);

  const dims = useMemo(() => {
    const w = Number(width);
    const d = Number(depth);
    const h = Number(height);
    if (!Number.isFinite(w) || !Number.isFinite(d) || !Number.isFinite(h) || w <= 0 || d <= 0 || h <= 0) {
      return null;
    }
    return { width: w, depth: d, height: h };
  }, [width, depth, height]);

  const uprightOnly = uprightOverride !== null ? uprightOverride : uprightLocal;
  const evaluation = useMemo(
    () => evaluateFit(dims, space, { clearanceCm, uprightOnly }),
    [dims, space, clearanceCm, uprightOnly],
  );

  const activeOrientation = useMemo(
    () => resolvePoseOrientation(evaluation, poseMode, rotated90),
    [evaluation, poseMode, rotated90],
  );
  const displayVerdict = activeOrientation ? activeOrientation.verdict : evaluation.verdict;

  const marginColor =
    displayVerdict === 'ok'
      ? 'text-[#1B5E3C]'
      : displayVerdict === 'tight'
        ? 'text-[#A35B0E]'
        : 'text-[#A62E22]';

  return (
    <section id="direct-measure" className="space-y-4 scroll-mt-16">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-bold text-[#1A1A18]">03. 임의 치수 직접 재기</h2>
          <p className="text-[13px] text-[#63615A] mt-0.5">
            <strong className="font-medium text-[#1A1A18]">{space.name} 기준</strong> · 가로 · 깊이 · 높이(cm)를 넣어 입체 도면과 통과 여부를 바로 확인합니다.
          </p>
        </div>
        {activeOrientation && (
          <div className="flex items-center gap-3 shrink-0">
            <span className={`font-mono tabular-nums text-[14px] font-semibold whitespace-nowrap ${marginColor}`}>
              {formatCm(activeOrientation.minMargin, true)}
            </span>
            <VerdictTag verdict={displayVerdict} />
          </div>
        )}
      </div>

      {/* Item name + Upright toggle on row 1 on mobile, combined inline on desktop */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
        <div className="md:col-span-4 flex items-end gap-2">
          <label className="flex-1 min-w-0 space-y-1">
            <span className="text-[11px] font-medium text-[#63615A]">품목명 (선택)</span>
            <input
              type="text"
              value={label}
              maxLength={40}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="예: 캠핑 박스"
              className="w-full h-11 px-3 border border-[#D9D5CA] text-[14px] text-[#1A1A18] bg-[#FFFFFF] rounded-[2px] focus:border-[#1A1A18]"
            />
          </label>
        </div>

        {/* W / D / H strictly 3 columns in ONE row on mobile and desktop */}
        <div className="md:col-span-6 grid grid-cols-3 gap-2">
          <MeasureInput id="quick-measure-width" label="가로 (W)" value={width} onChange={setWidth} />
          <MeasureInput label="깊이 (D)" value={depth} onChange={setDepth} />
          <MeasureInput label="높이 (H)" value={height} onChange={setHeight} />
        </div>

        <label className="md:col-span-2 flex items-center justify-center gap-2 h-11 px-2 border border-[#D9D5CA] bg-[#FFFFFF] cursor-pointer text-[12px] text-[#1A1A18] select-none rounded-[2px]">
          <input
            type="checkbox"
            checked={uprightOnly}
            disabled={uprightOverride !== null}
            onChange={(e) => setUprightLocal(e.target.checked)}
            className="w-4 h-4 accent-[#1A1A18]"
          />
          <span className="whitespace-nowrap">
            세움 고정{uprightOverride !== null ? ' *' : ''}
          </span>
        </label>
      </div>

      {activeOrientation ? (
        <div className="space-y-3">
          <p className="text-[13px] text-[#1A1A18] leading-relaxed">
            {describeFitResult(evaluation)}{' '}
            <span className="text-[#63615A] text-[12px]">
              (현재 보기: {activeOrientation.label})
            </span>
          </p>

          <IsometricFitSvg
            space={space}
            evaluation={evaluation}
            clearanceCm={clearanceCm}
            productLabel={label.trim() || '직접 측정 품목'}
            poseMode={poseMode}
            rotated90={rotated90}
            onPoseModeChange={setPoseMode}
            onRotated90Change={setRotated90}
          />

          <FitBlueprintSvg
            space={space}
            orientation={activeOrientation}
            clearanceCm={clearanceCm}
            productLabel={label.trim() || '직접 측정 품목'}
          />
        </div>
      ) : (
        <p className="text-[12px] text-[#63615A] py-5 text-center border border-dashed border-[#D9D5CA] bg-[#FFFFFF]">
          가로 · 깊이 · 높이에 0보다 큰 cm 수치를 입력하면 도면과 판정 문장이 표시됩니다.
        </p>
      )}
    </section>
  );
}

function MeasureInput({
  id,
  label,
  value,
  onChange,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-[#63615A] block truncate">{label}</span>
      <div className="flex items-center border border-[#D9D5CA] bg-[#FFFFFF] rounded-[2px] focus-within:border-[#1A1A18]">
        <input
          id={id}
          type="number"
          min={0.1}
          max={500}
          step={0.5}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-11 px-2 text-[14px] font-mono tabular-nums text-[#1A1A18] bg-transparent outline-none"
        />
        <span className="pr-2 text-[11px] font-mono text-[#63615A]">cm</span>
      </div>
    </label>
  );
}
