import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Bookmark,
  BookmarkCheck,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  ExternalLink,
  Link2,
  RotateCcw,
} from 'lucide-react';
import { STATUS_LABELS } from '../data/dimensions.ts';
import {
  describeFitResult,
  formatCm,
  formatDims3D,
  withSubjectParticle,
} from '../lib/fitEngine.ts';
import { fetchGenRankEntity, GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import type { GraphPassingAlternative } from '../lib/genrankInsightsV2.ts';
import { buildMeasurementIcs, type NextMeasurementSchedule } from '../lib/realFindings.ts';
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
  alternativeRow: EvaluatedRow | null;
  space: SpacePreset;
  clearanceCm: number;
  questions: GenRankQuestion[];
  weekStart: string | null;
  onSelectAlternative: (rowKey: string) => void;
  onSaveOverride: (
    rowKey: string,
    override: { modelName: string; dimensions: Dimensions3D; uprightOnly: boolean },
  ) => void;
  onResetOverride: (rowKey: string) => void;
  onCopyShareLink: () => void;
  onActionToast: (message: string) => void;
  categoryHint?: string;
  nextSchedule: NextMeasurementSchedule;
  isCandidateSaved: boolean;
  onToggleCandidate: (row: EvaluatedRow) => void;
  graphAlternatives?: GraphPassingAlternative[];
  allowLiveEntityFetch?: boolean;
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

function renderSvgToImage(svgEl: SVGSVGElement): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const vb = svgEl.getAttribute('viewBox')?.split(/\s+/).map(Number) || [0, 0, 408, 304];
    clone.setAttribute('width', String(vb[2] || 408));
    clone.setAttribute('height', String(vb[3] || 304));
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export function Step3ResultPanel({
  row,
  alternativeRow,
  space,
  clearanceCm,
  questions,
  weekStart,
  onSelectAlternative,
  onSaveOverride,
  onResetOverride,
  onCopyShareLink,
  onActionToast,
  categoryHint = '',
  nextSchedule,
  isCandidateSaved,
  onToggleCandidate,
  graphAlternatives = [],
  allowLiveEntityFetch = false,
}: Step3ResultPanelProps) {
  const blueprintWrapRef = useRef<HTMLDivElement>(null);
  const [showTable, setShowTable] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [poseMode, setPoseMode] = useState<PoseMode>('best');
  const [rotated90, setRotated90] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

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
  }, [
    row?.rowKey,
    row?.dimensions?.width,
    row?.dimensions?.depth,
    row?.dimensions?.height,
    row?.modelName,
    row?.defaultUprightOnly,
  ]);

  useEffect(() => {
    if (
      !allowLiveEntityFetch ||
      !row ||
      !row.isGenRank ||
      !row.entityId ||
      row.entityId.startsWith('row-')
    ) {
      setEntityDetail(null);
      setEntityError(null);
      setEntityLoading(false);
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
  }, [allowLiveEntityFetch, row?.entityId, row?.isGenRank]);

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
          위에서 차종과 제품을 고르면 판정 스탬프와 입체 투시(3D)·단면 도면이 여기에 바로 표시됩니다.
        </p>
      </section>
    );
  }

  const activeOrientation = resolvePoseOrientation(row.fit, poseMode, rotated90);
  const isCustomPose = poseMode !== 'best' || rotated90;
  const displayVerdict = activeOrientation ? activeOrientation.verdict : row.fit.verdict;
  const stamp = BIG_STAMP[displayVerdict];
  const marginValue = activeOrientation ? activeOrientation.minMargin : row.fit.best?.minMargin;
  const limitingAxis = activeOrientation
    ? activeOrientation.limitingFactor
    : row.fit.best?.limitingFactor;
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
  const effectiveWeek = row.weekStart || weekStart;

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

  const handleExportPng = async () => {
    const wrap = blueprintWrapRef.current;
    if (!wrap) return;
    const frontSvg = wrap.querySelector('svg[data-export-svg="front"]') as SVGSVGElement | null;
    const planSvg = wrap.querySelector('svg[data-export-svg="plan"]') as SVGSVGElement | null;
    if (!frontSvg || !planSvg) return;

    setExportingPng(true);
    try {
      const [frontImg, planImg] = await Promise.all([
        renderSvgToImage(frontSvg),
        renderSvgToImage(planSvg),
      ]);
      const canvas = document.createElement('canvas');
      const W = 1200;
      const H = 630;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Drafting sheet background
      ctx.fillStyle = '#F4F2EC';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#1A1A18';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, W - 40, H - 40);

      // Header text
      ctx.fillStyle = '#1A1A18';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`${space.name} × ${row.brand} ${productDisplay}`, 42, 62);

      ctx.fillStyle = '#63615A';
      ctx.font = '15px monospace';
      const dimText = row.dimensions ? formatDims3D(row.dimensions) : '치수 미등록';
      ctx.fillText(
        `판정: ${stamp.label}  |  ${dimText}  |  여유 간격 ${formatCm(clearanceCm)}  |  UNIT: cm`,
        42,
        88,
      );

      // White card panels for Drawing A & B
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(42, 112, 546, 434);
      ctx.fillRect(612, 112, 546, 434);
      ctx.strokeStyle = '#D9D5CA';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(42, 112, 546, 434);
      ctx.strokeRect(612, 112, 546, 434);

      ctx.drawImage(frontImg, 54, 126, 522, 390);
      ctx.drawImage(planImg, 624, 126, 522, 390);

      // Footer Title Block
      ctx.fillStyle = '#63615A';
      ctx.font = '14px sans-serif';
      const footerLeft = effectiveWeek
        ? `측정 주 ${effectiveWeek} (출처: GenRank.com) · 제원: ${row.source}`
        : `출처: GenRank.com · 제원: ${row.source}`;
      ctx.fillText(footerLeft.slice(0, 92), 42, 582);

      ctx.fillStyle = '#1A1A18';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('들어갈까요? (deureogalkkayo.vercel.app)', W - 42, 582);

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      const slug = (row.specId || row.entityId || 'trunk-fit').replace(/[^a-zA-Z0-9_-]/g, '-');
      a.download = `deureogalkkayo-${space.id}-${slug}.png`;
      a.click();
      onActionToast('도면 PNG 파일을 저장했습니다.');
    } catch {
      onActionToast('도면 PNG 저장에 실패했습니다. 다시 시도해 주세요.');
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyChecklist = async () => {
    const lines = [
      `[들어갈까요? 트렁크 실측 체크리스트]`,
      `차종: ${space.name} (${STATUS_LABELS[space.status]})`,
      `- 내부 적재 공간(참고): 폭 ${space.interior.width} × 바닥 ${space.interior.depth} × 높이 ${space.interior.height} cm`,
      `- ${space.openingLabel}(참고): 폭 ${space.opening.width} × 높이 ${space.opening.height} cm`,
      `제품: ${row.brand} ${productDisplay}`,
      `- 제품 치수: ${row.dimensions ? formatDims3D(row.dimensions) : '미등록 (줄자 실측 필요)'}`,
      `- 현재 판정: ${stamp.label} (${marginValue !== undefined && limitingAxis ? `${limitingAxis} ${formatCm(marginValue, true)}` : '치수 확인 전'})`,
      ``,
      `현장 줄자 확인 항목:`,
      `1. 2열 시트를 평소 태우는 위치로 두고 바닥 최단 길이 재기`,
      `2. 테일게이트/트렁크 입구 가장 좁은 곳(고무몰딩 안쪽) 폭·높이 재기`,
      `3. 좌우 휠하우스 사이 최소 폭과 범퍼 턱(로딩 실) 높이 확인하기`,
      `4. 2열 등받이 경사 때문에 위쪽 높이가 줄어드는지 확인하기`,
      `5. 대각선 삽입이 필요한 경우 스크래치 방지 담요 준비하기`,
      ``,
      `출처: GenRank.com (${effectiveWeek ? `측정 주 ${effectiveWeek}` : '실시간 조회'}) · 제조사 제원: ${row.source}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onActionToast('실측 체크리스트를 복사했습니다.');
    } catch {
      onActionToast('클립보드 복사에 실패했습니다.');
    }
  };

  const handleDownloadIcs = () => {
    const shareUrl = `${window.location.origin}/car/${encodeURIComponent(space.id)}${row.specId ? `?item=${encodeURIComponent(row.specId)}` : ''}`;
    const icsContent = buildMeasurementIcs({
      carName: space.name,
      itemName: `${row.brand} ${productDisplay}`,
      verdictLabel: stamp.label,
      schedule: nextSchedule,
      url: shareUrl,
    });
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deureogalkkayo-next-${nextSchedule.compactDate}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onActionToast(`다음 측정 주(${nextSchedule.dateStr}) 캘린더(.ics)를 저장했습니다.`);
  };

  const primaryGraphAlt = graphAlternatives[0] || null;
  const preferredAltRow = primaryGraphAlt ? primaryGraphAlt.row : alternativeRow;
  const showAlternativeCta =
    preferredAltRow &&
    (displayVerdict === 'no' || displayVerdict === 'tight') &&
    preferredAltRow.rowKey !== row.rowKey;

  return (
    <section
      id="step-3-result"
      className="border border-[#1A1A18] bg-[#FFFFFF] p-4 sm:p-5 space-y-4 scroll-mt-16 min-w-0"
    >
      {/* STEP 3 Header & Selected Item Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3.5 border-b border-[#EAE7DF] min-w-0">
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
                <>
                  {' '}
                  <span className="text-[14px] font-normal text-[#63615A]">
                    {row.modelName}
                  </span>
                </>
              )}
            </h2>
            <p className="text-[11.5px] text-[#63615A] font-mono tabular-nums break-keep">
              {row.dimensions ? formatDims3D(row.dimensions) : '치수 미등록 (직접 입력해 확인)'}
              {' · '}
              <span className="font-sans">{space.name} 기준</span>
            </p>
          </div>
        </div>

        <div className="text-[11px] text-[#63615A] font-mono tabular-nums self-start sm:self-center whitespace-nowrap">
          {effectiveWeek ? `측정 주 ${effectiveWeek}` : '제조사·참고 제원'}
        </div>
      </div>

      {/* BIG Verdict Stamp + One-Line Summary Conclusion */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 min-w-0">
        <div
          style={{ letterSpacing: '0.1em', textIndent: '0.1em' }}
          className={`inline-flex items-center justify-center border-2 px-5 py-2.5 text-[20px] sm:text-[22px] font-bold leading-none whitespace-nowrap shrink-0 self-start rounded-none ${stamp.className}`}
        >
          {stamp.label}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18] leading-snug break-keep">
            {summarySentence}
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-[#63615A]">
            {marginValue !== undefined && limitingAxis && (
              <span className={`font-mono tabular-nums font-semibold ${marginColor}`}>
                최소 여유 {formatCm(marginValue, true)} ({limitingAxis})
              </span>
            )}
            {isCustomPose && (
              <span className="font-mono text-[10.5px] text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-1.5 py-0.5 whitespace-nowrap">
                현재 보기: {describePoseLabel(poseMode, rotated90)}
              </span>
            )}
            <span className="break-keep">제조사 치수: {row.source}</span>
            {row.sourceUrl && (
              <a
                href={row.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-[#1A1A18] whitespace-nowrap"
              >
                제조사 원문
              </a>
            )}
            <a
              href={
                row.genrankUrl ||
                `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(row.categoryKey || 'products-baby-strollers')}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-[#1A1A18] whitespace-nowrap"
            >
              출처: GenRank.com
            </a>
          </div>
        </div>
      </div>

      {/* 1-Click Passing Alternative CTA when Tight or No */}
      {showAlternativeCta && preferredAltRow && (
        <div className="border border-[#1B5E3C] bg-[#1B5E3C]/[0.04] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#1B5E3C]">
              <span>
                {primaryGraphAlt ? 'AI 동반 추천 통과 대안' : '같은 카테고리 통과 대안'}
              </span>
              {primaryGraphAlt && (
                <span className="font-mono border border-[#1B5E3C]/60 bg-[#FFFFFF] px-1 py-0.2">
                  동반 언급 {primaryGraphAlt.answers}건
                </span>
              )}
              {preferredAltRow.isGenRank && (
                <span className="font-mono border border-[#1B5E3C]/50 px-1 py-0.2">
                  GenRank #{preferredAltRow.rank}
                </span>
              )}
              {preferredAltRow.fit.best && (
                <span className="font-mono tabular-nums">
                  여유 {formatCm(preferredAltRow.fit.best.minMargin, true)}
                </span>
              )}
            </div>
            <div className="text-[13px] font-bold text-[#1A1A18] break-keep">
              {preferredAltRow.brand} {preferredAltRow.modelName !== '치수 미등록' ? preferredAltRow.modelName : ''}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onSelectAlternative(preferredAltRow.rowKey)}
              className="inline-flex items-center gap-1.5 h-9 px-3 bg-[#1B5E3C] text-[#FFFFFF] text-[12px] font-medium hover:bg-[#154A2F] cursor-pointer rounded-[2px] whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              통과하는 대체 모델로 바꾸기
            </button>
            <a
              href={
                preferredAltRow.genrankUrl ||
                `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(preferredAltRow.categoryKey || 'products-baby-strollers')}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap"
            >
              GenRank.com
            </a>
          </div>
        </div>
      )}

      {/* Post-Verdict Action Buttons: PNG / Share / Checklist + .ics / Compare Tray */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={!activeOrientation || exportingPng}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 border border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] text-[12px] font-medium hover:bg-[#33332F] disabled:opacity-45 cursor-pointer rounded-[2px] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            {exportingPng ? 'PNG 생성 중…' : '도면 PNG 저장'}
          </button>
          <button
            type="button"
            onClick={onCopyShareLink}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 border border-[#D9D5CA] bg-[#FFFFFF] text-[12px] font-medium text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px] whitespace-nowrap"
          >
            <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            결과 공유 링크 복사
          </button>
          <button
            type="button"
            onClick={handleCopyChecklist}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 border border-[#D9D5CA] bg-[#FFFFFF] text-[12px] font-medium text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px] whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            실측 체크리스트 복사
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownloadIcs}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 border border-[#D9D5CA] bg-[#FAF9F5] text-[12px] font-medium text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px] whitespace-nowrap"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-[#63615A]" strokeWidth={1.5} aria-hidden="true" />
            다음 측정 주 알림(.ics) 저장
          </button>
          <button
            type="button"
            onClick={() => onToggleCandidate(row)}
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-3 border text-[12px] font-medium cursor-pointer rounded-[2px] whitespace-nowrap transition-colors ${
              isCandidateSaved
                ? 'border-[#1B5E3C] bg-[#1B5E3C]/[0.06] text-[#1B5E3C]'
                : 'border-[#D9D5CA] bg-[#FAF9F5] text-[#1A1A18] hover:border-[#1A1A18]'
            }`}
          >
            {isCandidateSaved ? (
              <BookmarkCheck className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Bookmark className="w-3.5 h-3.5 text-[#63615A]" strokeWidth={1.5} aria-hidden="true" />
            )}
            {isCandidateSaved ? '비교함 저장됨 (해제)' : '내 후보 비교함 저장'}
          </button>
        </div>
      </div>

      {/* Inline Dimension Input Form */}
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

      {/* Isometric 3D Viewer + 2D CAD Blueprints A & B */}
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
          <div ref={blueprintWrapRef}>
            <FitBlueprintSvg
              space={space}
              orientation={activeOrientation}
              clearanceCm={clearanceCm}
              productLabel={productDisplay}
            />
          </div>
        </div>
      )}

      {/* Secondary Action Toggles */}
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
      {(row.isGenRank || questions.length > 0) && (
        <div className="pt-3 border-t border-[#EAE7DF] space-y-2.5 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#1A1A18]">
              GenRank 추천 지수 참고 정보
              {effectiveWeek && (
                <span className="ml-2 font-mono font-normal text-[11px] text-[#63615A]">
                  측정 주 {effectiveWeek}
                </span>
              )}
            </span>
            <a
              href={
                entityDetail?.genrankUrl ||
                row.genrankUrl ||
                `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(row.categoryKey || 'products-baby-strollers')}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap"
            >
              출처: GenRank.com
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
          {row.isGenRank && entityLoading && <p className="text-[#63615A]">언급 정보를 불러오는 중입니다.</p>}
          {row.isGenRank && entityError && <p className="text-[#63615A]">{entityError.message}</p>}
          {entityDetail && (
            <div className="space-y-2">
              {entityDetail.summary && (
                <p className="text-[#63615A] leading-relaxed break-keep">{entityDetail.summary}</p>
              )}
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
              <div className="font-medium text-[#1A1A18]">관련 측정 질문 (출처: GenRank.com)</div>
              {questions.slice(0, 4).map((q) => (
                <div key={q.id} className="py-1 border-b border-[#F4F2EC] flex items-center justify-between gap-2">
                  <span className="text-[#63615A] break-keep min-w-0">{q.text}</span>
                  <a
                    href={q.genrankUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-[#1A1A18] underline underline-offset-2 whitespace-nowrap shrink-0"
                  >
                    원문
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
