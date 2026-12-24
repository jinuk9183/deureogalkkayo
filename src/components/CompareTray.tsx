import { Bookmark, ExternalLink, X } from 'lucide-react';
import { formatCm } from '../lib/fitEngine.ts';
import { GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import type { EvaluatedRow, SavedCandidateItem } from '../types/fit.ts';
import { VerdictTag } from './VerdictTag.tsx';

interface CompareTrayProps {
  items: SavedCandidateItem[];
  allRows: EvaluatedRow[];
  carName: string;
  weekStart: string | null;
  onSelectItem: (rowKey: string) => void;
  onRemoveItem: (rowKey: string) => void;
  onClearAll: () => void;
}

export function CompareTray({
  items,
  allRows,
  carName,
  weekStart,
  onSelectItem,
  onRemoveItem,
  onClearAll,
}: CompareTrayProps) {
  if (items.length === 0) return null;

  return (
    <section
      id="compare-tray"
      className="border border-[#D9D5CA] bg-[#FAF9F5] p-3 sm:p-3.5 space-y-2.5 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bookmark className="w-3.5 h-3.5 text-[#1A1A18] shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-[12.5px] font-bold text-[#1A1A18]">
            내 후보 비교함 ({items.length}/3)
          </h2>
          <span className="text-[11px] text-[#63615A] hidden sm:inline">
            {carName} 기준 · 재방문 시 지난 측정 주 대비 GenRank 순위 변동을 표시합니다
          </span>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="text-[11px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 cursor-pointer whitespace-nowrap"
        >
          전체 비우기
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {items.map((item) => {
          const liveRow = allRows.find(
            (r) =>
              r.rowKey === item.rowKey ||
              (item.specId && r.specId === item.specId) ||
              (item.entityId && r.entityId === item.entityId),
          );
          const currentRank = liveRow?.isGenRank ? liveRow.rank : null;
          const rankDelta =
            item.savedRank !== null && currentRank !== null
              ? item.savedRank - currentRank // positive = moved up in rank
              : null;
          const margin = liveRow?.fit.best?.minMargin;

          return (
            <div
              key={item.rowKey}
              className="border border-[#D9D5CA] bg-[#FFFFFF] p-2.5 flex flex-col justify-between gap-2 min-w-0"
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectItem(liveRow?.rowKey || item.rowKey)}
                  className="text-left min-w-0 flex-1 cursor-pointer hover:underline underline-offset-2"
                >
                  <div className="text-[12.5px] font-bold text-[#1A1A18] truncate">
                    {item.brand}
                  </div>
                  <div className="text-[11px] text-[#63615A] truncate">
                    {item.modelName !== '치수 미등록' ? item.modelName : '직접 치수 확인'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.rowKey)}
                  aria-label={`${item.brand} 비교함에서 제거`}
                  className="w-6 h-6 inline-flex items-center justify-center text-[#8A8579] hover:text-[#1A1A18] shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#F4F2EC] text-[10.5px] font-mono tabular-nums">
                <div className="flex items-center gap-1.5 min-w-0">
                  {liveRow ? (
                    <VerdictTag verdict={liveRow.fit.verdict} compact />
                  ) : (
                    <span className="text-[#8A8579]">대기</span>
                  )}
                  {margin !== undefined && (
                    <span className="text-[#63615A] whitespace-nowrap">{formatCm(margin, true)}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {rankDelta !== null ? (
                    <span
                      className={
                        rankDelta > 0
                          ? 'text-[#1B5E3C] font-semibold whitespace-nowrap'
                          : rankDelta < 0
                            ? 'text-[#A62E22] font-semibold whitespace-nowrap'
                            : 'text-[#63615A] whitespace-nowrap'
                      }
                    >
                      {currentRank ? `#${currentRank}` : ''}
                      {rankDelta > 0 ? ` ▲${rankDelta}` : rankDelta < 0 ? ` ▼${Math.abs(rankDelta)}` : ' 변동없음'}
                    </span>
                  ) : item.savedRank !== null ? (
                    <span className="text-[#63615A] whitespace-nowrap">
                      저장 #{item.savedRank}
                      {weekStart && item.savedWeekStart && weekStart !== item.savedWeekStart ? ' (비교중)' : ''}
                    </span>
                  ) : null}
                  <a
                    href={
                      liveRow?.genrankUrl ||
                      item.genrankUrl ||
                      `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(liveRow?.categoryKey || item.categoryKey || 'products-baby-strollers')}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GenRank 원문 보기"
                    className="text-[#63615A] hover:text-[#1A1A18]"
                  >
                    <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
