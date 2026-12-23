import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Link2, RotateCcw } from 'lucide-react';
import { STATUS_LABELS } from '../data/dimensions.ts';
import { describeFitResult, formatCm, formatDims3D, withSubjectParticle } from '../lib/fitEngine.ts';
import { fetchGenRankEntity, GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import type {
  ApiErrorInfo,
  Dimensions3D,
  EvaluatedRow,
  GenRankEntityDetail,
  GenRankQuestion,
  SpacePreset,
} from '../types/fit.ts';
import { ProductThumbnailSvg } from './DraftingThumbnails.tsx';
import { FitBlueprintSvg } from './FitBlueprintSvg.tsx';
import {
  describePoseLabel,
  IsometricFitSvg,
  resolvePoseOrientation,
  type PoseMode,
} from './IsometricFitSvg.tsx';
import { VerdictTag } from './VerdictTag.tsx';

interface Step3ResultPanelProps {
  row: EvaluatedRow | null;
  space: SpacePreset;
  clearanceCm: number;
  questions: GenRankQuestion[];
  onSaveOverride: (
    rowKey: string,
    override: { modelName: string; dimensions: Dimensions3D; uprightOnly: boolean },
  ) => void;
  onResetOverride: (rowKey: string) => void;
  onCopyShareLink: () => void;
  categoryHint?: string;
}

const BIG_STAMP: Record<EvaluatedRow['fit']['verdict'], { label: string; className: string }> = {
  ok: {
    label: '여유',
    className: 'text-[#1B5E3C] border-[#1B5E3C] bg-[#1B5E3C]/[0.04]',
  },
  tight: {
    label: '빠듯함',
    className: 'text-[#A35B0E] border-[#A35B0E] bg-[#A35B0E]/[0.05]',
  },
  no: {
    label: '불가',
    className: 'text-[#A62E22] border-[#A62E22] bg-[#A62E22]/[0.05]',
  },
  unknown: {
    label: '치수 입력',
    className: 'text-[#63615A] border-[#63615A] bg-[#FAF9F5]',
  },
};

export function Step3ResultPanel({
  row,
  space,
  clearanceCm,
  questions,
  onSaveOverride,
  onResetOverride,
  onCopyShareLink,
  categoryHint = '',
}: Step3ResultPanelProps) {
  const [showTable, setShowTable] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [poseMode, setPoseMode] = useState<PoseMode>('best');
  const [rotated90, setRotated90] = useState(false);

  const [editModel, setEditModel] = useState('');
  const [editW, setEditW] = useState('');
  const [editD, setEditD] = useState('');
  const [editH, setEditH] = useState('');
  const [editUpright, setEditUpright] = useState(false);
  const [formError, setFormError] = useState('');

  const [entityDetail, setEntityDetail] = useState<GenRankEntityDetail | null>(null);
  const [entityError, setEntityError] = useState<ApiErrorInfo | null>(null);
  const [entityLoading, setEntityLoading] = useState(false);

  useEffect(() => {
    setPoseMode('best');
    setRotated90(false);
  }, [row?.rowKey]);

  useEffect(() => {
    if (!row) return;
    setEditModel(row.modelName === '치수 미등록' ? '' : row.modelName);
    setEditW(row.dimensions ? String(row.dimensions.width) : '');
    setEditD(row.dimensions ? String(row.dimensions.depth) : '');
    setEditH(row.dimensions ? String(row.dimensions.height) : '');
    setEditUpright(row.defaultUprightOnly);
    setFormError('');
    setShowEditor(!row.dimensions);
  }, [row?.rowKey, row?.dimensions?.width, row?.dimensions?.depth, row?.dimensions?.height, row?.modelName, row?.defaultUprightOnly]);

  useEffect(() => {
    if (!row || !row.isGenRank || !row.entityId || row.entityId.startsWith('row-')) {
      setEntityDetail(null);
      setEntityError(null);
      return;
    }
    if (entityDetail && entityDetail.id === row.entityId) return;

    let cancelled = false;
    setEntityLoading(true);
    setEntityError(null);
    fetchGenRankEntity(row.entityId).then((res) => {
      if (cancelled) return;
      setEntityLoading(false);
      if (res.ok) setEntityDetail(res.data);
      else setEntityError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [row?.entityId, row?.isGenRank]);

  if (!row) {
    return (
      <section
        id="step-3-result"
        className="border border-dashed border-[#D9D5CA] bg-[#FFFFFF] p-6 text-center space-y-1.5 scroll-mt-16"
      >
        <div className="inline-flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-2 py-0.5">
            STEP 3
          </span>
          <span className="text-[14px] font-bold text-[#1A1A18]">들어갈까요? 확인</span>
        </div>
        <p className="text-[13px] text-[#63615A] break-keep">
          위 STEP 2에서 물건을 고르면 판정 스탬프와 입체 투시(3D)·단면 도면이 여기에 바로 표시됩니다.
        </p>
      </section>
    );
  }

  const activeOrientation = resolvePoseOrientation(row.fit, poseMode, rotated90);
  const isCustomPose = poseMode !== 'best' || rotated90;
  const displayVerdict = activeOrientation ? activeOrientation.verdict : row.fit.verdict;
  const stamp = BIG_STAMP[displayVerdict];
  const marginValue = activeOrientation ? activeOrientation.minMargin : row.fit.best?.minMargin;
  const limitingAxis = activeOrientation ? activeOrientation.limitingFactor : row.fit.best?.limitingFactor;
  const marginColor =
    displayVerdict === 'ok'
      ? 'text-[#1B5E3C]'
      : displayVerdict === 'tight'
        ? 'text-[#A35B0E]'
        : displayVerdict === 'no'
          ? 'text-[#A62E22]'
          : 'text-[#63615A]';

  const bestSummary = describeFitResult(row.fit);
  const summarySentence =
    isCustomPose && activeOrientation
      ? activeOrientation.verdict === 'no'
        ? `선택한 배치(${activeOrientation.label})에서는 ${withSubjectParticle(activeOrientation.limitingFactor)} ${formatCm(Math.abs(activeOrientation.minMargin))} 모자랍니다.${
            row.fit.verdict === 'ok' || row.fit.verdict === 'tight'
              ? ' (최적 배치 기준으로는 들어갑니다.)'
              : ''
          }`
        : `선택한 배치(${activeOrientation.label})로 가장 좁은 축 여유가 ${formatCm(activeOrientation.minMargin, true)}입니다.${
            !activeOrientation.allowed ? ' (세움 고정 규칙상 실제 판정에서는 제외됩니다.)' : ''
          }`
      : bestSummary;
  const productDisplay = row.modelName !== '치수 미등록' ? row.modelName : row.brand;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(editW);
    const d = Number(editD);
    const h = Number(editH);
    if (!Number.isFinite(w) || !Number.isFinite(d) || !Number.isFinite(h) || w <= 0 || d <= 0 || h <= 0) {
      setFormError('가로 · 깊이 · 높이에 0보다 큰 cm 수치를 입력해 주세요.');
      return;
    }
    setFormError('');
    onSaveOverride(row.rowKey, {
      modelName: editModel.trim() || '직접 입력 치수',
      dimensions: { width: w, depth: d, height: h },
      uprightOnly: editUpright,
    });
  };

  return (
    <section
      id="step-3-result"
      className="border border-[#1A1A18] bg-[#FFFFFF] p-4 sm:p-5 space-y-5 scroll-mt-16 min-w-0"
    >
      {/* STEP 3 Header & Selected Item Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#EAE7DF] min-w-0">
        <div className="flex items-start gap-3 min-w-0">
          <ProductThumbnailSvg
            categoryHint={categoryHint}
            label={`${row.brand} ${row.modelName} ${row.measureNote || ''}`}
          />
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] font-semibold text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-1.5 py-0.5 shrink-0">
                STEP 3
              </span>
              {row.isGenRank && (
                <span className="font-mono text-[10px] text-[#63615A] border border-[#D9D5CA] px-1.5 py-0.5 whitespace-nowrap shrink-0">
                  GenRank #{row.rank}
                </span>
              )}
              <span className="text-[11px] text-[#63615A] whitespace-nowrap">
                {row.isUserOverride ? '사용자 입력' : STATUS_LABELS[row.status]}
              </span>
            </div>
            <h2 className="text-[16px] sm:text-[18px] font-bold text-[#1A1A18] break-keep">
              {row.brand}
              {row.modelName !== '치수 미등록' && (
                <span className="ml-1.5 text-[14px] font-normal text-[#63615A]">
                  {row.modelName}
                </span>
              )}
            </h2>
            <p className="text-[12px] text-[#63615A] font-mono tabular-nums break-keep">
              {row.dimensions ? formatDims3D(row.dimensions) : '치수 미등록 (직접 입력해 확인)'}
              {' · '}
              <span className="font-sans">{space.name} 기준</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCopyShareLink}
          className="inline-flex items-center gap-1.5 h-9 px-3 border border-[#D9D5CA] bg-[#FFFFFF] text-[12px] text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer whitespace-nowrap self-start sm:self-auto rounded-[2px] shrink-0"
        >
          <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          링크 복사
        </button>
      </div>

      {/* BIG Verdict Stamp + One-Line Summary Conclusion */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
        <div
          style={{ letterSpacing: '0.1em', textIndent: '0.1em' }}
          className={`inline-flex items-center justify-center border-2 px-5 py-3 text-[20px] sm:text-[22px] font-bold leading-none whitespace-nowrap shrink-0 self-start rounded-none ${stamp.className}`}
        >
          {stamp.label}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18] leading-snug break-keep">
            {summarySentence}
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[#63615A]">
            {marginValue !== undefined && limitingAxis && (
              <span className={`font-mono tabular-nums font-semibold ${marginColor}`}>
                최소 여유 {formatCm(marginValue, true)} ({limitingAxis})
              </span>
            )}
            {isCustomPose && (
              <span className="font-mono text-[11px] text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-1.5 py-0.5 whitespace-nowrap">
                현재 보기: {describePoseLabel(poseMode, rotated90)}
              </span>
            )}
            <span className="break-keep">출처: {row.source}</span>
            {row.sourceUrl && (
              <a
                href={row.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-[#1A1A18] whitespace-nowrap"
              >
                원문 보기
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Inline Dimension Input Form (open immediately when unregistered) */}
      {(showEditor || !row.dimensions) && (
        <form onSubmit={handleSave} className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12px] font-bold text-[#1A1A18]">
              {row.dimensions ? '제품 치수 직접 수정 (이 브라우저에 저장)' : '치수 직접 입력 (가로 · 깊이 · 높이 cm)'}
            </div>
            {row.isUserOverride && (
              <button
                type="button"
                onClick={() => onResetOverride(row.rowKey)}
                className="inline-flex items-center gap-1 text-[11px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                기본 치수로 복원
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1 min-w-0">
              <span className="text-[11px] text-[#63615A] block truncate">가로 W (cm)</span>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={editW}
                onChange={(e) => setEditW(e.target.value)}
                placeholder="52"
                className="w-full h-10 px-2.5 border border-[#D9D5CA] font-mono tabular-nums text-[13px] text-[#1A1A18] bg-[#FFFFFF] rounded-[2px] focus:border-[#1A1A18]"
              />
            </label>
            <label className="space-y-1 min-w-0">
              <span className="text-[11px] text-[#63615A] block truncate">깊이 D (cm)</span>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={editD}
                onChange={(e) => setEditD(e.target.value)}
                placeholder="36"
                className="w-full h-10 px-2.5 border border-[#D9D5CA] font-mono tabular-nums text-[13px] text-[#1A1A18] bg-[#FFFFFF] rounded-[2px] focus:border-[#1A1A18]"
              />
            </label>
            <label className="space-y-1 min-w-0">
              <span className="text-[11px] text-[#63615A] block truncate">높이 H (cm)</span>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={editH}
                onChange={(e) => setEditH(e.target.value)}
                placeholder="90"
                className="w-full h-10 px-2.5 border border-[#D9D5CA] font-mono tabular-nums text-[13px] text-[#1A1A18] bg-[#FFFFFF] rounded-[2px] focus:border-[#1A1A18]"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              type="text"
              value={editModel}
              onChange={(e) => setEditModel(e.target.value)}
              placeholder="모델명 (선택)"
              className="flex-1 min-w-0 h-10 px-2.5 border border-[#D9D5CA] text-[13px] text-[#1A1A18] bg-[#FFFFFF] rounded-[2px] focus:border-[#1A1A18]"
            />
            <label className="inline-flex items-center gap-2 text-[12px] text-[#1A1A18] cursor-pointer whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={editUpright}
                onChange={(e) => setEditUpright(e.target.checked)}
                className="w-4 h-4 accent-[#1A1A18]"
              />
              세움 고정
            </label>
            <button
              type="submit"
              className="h-10 px-4 bg-[#1A1A18] text-[#FFFFFF] text-[12px] font-medium hover:bg-[#33332F] cursor-pointer rounded-[2px] whitespace-nowrap shrink-0"
            >
              치수 적용해 판정
            </button>
          </div>

          {formError && <p className="text-[12px] text-[#A62E22]">{formError}</p>}
        </form>
      )}

      {/* Isometric 3D Viewer + 2D Blueprints A & B (synchronized pose state) */}
      {activeOrientation && (
        <div className="space-y-3">
          <IsometricFitSvg
            space={space}
            evaluation={row.fit}
            clearanceCm={clearanceCm}
            productLabel={productDisplay}
            poseMode={poseMode}
            rotated90={rotated90}
            onPoseModeChange={setPoseMode}
            onRotated90Change={setRotated90}
          />
          <FitBlueprintSvg
            space={space}
            orientation={activeOrientation}
            clearanceCm={clearanceCm}
            productLabel={productDisplay}
          />
        </div>
      )}

      {/* Secondary Action Toggles: 치수 수정 / 6방향 회전표 */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {row.dimensions && (
          <button
            type="button"
            onClick={() => setShowEditor((prev) => !prev)}
            className="inline-flex items-center gap-1 h-9 px-3 border border-[#D9D5CA] bg-[#FFFFFF] text-[12px] text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px]"
          >
            {showEditor ? '치수 입력창 닫기' : '이 제품 치수 수정'}
          </button>
        )}
        {row.fit.orientations.length > 0 && (
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            className="inline-flex items-center gap-1 h-9 px-3 border border-[#D9D5CA] bg-[#FFFFFF] text-[12px] text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px]"
          >
            6방향 회전표 {showTable ? '접기' : '보기'}
            {showTable ? (
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Collapsible 6-Orientation Table */}
      {showTable && row.fit.orientations.length > 0 && (
        <div className="overflow-x-auto border-t border-b border-[#D9D5CA] max-w-full">
          <table className="w-full text-[12px] border-collapse min-w-[520px]">
            <thead>
              <tr className="border-b border-[#D9D5CA] text-[#63615A] text-left">
                <th className="py-2 pr-3 font-medium">방향</th>
                <th className="py-2 px-2 font-medium">배치 치수 (W × D × H)</th>
                <th className="py-2 px-2 font-medium text-right">내부 여유</th>
                <th className="py-2 px-2 font-medium text-right">입구 여유</th>
                <th className="py-2 px-2 font-medium">가장 좁은 축</th>
                <th className="py-2 pl-2 font-medium text-right">판정</th>
              </tr>
            </thead>
            <tbody>
              {row.fit.orientations.map((o) => {
                const isBest = row.fit.best?.id === o.id;
                const isActive = activeOrientation?.id === o.id;
                return (
                  <tr
                    key={o.id}
                    className={`border-b border-[#EAE7DF] last:border-b-0 ${
                      !o.allowed ? 'opacity-45' : isActive ? 'bg-[#F4F2EC]' : isBest ? 'bg-[#FAF9F5]' : ''
                    }`}
                  >
                    <td className="py-2.5 pr-3 text-[#1A1A18] font-medium whitespace-nowrap">
                      {o.label}
                      {isActive && <span className="ml-1.5 text-[10px] font-mono text-[#1A1A18]">[현재]</span>}
                      {isBest && !isActive && <span className="ml-1.5 text-[10px] font-mono text-[#1B5E3C]">[최적]</span>}
                      {!o.allowed && <span className="ml-1.5 text-[10px] text-[#63615A]">[제외]</span>}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-[#63615A] whitespace-nowrap">
                      {formatDims3D(o.mapped)}
                    </td>
                    <td className={`py-2.5 px-2 font-mono tabular-nums text-right whitespace-nowrap ${o.minInteriorMargin < 0 ? 'text-[#A62E22]' : 'text-[#1A1A18]'}`}>
                      {formatCm(o.minInteriorMargin, true)}
                    </td>
                    <td className={`py-2.5 px-2 font-mono tabular-nums text-right whitespace-nowrap ${o.minOpeningMargin < 0 ? 'text-[#A62E22]' : 'text-[#1A1A18]'}`}>
                      {formatCm(o.minOpeningMargin, true)}
                    </td>
                    <td className="py-2.5 px-2 text-[#63615A] whitespace-nowrap">{o.limitingFactor}</td>
                    <td className="py-2.5 pl-2 text-right">
                      <VerdictTag verdict={o.verdict} compact />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* GenRank Entity & Source Attribution */}
      {row.isGenRank && (
        <div className="pt-3 border-t border-[#EAE7DF] space-y-2.5 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#1A1A18]">GenRank 추천 지수 참고 정보</span>
            <a
              href={entityDetail?.genrankUrl || row.genrankUrl || GENRANK_PUBLIC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap"
            >
              출처: GenRank.com
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
          {entityLoading && <p className="text-[#63615A]">언급 정보를 불러오는 중입니다.</p>}
          {entityError && <p className="text-[#63615A]">{entityError.message}</p>}
          {entityDetail && (
            <div className="space-y-2">
              {entityDetail.summary && <p className="text-[#63615A] leading-relaxed break-keep">{entityDetail.summary}</p>}
              {entityDetail.aiBreakdown.length > 0 && (
                <div className="border-t border-[#EAE7DF] divide-y divide-[#EAE7DF]">
                  {entityDetail.aiBreakdown.map((item) => (
                    <div key={item.label} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="text-[#63615A] min-w-0 truncate">{item.label}</span>
                      <span className="font-mono tabular-nums text-[#1A1A18] font-medium shrink-0">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {questions.length > 0 && (
            <div className="pt-2 border-t border-[#EAE7DF] space-y-1">
              <div className="font-medium text-[#1A1A18]">관련 측정 질문</div>
              {questions.slice(0, 4).map((q) => (
                <div key={q.id} className="py-1 border-b border-[#F4F2EC] text-[#63615A] break-keep">
                  {q.text}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
