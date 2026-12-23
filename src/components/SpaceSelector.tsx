import { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { CAR_SEGMENTS, SPACE_PRESETS, STATUS_LABELS } from '../data/dimensions.ts';
import type { SpacePreset } from '../types/fit.ts';
import { DraftingSelect, type DraftingSelectOption } from './DraftingSelect.tsx';
import { SpaceSilhouetteSvg } from './DraftingThumbnails.tsx';

interface SpaceSelectorProps {
  activeSpace: SpacePreset;
  isCustomSaved: boolean;
  isRememberedCar: boolean;
  clearanceCm: number;
  uprightOverride: boolean | null;
  onSelectPreset: (presetId: string) => void;
  onRememberCar: () => void;
  onSaveCustomSpace: (space: SpacePreset) => void;
  onResetCustomSpace: () => void;
  onClearanceChange: (cm: number) => void;
  onUprightOverrideChange: (val: boolean | null) => void;
}

const UPRIGHT_OPTIONS: DraftingSelectOption[] = [
  { value: 'auto', label: '제품 기본값 따름', description: '쿨러 등은 자동 세움 고정' },
  { value: 'on', label: '세워서 적재 필수', description: '높이 축 고정 (2방향만 검사)' },
  { value: 'off', label: '6방향 회전 허용', description: '눕히기 포함 전체 방향 검사' },
];

export function SpaceSelector({
  activeSpace,
  isCustomSaved,
  isRememberedCar,
  clearanceCm,
  uprightOverride,
  onSelectPreset,
  onRememberCar,
  onSaveCustomSpace,
  onResetCustomSpace,
  onClearanceChange,
  onUprightOverrideChange,
}: SpaceSelectorProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const presetOptions: DraftingSelectOption[] = useMemo(
    () =>
      SPACE_PRESETS.map((p) => ({
        value: p.id,
        label: p.name,
        segment: p.segment,
        meta: p.group,
        dims: `${p.interior.width}×${p.interior.depth}×${p.interior.height} cm`,
        icon: <SpaceSilhouetteSvg space={p} compact />,
      })),
    [],
  );

  const updateDimension = (
    section: 'interior' | 'opening',
    field: 'width' | 'depth' | 'height',
    raw: string,
  ) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) return;

    const next: SpacePreset = {
      ...activeSpace,
      interior: { ...activeSpace.interior },
      opening: { ...activeSpace.opening },
      source: '사용자 직접 실측 입력 (이 브라우저에 자동 저장)',
      status: 'measured',
      subtitle: '사용자 저장 치수',
    };

    if (section === 'interior') {
      next.interior[field] = val;
    } else if (section === 'opening' && (field === 'width' || field === 'height')) {
      next.opening[field] = val;
    }

    onSaveCustomSpace(next);
  };

  const uprightValue = uprightOverride === null ? 'auto' : uprightOverride ? 'on' : 'off';

  return (
    <section
      id="space-config"
      className="border border-[#D9D5CA] bg-[#FFFFFF] p-3 sm:p-3.5 space-y-2.5 scroll-mt-16 min-w-0"
    >
      {/* Top Row: STEP 1 label + 내 차 기억하기 + 세부 조정 */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[10.5px] font-semibold text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-1.5 py-0.5 shrink-0">
            STEP 1
          </span>
          <h2 className="text-[14px] font-bold text-[#1A1A18] break-keep">
            내 차 트렁크 고르기
          </h2>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onRememberCar}
            className={`inline-flex items-center gap-1 h-8 px-2.5 border text-[11.5px] cursor-pointer rounded-[2px] whitespace-nowrap transition-colors ${
              isRememberedCar
                ? 'border-[#1B5E3C] bg-[#1B5E3C]/[0.06] text-[#1B5E3C] font-medium'
                : 'border-[#D9D5CA] bg-[#FFFFFF] text-[#1A1A18] hover:border-[#1A1A18]'
            }`}
          >
            {isRememberedCar ? (
              <BookmarkCheck className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            )}
            {isRememberedCar ? '내 차 기억됨' : '내 차 기억하기'}
          </button>

          <button
            type="button"
            onClick={() => setOptionsOpen((prev) => !prev)}
            aria-expanded={optionsOpen}
            className="inline-flex items-center gap-1 h-8 px-2.5 border border-[#D9D5CA] bg-[#FAF9F5] text-[11.5px] text-[#63615A] hover:text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px] whitespace-nowrap"
          >
            치수 조정
            {optionsOpen ? (
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Compact Selected Car Card */}
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className="w-full min-w-0 border border-[#D9D5CA] hover:border-[#1A1A18] bg-[#FAF9F5] px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer rounded-[2px]"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <SpaceSilhouetteSvg space={activeSpace} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
              <span className="text-[14px] font-bold text-[#1A1A18] break-keep">
                {activeSpace.name}
              </span>
              <span className="text-[11px] text-[#63615A] whitespace-nowrap">
                {activeSpace.group}
              </span>
            </div>
            <p className="text-[11px] sm:text-[11.5px] text-[#63615A] font-mono tabular-nums leading-snug break-keep">
              <span className="font-sans">{STATUS_LABELS[activeSpace.status]}</span>
              {' · '}내부 <strong className="font-medium text-[#1A1A18]">{activeSpace.interior.width}×{activeSpace.interior.depth}×{activeSpace.interior.height}</strong>
              {' / '}입구 <strong className="font-medium text-[#1A1A18]">{activeSpace.opening.width}×{activeSpace.opening.height}</strong> cm
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#1A1A18] border border-[#D9D5CA] bg-[#FFFFFF] px-2.5 h-8 shrink-0 whitespace-nowrap rounded-[2px]">
          변경
          <ChevronDown className="w-3.5 h-3.5 text-[#63615A]" strokeWidth={1.5} aria-hidden="true" />
        </span>
      </button>

      <DraftingSelect
        id="space-preset-select"
        label="차종 선택"
        sheetTitle="차종 선택 (22종 · 참고치)"
        value={activeSpace.id}
        options={presetOptions}
        onChange={onSelectPreset}
        searchable
        searchPlaceholder="차종 검색 (예: 쏘렌토, 아반떼, 모델 Y)"
        segments={CAR_SEGMENTS}
        isOpen={pickerOpen}
        onOpenChange={setPickerOpen}
        hideTrigger
      />

      {optionsOpen && (
        <div className="border-t border-[#EAE7DF] pt-3 space-y-3.5">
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
                  className="w-full h-9 px-2.5 text-right font-mono tabular-nums text-[13px] text-[#1A1A18] bg-transparent outline-none"
                />
                <span className="pr-2.5 text-[11px] font-mono text-[#63615A] whitespace-nowrap">cm</span>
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

          <div className="border-t border-[#EAE7DF] pt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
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

            <div className="grid grid-cols-2 gap-2">
              <DimensionInput
                label={`${activeSpace.openingLabel} 폭`}
                value={activeSpace.opening.width}
                onChange={(v) => updateDimension('opening', 'width', v)}
              />
              <DimensionInput
                label={`${activeSpace.openingLabel} 높이`}
                value={activeSpace.opening.height}
                onChange={(v) => updateDimension('opening', 'height', v)}
              />
            </div>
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
          className="w-full h-9 px-2 text-[13px] font-mono tabular-nums text-[#1A1A18] bg-transparent outline-none"
        />
        <span className="pr-2 text-[10.5px] font-mono text-[#63615A]">cm</span>
      </div>
    </label>
  );
}
