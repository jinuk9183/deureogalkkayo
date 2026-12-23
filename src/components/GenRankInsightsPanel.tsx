import { ExternalLink } from 'lucide-react';
import { formatCm, formatDims3D } from '../lib/fitEngine.ts';
import { GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import { UI_MESSAGES } from '../lib/messages.ts';
import type { GenRankInsights } from '../types/fit.ts';

interface GenRankInsightsPanelProps {
  insights: GenRankInsights;
  weekStart: string | null;
  isLive: boolean;
  isFallback: boolean;
}

export function GenRankInsightsPanel({
  insights,
  weekStart,
  isLive,
  isFallback,
}: GenRankInsightsPanelProps) {
  const hasRealData =
    insights.sample_count > 0 ||
    insights.contradictions.length > 0 ||
    insights.model_variance.length > 0;

  const weekLabel = weekStart
    ? `측정 주 ${weekStart} (출처: GenRank.com)`
    : '측정 주 확인 대기 (출처: GenRank.com)';

  return (
    <section
      id="genrank-insights"
      className="border border-[#D9D5CA] bg-[#FFFFFF] p-4 sm:p-5 space-y-3.5 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EAE7DF]">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18]">
              GenRank 원문에서 찾은 사실
            </h2>
            {isLive && !isFallback && (
              <span className="font-mono text-[10px] text-[#1B5E3C] border border-[#1B5E3C] bg-[#1B5E3C]/[0.05] px-1.5 py-0.5 whitespace-nowrap">
                실시간 분석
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
          href={`${GENRANK_PUBLIC_URL}/c/products-baby-strollers`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap shrink-0"
        >
          출처: GenRank.com
          <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
        </a>
      </div>

      {!hasRealData ? (
        <div className="border border-dashed border-[#D9D5CA] bg-[#FAF9F5] p-3.5 text-[12px] text-[#63615A] leading-relaxed space-y-1.5">
          <p className="font-medium text-[#1A1A18]">{UI_MESSAGES.NO_INSIGHT_DATA}</p>
          <p className="text-[11px]">
            연결 시 ① 트렁크·접이 키워드 및 수치 누락 비율, ② &ldquo;차에 쏙/컴팩트&rdquo; 언급 모델의 아반떼 CN7 입구 대조 사례와 원문 발췌, ③ AI 모델별 언급 편차가 실제 응답 원문(<span className="font-mono">response_text</span>) 기준으로 집계됩니다.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Card (a): Keyword ratio & missing numeric spec ratio */}
          <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-3 min-w-0">
            <div className="space-y-2">
              <div className="text-[11px] font-mono font-semibold text-[#63615A]">
                01 · 키워드 및 수치 누락
              </div>
              {insights.keyword_match && insights.no_numeric_spec ? (
                <div className="space-y-2.5">
                  <div>
                    <div className="font-mono tabular-nums text-[22px] font-bold leading-none text-[#1A1A18]">
                      {insights.keyword_match.pct.toFixed(1)}%
                    </div>
                    <p className="text-[12px] text-[#63615A] mt-1 leading-snug break-keep">
                      트렁크·접이·크기·컴팩트·소형 키워드 포함 ({insights.keyword_match.count}/{insights.keyword_match.total}건)
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#EAE7DF]">
                    <div className="font-mono tabular-nums text-[18px] font-bold leading-none text-[#A35B0E]">
                      {insights.no_numeric_spec.pct.toFixed(1)}%
                    </div>
                    <p className="text-[12px] text-[#63615A] mt-1 leading-snug break-keep">
                      실제 cm·mm·kg 수치 없이 추천 ({insights.no_numeric_spec.count}/{insights.no_numeric_spec.total}건)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-[12px] text-[#63615A]">집계할 원문 표본이 없습니다.</p>
              )}
            </div>

            {insights.keyword_match?.sample_url && (
              <a
                href={insights.keyword_match.sample_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#1A1A18] underline underline-offset-2 self-start"
              >
                질문 원문 보기 (GenRank.com)
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              </a>
            )}
          </article>

          {/* Card (b): Compact claim vs official folded dimensions contradiction */}
          <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-3 min-w-0">
            <div className="space-y-2">
              <div className="text-[11px] font-mono font-semibold text-[#63615A]">
                02 · 공식 치수 대조 사례
              </div>
              {insights.contradictions.length > 0 ? (
                (() => {
                  const c = insights.contradictions[0];
                  return (
                    <div className="space-y-1.5">
                      <div className="text-[13px] font-bold text-[#1A1A18] break-keep">
                        {c.brand} {c.modelName}
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-[#A62E22] font-semibold">
                        {c.carName} 기준 {c.limitingFactor}{' '}
                        <span className="whitespace-nowrap">{formatCm(c.openingMarginCm, true)}</span>
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-[#63615A]">
                        공식: {formatDims3D(c.specDims)}
                      </div>
                      <blockquote className="border-l-2 border-[#A62E22] pl-2.5 text-[11.5px] text-[#63615A] leading-relaxed break-keep">
                        &ldquo;{c.excerpt}&rdquo;
                        <span className="block text-[10px] font-mono text-[#8A8579] mt-0.5">
                          — {c.aiModel}
                        </span>
                      </blockquote>
                    </div>
                  );
                })()
              ) : (
                <p className="text-[12px] text-[#63615A] leading-relaxed break-keep">
                  이번 분석 표본에서는 &ldquo;차에 쏙·컴팩트&rdquo; 언급 모델 중 아반떼 CN7 입구에서 걸리는 충돌 사례가 확인되지 않았습니다.
                </p>
              )}
            </div>

            {insights.contradictions[0]?.genrankUrl && (
              <a
                href={insights.contradictions[0].genrankUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#1A1A18] underline underline-offset-2 self-start"
              >
                응답 원문 보기 (GenRank.com)
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              </a>
            )}
          </article>

          {/* Card (c): 4-week matrix AI model mention variance */}
          <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-3 min-w-0">
            <div className="space-y-2">
              <div className="text-[11px] font-mono font-semibold text-[#63615A]">
                03 · AI 모델별 언급 편차
              </div>
              {insights.model_variance.length > 0 ? (
                <div className="space-y-2.5">
                  {insights.model_variance.slice(0, 2).map((mv) => (
                    <div key={`${mv.entity}-${mv.topModel}`} className="space-y-1 border-b border-[#EAE7DF] last:border-b-0 pb-2 last:pb-0">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-bold text-[#1A1A18] truncate">
                          {mv.rank ? `#${mv.rank} ` : ''}{mv.entity}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-[#1A1A18] shrink-0">
                          격차 {mv.spread}{mv.unit}
                        </span>
                      </div>
                      {mv.models && mv.models.length > 0 ? (
                        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10.5px] text-[#63615A] font-mono tabular-nums">
                          {mv.models.slice(0, 4).map((m) => (
                            <span key={m.modelId} className="whitespace-nowrap">
                              {m.name} {m.mentions}/{m.trials}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#63615A] font-mono tabular-nums">
                          최다 {mv.topModel} {mv.topValue}{mv.unit} · 최소 {mv.lowModel} {mv.lowValue}{mv.unit}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-[#63615A] leading-relaxed break-keep">
                  최근 4주 matrix 데이터에서 모델별 언급 편차를 비교할 수 있는 표본이 없습니다.
                </p>
              )}
            </div>

            {insights.model_variance[0]?.genrankUrl && (
              <a
                href={insights.model_variance[0].genrankUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#1A1A18] underline underline-offset-2 self-start"
              >
                순위 매트릭스 출처 (GenRank.com)
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              </a>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
