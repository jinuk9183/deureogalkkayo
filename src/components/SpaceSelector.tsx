import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { CAR_SEGMENTS, SPACE_PRESETS, STATUS_LABELS } from '../data/dimensions.ts';
import type { SpaceMode, SpacePreset } from '../types/fit.ts';
import { DraftingSelect, type DraftingSelectOption } from './DraftingSelect.tsx';
import { SpaceSilhouetteSvg } from './DraftingThumbnails.tsx';

interface SpaceSelectorProps {
  mode: SpaceMode;
  activeSpace: SpacePreset;
  isCustomSaved: boolean;
  clearanceCm: number;
  uprightOverride: boolean | null;
  onModeChange: (mode: SpaceMode) => void;
  onSelectPreset: (presetId: string) => void;
  onSaveCustomSpace: (space: SpacePreset) => void;
  onResetCustomSpace: () => void;
  onClearanceChange: (cm: number) => void;
  onUprightOverrideChange: (val: boolean | null) => void;
}

const UPRIGHT_OPTIONS: DraftingSelectOption[] = [
  { value: 'auto', label: '제품 기본값 따름', description: '냉장고·TV 등은 자동 세움 고정' },
  { value: 'on', label: '세워서 운반 필수', description: '높이 축 고정 (2방향만 검사)' },
  { value: 'off', label: '6방향 회전 허용', description: '눕히기 포함 전체 방향 검사' },
];

