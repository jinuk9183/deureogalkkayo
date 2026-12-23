import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Link2, RotateCcw } from 'lucide-react';
import { STATUS_LABELS } from '../data/dimensions.ts';
import { describeFitResult, formatCm, formatDims3D } from '../lib/fitEngine.ts';
import { fetchGenRankEntity, GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import type {
  ApiErrorInfo,
  Dimensions3D,
  EvaluatedRow,
  GenRankEntityDetail,
  GenRankQuestion,
  OrientationCheck,
  SpacePreset,
} from '../types/fit.ts';
import { FitBlueprintSvg } from './FitBlueprintSvg.tsx';
import {
  IsometricFitSvg,
  resolvePoseOrientation,
  type PoseMode,
} from './IsometricFitSvg.tsx';
import { VerdictTag } from './VerdictTag.tsx';

const GAUGE_SCALE_MAX = 130; // Bar track represents 0–130% so overflow visually extends past the 100% line
const GAUGE_TICK_100_PCT = (100 / GAUGE_SCALE_MAX) * 100;

function computeWorstUtilizationPct(
  best: OrientationCheck,
  space: SpacePreset,
  clearanceCm: number,
): number {
  const axes: Array<[number, number]> = [
    [best.mapped.width, space.interior.width - clearanceCm],
    [best.mapped.depth, space.interior.depth - clearanceCm],
    [best.mapped.height, space.interior.height - clearanceCm],
    [best.mapped.width, space.opening.width - clearanceCm],
    [best.mapped.height, space.opening.height - clearanceCm],
  ];
  if (space.secondaryOpening) {
    axes.push(
      [best.mapped.width, space.secondaryOpening.width - clearanceCm],
      [best.mapped.height, space.secondaryOpening.height - clearanceCm],
    );
  }
  let maxPct = 0;
  for (const [prod, avail] of axes) {
    if (avail <= 0) return GAUGE_SCALE_MAX;
    const pct = (prod / avail) * 100;
    if (pct > maxPct) maxPct = pct;
  }
  return Math.round(maxPct);
}

interface ResultRowAccordionProps {
  displayIndex: number;
  row: EvaluatedRow;
  space: SpacePreset;
  clearanceCm: number;
  questions: GenRankQuestion[];
  expanded: boolean;
  onToggle: () => void;
  onSaveOverride: (
    rowKey: string,
    override: { modelName: string; dimensions: Dimensions3D; uprightOnly: boolean },
  ) => void;
  onResetOverride: (rowKey: string) => void;
  onCopyShareLink: () => void;
}

export function ResultRowAccordion({
  displayIndex,
  row,
  space,
  clearanceCm,
  questions,
  expanded,
  onToggle,
  onSaveOverride,
  onResetOverride,
  onCopyShareLink,
}: ResultRowAccordionProps) {
  const [editModel, setEditModel] = useState(row.modelName === '치수 미등록' ? '' : row.modelName);
  const [editW, setEditW] = useState(row.dimensions ? String(row.dimensions.width) : '');
  const [editD, setEditD] = useState(row.dimensions ? String(row.dimensions.depth) : '');
  const [editH, setEditH] = useState(row.dimensions ? String(row.dimensions.height) : '');
  const [editUpright, setEditUpright] = useState(row.defaultUprightOnly);
  const [formError, setFormError] = useState('');
  const [poseMode, setPoseMode] = useState<PoseMode>('best');
  const [rotated90, setRotated90] = useState(false);

  const [entityDetail, setEntityDetail] = useState<GenRankEntityDetail | null>(null);
  const [entityError, setEntityError] = useState<ApiErrorInfo | null>(null);
  const [entityLoading, setEntityLoading] = useState(false);

  useEffect(() => {
    setEditModel(row.modelName === '치수 미등록' ? '' : row.modelName);
    setEditW(row.dimensions ? String(row.dimensions.width) : '');
    setEditD(row.dimensions ? String(row.dimensions.depth) : '');
    setEditH(row.dimensions ? String(row.dimensions.height) : '');
    setEditUpright(row.defaultUprightOnly);
    setFormError('');
    setPoseMode('best');
    setRotated90(false);
  }, [row.rowKey, row.modelName, row.dimensions, row.defaultUprightOnly]);

  useEffect(() => {
    if (!expanded || !row.isGenRank || !row.entityId || row.entityId.startsWith('row-')) {
      return;
    }
    if (entityDetail && entityDetail.id === row.entityId) return;

    let cancelled = false;
    setEntityLoading(true);
    setEntityError(null);

    fetchGenRankEntity(row.entityId).then((res) => {
      if (cancelled) return;
      setEntityLoading(false);
      if (res.ok) {
        setEntityDetail(res.data);
      } else {
        setEntityError(res.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [expanded, row.isGenRank, row.entityId, entityDetail]);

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
      modelName: editModel.trim() || '사용자 입력 모델',
      dimensions: { width: w, depth: d, height: h },
      uprightOnly: editUpright,
    });
  };

  const marginValue = row.fit.best?.minMargin;
  const marginColor =
    row.fit.verdict === 'ok'
      ? 'text-[#1B5E3C]'
      : row.fit.verdict === 'tight'
        ? 'text-[#A35B0E]'
        : row.fit.verdict === 'no'
          ? 'text-[#A62E22]'
          : 'text-[#63615A]';
  const gaugeFillColor =
    row.fit.verdict === 'ok'
      ? 'bg-[#1B5E3C]'
      : row.fit.verdict === 'tight'
        ? 'bg-[#A35B0E]'
        : 'bg-[#A62E22]';
  const utilizationPct = row.fit.best
    ? computeWorstUtilizationPct(row.fit.best, space, clearanceCm)
    : null;
  const gaugeBarWidthPct =
    utilizationPct !== null
      ? Math.min(100, Math.max(2, (utilizationPct / GAUGE_SCALE_MAX) * 100))
      : 0;

  const summarySentence = describeFitResult(row.fit);

  return (
    <div className={`border-t border-[#D9D5CA] ${expanded ? 'bg-[#FFFFFF]' : 'bg-transparent hover:bg-[#FFFFFF]/70'} transition-colors`}>
      {/* Collapsed / Trigger Row */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full text-left py-4 px-2 sm:px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
      >
        <div className="flex items-start gap-3 sm:gap-5 min-w-0">
          {/* Index & Origin Rank */}
          <div className="w-11 shrink-0 pt-0.5">
            <div className="font-mono tabular-nums text-base font-semibold leading-none text-[#1A1A18]">
              {String(displayIndex).padStart(2, '0')}
            </div>
            <div className="font-mono tabular-nums text-[10px] text-[#63615A] mt-1 whitespace-nowrap">
              {row.isGenRank ? `AI #${row.rank}` : '참고'}
            </div>
          </div>

          {/* Brand, Model & Engineering Line */}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[15px] font-bold text-[#1A1A18]">{row.brand}</span>
              <span className="text-[13px] font-normal text-[#63615A]">{row.modelName}</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#63615A]">
              {row.dimensions ? (
                <span className="font-mono tabular-nums text-[#1A1A18]">
                  {formatDims3D(row.dimensions)}
                </span>
              ) : (
                <span>치수 미등록 (직접 입력 가능)</span>
              )}
              <span aria-hidden="true">·</span>
              <span>{row.isUserOverride ? '사용자 실측' : STATUS_LABELS[row.status]}</span>
              {row.weekStart && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{row.weekStart}</span>
                </>
              )}
            </div>

            <p className="text-[12px] text-[#63615A] leading-snug pt-0.5">
              {summarySentence}
            </p>

            {/* Mini horizontal space gauge bar with 100% reference line */}
            {utilizationPct !== null && (
              <div className="pt-1.5 flex items-center gap-2.5 max-w-[260px]" aria-label={`최소 여유 축 점유율 ${utilizationPct}%`}>
                <div className="relative flex-1 h-[5px] bg-[#EAE7DF] border border-[#D9D5CA]">
                  <div
                    className={`absolute inset-y-0 left-0 ${gaugeFillColor} transition-[width] duration-200`}
                    style={{ width: `${gaugeBarWidthPct.toFixed(1)}%` }}
                  />
                  {/* 100% limit reference tick */}
                  <span
                    className="absolute -top-[2px] -bottom-[2px] w-px bg-[#1A1A18]"
                    style={{ left: `${GAUGE_TICK_100_PCT.toFixed(2)}%` }}
                    aria-hidden="true"
                  />
                </div>
                <span className={`font-mono tabular-nums text-[10px] leading-none whitespace-nowrap ${utilizationPct > 100 ? 'text-[#A62E22] font-semibold' : 'text-[#63615A]'}`}>
                  {utilizationPct}%
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Alignment: Margin + Stamp + Expand Chevron */}
        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0 pl-14 sm:pl-0">
          <div className="text-left sm:text-right min-w-[84px]">
            <div className={`font-mono tabular-nums text-[14px] font-semibold leading-tight ${marginColor}`}>
              {marginValue !== undefined ? formatCm(marginValue, true) : '—'}
            </div>
            <div className="text-[10px] text-[#63615A] mt-0.5 truncate max-w-[100px]">
              {row.fit.best ? row.fit.best.limitingFactor : '미입력'}
            </div>
          </div>

          <VerdictTag verdict={row.fit.verdict} />

          <span className="inline-flex items-center justify-center w-6 h-6 text-[#63615A] shrink-0">
            {expanded ? (
              <ChevronUp className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            )}
          </span>
        </div>
      </button>

      {/* Expanded Inline Accordion Sheet */}
      {expanded && (
        <div className="border-t border-[#EAE7DF] bg-[#FFFFFF] px-3 sm:px-6 py-5 space-y-5">
          {/* Manual Verdict Sentence & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[#EAE7DF]">
            <div className="space-y-0.5">
              <p className="text-[13px] font-medium text-[#1A1A18] leading-relaxed">
                {summarySentence}
              </p>
              <p className="text-[11px] text-[#63615A]">
                기준 출처: {row.source}
                {row.sourceUrl && (
                  <>
                    {' '}
                    <a
                      href={row.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-2 hover:text-[#1A1A18]"
                    >
                      원문 보기
                    </a>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onCopyShareLink}
              className="inline-flex items-center gap-1.5 h-9 px-3 border border-[#D9D5CA] text-xs text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer whitespace-nowrap self-start sm:self-auto rounded-[2px]"
            >
              <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              링크 복사
            </button>
          </div>

          {/* Isometric 3D Viewer + 1px True-Scale 2D SVG Blueprints */}
          {(() => {
            const activeOrientation = resolvePoseOrientation(row.fit, poseMode, rotated90);
            return activeOrientation ? (
              <div className="space-y-3">
                <IsometricFitSvg
                  space={space}
                  evaluation={row.fit}
                  clearanceCm={clearanceCm}
                  productLabel={row.modelName !== '치수 미등록' ? row.modelName : row.brand}
                  poseMode={poseMode}
                  rotated90={rotated90}
                  onPoseModeChange={setPoseMode}
                  onRotated90Change={setRotated90}
                />
                <FitBlueprintSvg
                  space={space}
                  orientation={activeOrientation}
                  clearanceCm={clearanceCm}
                  productLabel={row.modelName !== '치수 미등록' ? row.modelName : row.brand}
                />
              </div>
            ) : (
              <div className="border border-dashed border-[#D9D5CA] bg-[#F4F2EC] p-5 text-center text-[13px] text-[#63615A]">
                아래 입력란에 구매할 모델의 가로 · 깊이 · 높이(cm)를 넣으면 실제 비율 도면과 6방향 회전표가 펼쳐집니다.
              </div>
            );
          })()}

          {/* 6-Orientation Specification Table */}
          {row.fit.orientations.length > 0 && (
            <div className="space-y-2">
              <div className="text-[12px] font-bold text-[#1A1A18]">
                6방향 회전 · 개구부 계산표 (여유 간격 {formatCm(clearanceCm)} 차감)
              </div>
              <div className="overflow-x-auto border-t border-b border-[#D9D5CA]">
                <table className="w-full text-[12px] border-collapse min-w-[540px]">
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
                      return (
                        <tr
                          key={o.id}
                          className={`border-b border-[#EAE7DF] last:border-b-0 ${
                            !o.allowed ? 'opacity-45' : isBest ? 'bg-[#F4F2EC]/70' : ''
                          }`}
                        >
                          <td className="py-2.5 pr-3 text-[#1A1A18] font-medium whitespace-nowrap">
                            {o.label}
                            {isBest && (
                              <span className="ml-1.5 text-[10px] font-mono text-[#1B5E3C]">[선택]</span>
                            )}
                            {!o.allowed && (
                              <span className="ml-1.5 text-[10px] text-[#63615A]">[제외]</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 font-mono tabular-nums text-[#63615A] whitespace-nowrap">
                            {formatDims3D(o.mapped)}
                          </td>
                          <td
                            className={`py-2.5 px-2 font-mono tabular-nums text-right whitespace-nowrap ${
                              o.minInteriorMargin < 0 ? 'text-[#A62E22]' : 'text-[#1A1A18]'
                            }`}
                          >
                            {formatCm(o.minInteriorMargin, true)}
                          </td>
                          <td
                            className={`py-2.5 px-2 font-mono tabular-nums text-right whitespace-nowrap ${
                              o.minOpeningMargin < 0 ? 'text-[#A62E22]' : 'text-[#1A1A18]'
                            }`}
                          >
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
            </div>
          )}

          {/* Inline Dimension Edit Form */}
          <form onSubmit={handleSave} className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] font-bold text-[#1A1A18]">
                제품 치수 직접 수정 (이 브라우저에만 저장)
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

            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
              <label className="col-span-2 sm:col-span-4 space-y-1">
                <span className="text-[11px] text-[#63615A]">모델명</span>
                <input
                  type="text"
                  value={editModel}
                  onChange={(e) => setEditModel(e.target.value)}
                  placeholder="예: 시트 장착 폴딩 기준"
                  className="w-full h-10 px-2.5 border border-[#D9D5CA] text-[13px] text-[#1A1A18] bg-[#FFFFFF] rounded-[2px] focus:border-[#1A1A18]"
                />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="text-[11px] text-[#63615A]">가로 W (cm)</span>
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
              <label className="sm:col-span-2 space-y-1">
                <span className="text-[11px] text-[#63615A]">깊이 D (cm)</span>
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
              <label className="sm:col-span-2 space-y-1">
                <span className="text-[11px] text-[#63615A]">높이 H (cm)</span>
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
              <div className="col-span-2 sm:col-span-2">
                <button
                  type="submit"
                  className="w-full h-10 bg-[#1A1A18] text-[#FFFFFF] text-xs font-medium hover:bg-[#33332F] cursor-pointer rounded-[2px]"
                >
                  적용
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-[12px] text-[#1A1A18] cursor-pointer">
              <input
                type="checkbox"
                checked={editUpright}
                onChange={(e) => setEditUpright(e.target.checked)}
                className="w-4 h-4 accent-[#1A1A18]"
              />
              이 제품은 세워서 운반 필수 (높이 축 고정)
            </label>

            {formError && <p className="text-[12px] text-[#A62E22]">{formError}</p>}
          </form>

          {/* GenRank Entity & Questions Section */}
          {row.isGenRank && (
            <div className="pt-4 border-t border-[#EAE7DF] space-y-3 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#1A1A18]">GenRank AI 언급 현황</span>
                <a
                  href={entityDetail?.genrankUrl || row.genrankUrl || GENRANK_PUBLIC_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2"
                >
                  출처: GenRank.com
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </a>
              </div>

              {entityLoading && <p className="text-[#63615A]">브랜드 언급 정보를 불러오는 중입니다.</p>}
              {entityError && <p className="text-[#63615A]">{entityError.message}</p>}

              {entityDetail && (
                <div className="space-y-2.5">
                  {entityDetail.summary && (
                    <p className="text-[#63615A] leading-relaxed">{entityDetail.summary}</p>
                  )}
                  {entityDetail.aiBreakdown.length > 0 && (
                    <div className="border-t border-[#EAE7DF] divide-y divide-[#EAE7DF]">
                      {entityDetail.aiBreakdown.map((item) => (
                        <div key={item.label} className="flex items-center justify-between py-1.5">
                          <span className="text-[#63615A]">{item.label}</span>
                          <span className="font-mono tabular-nums text-[#1A1A18] font-medium">
                            {item.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {entityDetail.citations.length > 0 && (
                    <div className="space-y-1">
                      <div className="font-medium text-[#1A1A18]">참고 출처 URL</div>
                      <ul className="space-y-1">
                        {entityDetail.citations.map((c) => (
                          <li key={c.url}>
                            <a
                              href={c.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 break-all"
                            >
                              {c.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {questions.length > 0 && (
                <div className="pt-2 border-t border-[#EAE7DF] space-y-1">
                  <div className="font-medium text-[#1A1A18]">관련 측정 질문</div>
                  {questions.slice(0, 5).map((q) => (
                    <div key={q.id} className="py-1 border-b border-[#F4F2EC] text-[#63615A]">
                      {q.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
