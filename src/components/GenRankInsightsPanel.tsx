import { ArrowRightLeft, ExternalLink } from 'lucide-react';
import { formatCm, formatDims3D } from '../lib/fitEngine.ts';
import { GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import {
  findHistoryPassingRisers,
  hasAnyV2InsightData,
  resolveCategoryV2Insights,
  type GraphPassingAlternative,
} from '../lib/genrankInsightsV2.ts';
import { UI_MESSAGES } from '../lib/messages.ts';
import type { EvaluatedRow, GenRankInsights, GenRankSnapshotCategory } from '../types/fit.ts';

interface GenRankInsightsPanelProps {
  insights: GenRankInsights;
  categories?: Record<string, GenRankSnapshotCategory>;
  weekStart: string | null;
  isLive: boolean;
  isFallback: boolean;
  isSnapshotPrimary?: boolean;
  carName: string;
  allRows: EvaluatedRow[];
  selectedRow: EvaluatedRow | null;
  graphAlternatives: GraphPassingAlternative[];
  onSelectAlternative: (rowKey: string) => void;
}

function formatHistoryDelta(
  weeklyDelta: number | null,
  scoreDelta?: number | null,
  positive = true,
): string {
  if (typeof weeklyDelta === 'number' && weeklyDelta !== 0) {
    return positive ? `▲${weeklyDelta}` : `▼${Math.abs(weeklyDelta)}`;
  }
  if (typeof scoreDelta === 'number' && scoreDelta !== 0) {
    return positive ? `▲+${scoreDelta.toFixed(1)}` : `▼${scoreDelta.toFixed(1)}`;
  }
  return '-';
}

export function GenRankInsightsPanel({
  insights,
  categories,
  weekStart,
  isLive,
  isFallback,
  isSnapshotPrimary = false,
  carName,
  allRows,
  selectedRow,
  graphAlternatives,
  onSelectAlternative,
}: GenRankInsightsPanelProps) {
  const activeCategoryKey = selectedRow?.categoryKey || 'products-baby-strollers';
  const resolved = resolveCategoryV2Insights(
    insights,
    categories,
    activeCategoryKey,
    weekStart,
  );
  const { citations, history, graph } = resolved;

  const hasResolvedV2 = Boolean(
    (citations && (citations.totalCitations > 0 || citations.domains.length > 0)) ||
      (history && history.entities.length > 0) ||
      (graph && graph.edges.length > 0),
  );
  const hasV2Data = hasResolvedV2 || hasAnyV2InsightData(insights);
  const hasLegacyRawData =
    insights.sample_count > 0 ||
    insights.contradictions.length > 0 ||
    insights.model_variance.length > 0;
  const hasRealData = hasV2Data || hasLegacyRawData;

  const passingRisers = findHistoryPassingRisers(history, allRows, 3);

  const weekLabel = weekStart
    ? `측정 주 ${weekStart} (출처: GenRank.com)`
    : '측정 주 확인 대기 (출처: GenRank.com)';

  const otherPct = citations
    ? Math.max(
        0,
        Math.round((100 - citations.blogCommunityPct - citations.officialRefPct) * 10) / 10,
      )
    : 0;

  return (
    <section
      id="genrank-insights"
      className="border border-[#D9D5CA] bg-[#FFFFFF] p-4 sm:p-5 space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EAE7DF]">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18]">
              GenRank API v2 실데이터 분석
            </h2>
            {isSnapshotPrimary && !isFallback && (
              <span className="font-mono text-[10px] text-[#1B5E3C] border border-[#1B5E3C] bg-[#1B5E3C]/[0.05] px-1.5 py-0.5 whitespace-nowrap">
                주간 스냅샷 (429 없음)
              </span>
            )}
            {isLive && !isSnapshotPrimary && !isFallback && (
              <span className="font-mono text-[10px] text-[#1B5E3C] border border-[#1B5E3C] bg-[#1B5E3C]/[0.05] px-1.5 py-0.5 whitespace-nowrap">
                실시간 폴백
              </span>
            )}
            {isFallback && (
              <span className="font-mono text-[10px] text-[#A35B0E] border border-[#A35B0E] bg-[#A35B0E]/[0.06] px-1.5 py-0.5 whitespace-nowrap">
                지난 주차 자료
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#63615A] font-mono tabular-nums">
            {weekLabel}
            {insights.sample_count > 0 && ` · 분석 원문 ${insights.sample_count}건`}
          </p>
        </div>

        <a
          href={`${GENRANK_PUBLIC_URL}/sources`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap shrink-0"
        >
          출처: GenRank.com
          <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
        </a>
      </div>

      {!hasRealData ? (
        <div className="border border-dashed border-[#D9D5CA] bg-[#FAF9F5] p-4 text-[12px] text-[#63615A] leading-relaxed space-y-2">
          <p className="font-bold text-[#1A1A18]">{UI_MESSAGES.NO_INSIGHT_DATA}</p>
          <p className="text-[11.5px] break-keep">
            스냅샷이 갱신되면 (A) 출처 인용 해부(<span className="font-mono">/citations</span>), (B) 주간 순위 변동(<span className="font-mono">/history</span>), (C) AI 동반 추천 통과 대안(<span className="font-mono">/graph</span>)과 원문 사실 분석(<span className="font-mono">/questions/results · /matrix</span>)이 추가 API 호출 없이 즉시 표시됩니다.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Primary 3 New API v2 Cards: (A) /citations, (B) /history, (C) /graph */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* (A) Source Citation Breakdown (/citations) */}
            <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-3 min-w-0">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-[#63615A]">
                    A · 출처 인용 해부 (/citations)
                  </span>
                  {citations?.weekStart && (
                    <span className="text-[10px] font-mono tabular-nums text-[#8A8579] whitespace-nowrap">
                      {citations.weekStart}
                    </span>
                  )}
                </div>

                {citations && (citations.totalCitations > 0 || citations.domains.length > 0) ? (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] font-mono tabular-nums">
                        <span className="text-[#A35B0E] font-semibold whitespace-nowrap">
                          포털·블로그·커뮤니티 {citations.blogCommunityPct.toFixed(1)}%
                        </span>
                        <span className="text-[#1B5E3C] font-semibold whitespace-nowrap">
                          공식·레퍼런스 {citations.officialRefPct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 border border-[#D9D5CA] bg-[#FFFFFF] flex overflow-hidden">
                        <div
                          className="h-full bg-[#A35B0E]"
                          style={{ width: `${Math.min(100, citations.blogCommunityPct)}%` }}
                          title={`포털·블로그·유튜브·커뮤니티·소셜 ${citations.blogCommunityPct.toFixed(1)}%`}
                        />
                        <div
                          className="h-full bg-[#1B5E3C]"
                          style={{ width: `${Math.min(100, citations.officialRefPct)}%` }}
                          title={`공식·레퍼런스 ${citations.officialRefPct.toFixed(1)}%`}
                        />
                        <div
                          className="h-full bg-[#D9D5CA]"
                          style={{ width: `${otherPct}%` }}
                          title={`기타/쇼핑·미디어 ${otherPct.toFixed(1)}%`}
                        />
                      </div>
                      {citations.types.length > 0 && (
                        <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono tabular-nums text-[#63615A] pt-0.5">
                          {citations.types.slice(0, 6).map((t) => (
                            <span key={t.type} className="whitespace-nowrap">
                              {t.label} {t.pct.toFixed(1)}%
                            </span>
                          ))}
                        </div>
                      )}
                      {citations.totalCitations > 0 && (
                        <div className="text-[10px] font-mono tabular-nums text-[#8A8579]">
                          집계 응답 {citations.totalCitations.toLocaleString('ko-KR')}건 기준
                        </div>
                      )}
                    </div>

                    {citations.domains.length > 0 && (
                      <div className="pt-2 border-t border-[#EAE7DF] space-y-1.5">
                        <div className="text-[10.5px] font-semibold text-[#1A1A18]">
                          Top 5 인용 도메인 ({citations.categoryName})
                        </div>
                        <ul className="space-y-1.5">
                          {citations.domains.slice(0, 5).map((d) => {
                            const firstUrl = d.urls[0]?.url;
                            const maxDomainCount = citations.domains[0]?.count || 1;
                            const barPct = Math.max(4, Math.round((d.count / maxDomainCount) * 100));
                            return (
                              <li key={d.domain} className="space-y-0.5 min-w-0">
                                <div className="flex items-center justify-between gap-2 text-[11px] min-w-0">
                                  <div className="min-w-0 truncate">
                                    {firstUrl ? (
                                      <a
                                        href={firstUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[#1A1A18] hover:underline underline-offset-2 font-mono truncate inline-block max-w-full align-bottom"
                                      >
                                        {d.domain}
                                      </a>
                                    ) : (
                                      <span className="text-[#1A1A18] font-mono">{d.domain}</span>
                                    )}
                                  </div>
                                  <span className="font-mono tabular-nums text-[#63615A] shrink-0 whitespace-nowrap">
                                    {d.count}회{d.pct !== undefined ? ` (${d.pct.toFixed(1)}%)` : ''}
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-[#EAE7DF]">
                                  <div
                                    className="h-full bg-[#1A1A18]"
                                    style={{ width: `${barPct}%` }}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[12px] text-[#63615A] leading-relaxed break-keep">
                    일요일 자동 갱신 대기 · GitHub Actions 수동 실행 시 출처 인용 실데이터가 표시됩니다.
                  </p>
                )}
              </div>

              <a
                href={citations?.genrankUrl || `${GENRANK_PUBLIC_URL}/sources`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#1A1A18] underline underline-offset-2 self-start"
              >
                genrank.com/ko-kr/sources
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </article>

            {/* (B) Weekly Rank History (/history) */}
            <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-3 min-w-0">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-[#63615A]">
                    B · 주간 순위 변동 (/history)
                  </span>
                  {history?.weeks.length ? (
                    <span className="text-[10px] font-mono tabular-nums text-[#8A8579] whitespace-nowrap">
                      최근 {history.weeks.length}주
                    </span>
                  ) : null}
                </div>

                {history && history.entities.length > 0 ? (
                  <div className="space-y-2.5">
                    {passingRisers.length > 0 && (
                      <div className="border border-[#1B5E3C] bg-[#1B5E3C]/[0.05] p-2.5 space-y-1">
                        <div className="text-[10.5px] font-semibold text-[#1B5E3C] break-keep">
                          {carName} 통과 모델 중 순위 상승
                        </div>
                        {passingRisers.slice(0, 2).map(({ entity, row }) => (
                          <div key={entity.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => onSelectAlternative(row.rowKey)}
                              className="text-left font-bold text-[#1A1A18] hover:underline underline-offset-2 truncate cursor-pointer"
                            >
                              {entity.name}
                            </button>
                            <span className="font-mono tabular-nums font-semibold text-[#1B5E3C] shrink-0 whitespace-nowrap">
                              ▲{entity.trend12wDelta}계단 (#{entity.latestRank})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="space-y-1 min-w-0">
                        <div className="text-[10.5px] font-semibold text-[#1B5E3C]">
                          지난주 급상승
                        </div>
                        {history.risers.length > 0 ? (
                          history.risers.slice(0, 3).map((e) => (
                            <div key={`up-${e.id}`} className="flex items-center justify-between gap-1 min-w-0">
                              <a
                                href={e.genrankUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate text-[#1A1A18] hover:underline underline-offset-2"
                              >
                                {e.name}
                              </a>
                              <span className="font-mono tabular-nums text-[#1B5E3C] shrink-0 whitespace-nowrap">
                                {formatHistoryDelta(e.weeklyDelta, e.scoreDelta, true)}
                              </span>
                            </div>
                          ))
                        ) : (
                          <span className="text-[10.5px] text-[#8A8579]">변동 없음</span>
                        )}
                      </div>

                      <div className="space-y-1 min-w-0 border-l border-[#EAE7DF] pl-2">
                        <div className="text-[10.5px] font-semibold text-[#A62E22]">
                          지난주 급락
                        </div>
                        {history.fallers.length > 0 ? (
                          history.fallers.slice(0, 3).map((e) => (
                            <div key={`dn-${e.id}`} className="flex items-center justify-between gap-1 min-w-0">
                              <a
                                href={e.genrankUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate text-[#1A1A18] hover:underline underline-offset-2"
                              >
                                {e.name}
                              </a>
                              <span className="font-mono tabular-nums text-[#A62E22] shrink-0 whitespace-nowrap">
                                {formatHistoryDelta(e.weeklyDelta, e.scoreDelta, false)}
                              </span>
                            </div>
                          ))
                        ) : (
                          <span className="text-[10.5px] text-[#8A8579]">변동 없음</span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[12px] text-[#63615A] leading-relaxed break-keep">
                    일요일 자동 갱신 대기 · 실제 <span className="font-mono">points[]</span> 데이터가 수집되면 주간 급상승·급락을 표시합니다.
                  </p>
                )}
              </div>

              <a
                href={history?.genrankUrl || `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(activeCategoryKey)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#1A1A18] underline underline-offset-2 self-start"
              >
                순위 추이 출처 (GenRank.com)
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </article>

            {/* (C) Co-Mention Passing Alternative (/graph) */}
            <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-3 min-w-0">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-[#63615A]">
                    C · AI 동반 추천 통과 대안 (/graph)
                  </span>
                  {graph?.edges.length ? (
                    <span className="text-[10px] font-mono tabular-nums text-[#8A8579] whitespace-nowrap">
                      간선 {graph.edges.length}건
                    </span>
                  ) : null}
                </div>

                {graph && graph.edges.length > 0 ? (
                  graphAlternatives.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-[11px] text-[#63615A] leading-snug break-keep">
                        <strong className="text-[#1A1A18]">{selectedRow?.brand}</strong>와 AI 답변에서 함께 언급된 모델 중 {carName}에 실제 통과하는 대안입니다.
                      </p>
                      <ul className="space-y-1.5">
                        {graphAlternatives.map((alt) => (
                          <li
                            key={alt.row.rowKey}
                            className="border border-[#D9D5CA] bg-[#FFFFFF] p-2 flex items-center justify-between gap-2 min-w-0"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-[12px] font-bold text-[#1A1A18] truncate">
                                {alt.row.brand}{' '}
                                {alt.row.modelName !== '치수 미등록' && (
                                  <span className="font-normal text-[#63615A]">{alt.row.modelName}</span>
                                )}
                              </div>
                              <div className="text-[10.5px] font-mono tabular-nums text-[#1B5E3C] whitespace-nowrap">
                                동반 언급 {alt.answers}건
                                {alt.row.fit.best
                                  ? ` · 여유 ${formatCm(alt.row.fit.best.minMargin, true)}`
                                  : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onSelectAlternative(alt.row.rowKey)}
                              className="inline-flex items-center gap-1 h-7 px-2 border border-[#1B5E3C] text-[#1B5E3C] hover:bg-[#1B5E3C] hover:text-[#FFFFFF] text-[10.5px] font-medium shrink-0 whitespace-nowrap cursor-pointer rounded-[2px] transition-colors"
                            >
                              <ArrowRightLeft className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                              교체
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-[#63615A] leading-snug break-keep">
                        가장 자주 함께 언급된 브랜드·모델 쌍 (<span className="font-mono">edges[].answers</span>):
                      </p>
                      <ul className="space-y-1">
                        {graph.edges.slice(0, 4).map((edge) => (
                          <li
                            key={`${edge.source}-${edge.target}`}
                            className="flex items-center justify-between gap-2 text-[11px] border-b border-[#EAE7DF] last:border-b-0 pb-1 last:pb-0"
                          >
                            <span className="text-[#1A1A18] truncate min-w-0">
                              {edge.sourceName} ↔ {edge.targetName}
                            </span>
                            <span className="font-mono tabular-nums text-[#63615A] shrink-0 whitespace-nowrap">
                              {edge.answers}건
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                ) : (
                  <p className="text-[12px] text-[#63615A] leading-relaxed break-keep">
                    일요일 자동 갱신 대기 · 동반 추천 그래프 수집 후 &lsquo;불가/빠듯함&rsquo; 제품의 통과 대안을 자동 연결합니다.
                  </p>
                )}
              </div>

              <a
                href={graph?.genrankUrl || `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(activeCategoryKey)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#1A1A18] underline underline-offset-2 self-start"
              >
                연관 그래프 출처 (GenRank.com)
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </article>
          </div>

          {/* Secondary Existing Raw-Text Insights Row (kept when present) */}
          {hasLegacyRawData && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#EAE7DF]">
              {/* 01 Keyword & missing numeric spec ratio */}
              <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3 flex flex-col justify-between gap-2 min-w-0">
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-mono font-semibold text-[#63615A]">
                    01 · 키워드 및 수치 누락
                  </div>
                  {insights.keyword_match && insights.no_numeric_spec ? (
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-mono tabular-nums text-[16px] font-bold text-[#1A1A18]">
                        {insights.keyword_match.pct.toFixed(1)}%
                      </span>
                      <span className="text-[11px] text-[#63615A]">키워드 포함</span>
                      <span className="font-mono tabular-nums text-[15px] font-bold text-[#A35B0E]">
                        {insights.no_numeric_spec.pct.toFixed(1)}%
                      </span>
                      <span className="text-[11px] text-[#63615A]">수치 누락</span>
                    </div>
                  ) : (
                    <p className="text-[11.5px] text-[#63615A]">집계할 원문 표본이 없습니다.</p>
                  )}
                </div>
                {insights.keyword_match?.sample_url && (
                  <a
                    href={insights.keyword_match.sample_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10.5px] text-[#1A1A18] underline underline-offset-2 self-start"
                  >
                    질문 원문 보기
                    <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                )}
              </article>

              {/* 02 Official spec contradiction */}
              <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3 flex flex-col justify-between gap-2 min-w-0">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-mono font-semibold text-[#63615A]">
                    02 · 공식 치수 대조 사례
                  </div>
                  {insights.contradictions.length > 0 ? (
                    (() => {
                      const c = insights.contradictions[0];
                      return (
                        <div className="space-y-0.5 text-[11px]">
                          <div className="font-bold text-[#1A1A18] truncate">
                            {c.brand} {c.modelName}
                          </div>
                          <div className="font-mono tabular-nums text-[#A62E22]">
                            {c.carName} {c.limitingFactor}{' '}
                            <span className="whitespace-nowrap">{formatCm(c.openingMarginCm, true)}</span>
                            <span className="text-[#8A8579]"> · {formatDims3D(c.specDims)}</span>
                          </div>
                          <p className="text-[#63615A] line-clamp-2 break-keep">&ldquo;{c.excerpt}&rdquo;</p>
                        </div>
                      );
                    })()
                  ) : (
                    <p className="text-[11.5px] text-[#63615A]">충돌 사례가 확인되지 않았습니다.</p>
                  )}
                </div>
                {insights.contradictions[0]?.genrankUrl && (
                  <a
                    href={insights.contradictions[0].genrankUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10.5px] text-[#1A1A18] underline underline-offset-2 self-start"
                  >
                    응답 원문 보기
                    <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                )}
              </article>

              {/* 03 Matrix variance */}
              <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3 flex flex-col justify-between gap-2 min-w-0">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-mono font-semibold text-[#63615A]">
                    03 · AI 모델별 언급 편차
                  </div>
                  {insights.model_variance.length > 0 ? (
                    <div className="space-y-1 text-[11px]">
                      {insights.model_variance.slice(0, 2).map((mv) => (
                        <div key={`${mv.entity}-${mv.topModel}`} className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1A1A18] truncate">
                            {mv.rank ? `#${mv.rank} ` : ''}{mv.entity}
                          </span>
                          <span className="font-mono tabular-nums text-[#63615A] shrink-0 whitespace-nowrap">
                            격차 {mv.spread}{mv.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11.5px] text-[#63615A]">비교할 matrix 표본이 없습니다.</p>
                  )}
                </div>
                {insights.model_variance[0]?.genrankUrl && (
                  <a
                    href={insights.model_variance[0].genrankUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10.5px] text-[#1A1A18] underline underline-offset-2 self-start"
                  >
                    매트릭스 출처
                    <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                )}
              </article>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