export function SpaceSelector({
  mode,
  activeSpace,
  isCustomSaved,
  clearanceCm,
  uprightOverride,
  onModeChange,
  onSelectPreset,
  onSaveCustomSpace,
  onResetCustomSpace,
  onClearanceChange,
  onUprightOverrideChange,
}: SpaceSelectorProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const presets = useMemo(() => SPACE_PRESETS.filter((p) => p.mode === mode), [mode]);

  const presetOptions: DraftingSelectOption[] = useMemo(
    () =>
      presets.map((p) => ({
        value: p.id,
        label: p.name,
        segment: p.segment,
        meta: p.group,
        dims: `${p.interior.width}×${p.interior.depth}×${p.interior.height} cm`,
        description: p.subtitle,
      })),
    [presets],
  );

  const updateDimension = (
    section: 'interior' | 'opening' | 'secondaryOpening',
    field: 'width' | 'depth' | 'height',
    raw: string,
  ) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) return;

    const next: SpacePreset = {
      ...activeSpace,
      interior: { ...activeSpace.interior },
      opening: { ...activeSpace.opening },
      secondaryOpening: activeSpace.secondaryOpening
        ? { ...activeSpace.secondaryOpening }
        : undefined,
      source: '사용자 직접 실측 입력 (이 브라우저에 자동 저장)',
      status: 'measured',
      subtitle: '사용자 저장 치수',
    };

    if (section === 'interior') {
      next.interior[field] = val;
    } else if (section === 'opening' && (field === 'width' || field === 'height')) {
      next.opening[field] = val;
    } else if (section === 'secondaryOpening' && (field === 'width' || field === 'height')) {
      next.secondaryOpening = {
        width: next.secondaryOpening?.width ?? 90,
        height: next.secondaryOpening?.height ?? 210,
      };
      next.secondaryOpening[field] = val;
      next.secondaryOpeningLabel = next.secondaryOpeningLabel || '엘리베이터 문';
    }

    onSaveCustomSpace(next);
  };

  const uprightValue = uprightOverride === null ? 'auto' : uprightOverride ? 'on' : 'off';

  return (
    <section
      id="space-config"
      className="border border-[#D9D5CA] bg-[#FFFFFF] p-3.5 sm:p-4 space-y-3 scroll-mt-16 min-w-0"
    >
      {/* Top Row: STEP 1 label + Space Mode Switch + 세부 조정 */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-mono text-[11px] font-semibold text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-2 py-0.5 shrink-0">
            STEP 1
          </span>
          <h2 className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18] break-keep">
            {mode === 'car' ? '내 차 고르기' : '우리 집 문 고르기'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            className="inline-flex border border-[#1A1A18] shrink-0"
            role="tablist"
            aria-label="측정 공간"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'car'}
              onClick={() => onModeChange('car')}
              className={`px-3 h-8 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'car'
                  ? 'bg-[#1A1A18] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#1A1A18] hover:bg-[#EAE7DF]'
              }`}
            >
              차 트렁크
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'home'}
              onClick={() => onModeChange('home')}
              className={`px-3 h-8 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap border-l border-[#1A1A18] ${
                mode === 'home'
                  ? 'bg-[#1A1A18] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#1A1A18] hover:bg-[#EAE7DF]'
              }`}
            >
              현관·엘리베이터
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOptionsOpen((prev) => !prev)}
            aria-expanded={optionsOpen}
            className="inline-flex items-center gap-1 h-8 px-2.5 border border-[#D9D5CA] bg-[#FAF9F5] text-[12px] text-[#63615A] hover:text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px] whitespace-nowrap"
          >
            세부 조정
            {optionsOpen ? (
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Clickable Selected Space Card with SVG Silhouette Thumbnail */}
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className="w-full min-w-0 border border-[#D9D5CA] hover:border-[#1A1A18] bg-[#FAF9F5] p-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer rounded-[2px]"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <SpaceSilhouetteSvg space={activeSpace} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
              <span className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18] break-keep">
                {activeSpace.name}
              </span>
              <span className="text-[11px] text-[#63615A] whitespace-nowrap">
                {activeSpace.group}
              </span>
            </div>
            <p className="text-[11px] sm:text-[12px] text-[#63615A] font-mono tabular-nums leading-snug break-keep">
              <span className="font-sans">{STATUS_LABELS[activeSpace.status]}</span>
              {' · '}내부 <strong className="font-medium text-[#1A1A18]">{activeSpace.interior.width}×{activeSpace.interior.depth}×{activeSpace.interior.height}</strong>
              {' / '}입구 <strong className="font-medium text-[#1A1A18]">{activeSpace.opening.width}×{activeSpace.opening.height}</strong> cm
              {activeSpace.secondaryOpening && (
                <>
                  {' '}· <span className="font-sans">엘베</span>{' '}
                  <strong className="font-medium text-[#1A1A18]">
                    {activeSpace.secondaryOpening.width}×{activeSpace.secondaryOpening.height}
                  </strong>
                </>
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1A1A18] border border-[#D9D5CA] bg-[#FFFFFF] px-2.5 h-8 shrink-0 whitespace-nowrap rounded-[2px]">
          변경
          <ChevronDown className="w-3.5 h-3.5 text-[#63615A]" strokeWidth={1.5} aria-hidden="true" />
        </span>
      </button>

      {/* Controlled searchable + segment-tabbed picker (desktop popover / mobile bottom sheet) */}
      <DraftingSelect
        id="space-preset-select"
        label={mode === 'car' ? '차종 선택' : '현관문·엘리베이터 선택'}
        sheetTitle={
          mode === 'car' ? '차종 선택 (참고치 · 실측 권장)' : '출입구 유형 선택 (참고치 · 실측 권장)'
        }
        value={activeSpace.id}
        options={presetOptions}
        onChange={onSelectPreset}
        searchable={mode === 'car'}
        searchPlaceholder="차종 검색 (예: 쏘렌토, 아반떼, 모델 Y)"
        segments={mode === 'car' ? CAR_SEGMENTS : undefined}
        isOpen={pickerOpen}
        onOpenChange={setPickerOpen}
        hideTrigger
      />

      {/* Collapsed 세부 조정 Accordion: Clearance, Upright Rule & Manual cm Editor */}
      {optionsOpen && (
        <div className="border-t border-[#EAE7DF] pt-3.5 space-y-4">
          <div className="grid grid-cols-2 gap-2.5 items-end">
            <div className="space-y-1">
              <label htmlFor="clearance-input" className="block text-[11px] font-semibold text-[#63615A]">
                여유 간격
              </label>
              <div className="flex items-center border border-[#D9D5CA] bg-[#FFFFFF] rounded-[2px] focus-within:border-[#1A1A18]">
                <input
                  id="clearance-input"
                  type="number"
                  min={0}
                  max={20}
                  step={0.5}
                  value={clearanceCm}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) onClearanceChange(Math.max(0, Math.min(20, n)));
                  }}
                  className="w-full h-10 px-2.5 text-right font-mono tabular-nums text-[14px] text-[#1A1A18] bg-transparent outline-none"
                />
                <span className="pr-2.5 text-[12px] font-mono text-[#63615A] whitespace-nowrap">cm</span>
              </div>
            </div>

            <div>
              <DraftingSelect
                id="upright-rule"
                label="적재 자세 규칙"
                sheetTitle="적재 자세 규칙 선택"
                value={uprightValue}
                options={UPRIGHT_OPTIONS}
                onChange={(v) => onUprightOverrideChange(v === 'auto' ? null : v === 'on')}
              />
            </div>
          </div>

          <div className="border-t border-[#EAE7DF] pt-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-[#63615A] break-keep">{activeSpace.source}</span>
              {isCustomSaved && (
                <button
                  type="button"
                  onClick={onResetCustomSpace}
                  className="inline-flex items-center gap-1 text-[#1A1A18] underline underline-offset-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  프리셋 복원
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#1A1A18]">
                내부 적재 공간 (폭 / 길이 / 높이)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <DimensionInput
                  label="적재 폭"
                  value={activeSpace.interior.width}
                  onChange={(v) => updateDimension('interior', 'width', v)}
                />
                <DimensionInput
                  label="바닥 길이"
                  value={activeSpace.interior.depth}
                  onChange={(v) => updateDimension('interior', 'depth', v)}
                />
                <DimensionInput
                  label="유효 높이"
                  value={activeSpace.interior.height}
                  onChange={(v) => updateDimension('interior', 'height', v)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#1A1A18]">
                {activeSpace.openingLabel} (폭 / 높이)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <DimensionInput
                  label="입구 폭"
                  value={activeSpace.opening.width}
                  onChange={(v) => updateDimension('opening', 'width', v)}
                />
                <DimensionInput
                  label="입구 높이"
                  value={activeSpace.opening.height}
                  onChange={(v) => updateDimension('opening', 'height', v)}
                />
              </div>
            </div>

            {mode === 'home' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#1A1A18]">
                  엘리베이터 문 (폭 / 높이)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <DimensionInput
                    label="문 폭"
                    value={activeSpace.secondaryOpening?.width ?? 90}
                    onChange={(v) => updateDimension('secondaryOpening', 'width', v)}
                  />
                  <DimensionInput
                    label="문 높이"
                    value={activeSpace.secondaryOpening?.height ?? 210}
                    onChange={(v) => updateDimension('secondaryOpening', 'height', v)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function DimensionInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (raw: string) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] text-[#63615A] block truncate">{label}</span>
      <div className="flex items-center border border-[#D9D5CA] bg-[#FFFFFF] rounded-[2px] focus-within:border-[#1A1A18]">
        <input
          type="number"
          min={1}
          max={500}
          step={0.5}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-10 px-2 text-[13px] font-mono tabular-nums text-[#1A1A18] bg-transparent outline-none"
        />
        <span className="pr-2 text-[11px] font-mono text-[#63615A]">cm</span>
      </div>
    </label>
  );
}
