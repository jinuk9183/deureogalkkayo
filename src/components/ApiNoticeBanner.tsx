import { ArrowDown, ExternalLink, RefreshCw } from 'lucide-react';
import { GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import type { ApiErrorInfo } from '../types/fit.ts';

interface ApiNoticeBannerProps {
  error: ApiErrorInfo;
  onRetry: () => void;
  onUseReferenceList: () => void;
  onJumpToDirectMeasure: () => void;
  showingReference: boolean;
}

export function ApiNoticeBanner({
  error,
  onRetry,
  onUseReferenceList,
  onJumpToDirectMeasure,
  showingReference,
}: ApiNoticeBannerProps) {
  const isMissingKey = error.code === 'missing_api_key';

  return (
    <div className="border border-[#D9D5CA] bg-[#FFFFFF] p-4 sm:p-5">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-[11px] font-mono tabular-nums text-[#A35B0E]">
            GenRank 연결 상태 · HTTP {error.status || 'OFFLINE'}
          </div>
          <h3 className="text-[15px] font-bold text-[#1A1A18]">{error.message}</h3>
          <p className="text-[13px] text-[#63615A] leading-relaxed">{error.hint}</p>
          {isMissingKey && (
            <p className="text-[12px] text-[#63615A] font-mono pt-0.5 break-all">
              .env 또는 배포 환경 변수에 GENRANK_API_KEY=&lt;키&gt; 설정 후 다시 조회하세요.
            </p>
          )}
          <p className="text-[12px] text-[#63615A]">
            오류 시 임의의 가짜 순위를 실제 GenRank 데이터처럼 표시하지 않습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onJumpToDirectMeasure}
            className="inline-flex items-center gap-1.5 h-10 border border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] px-3.5 text-xs font-medium hover:bg-[#33332F] transition-colors cursor-pointer whitespace-nowrap rounded-[2px]"
          >
            <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            직접 치수 재기로 이동
          </button>
          {!showingReference && (
            <button
              type="button"
              onClick={onUseReferenceList}
              className="inline-flex items-center h-10 border border-[#1A1A18] bg-[#FFFFFF] text-[#1A1A18] px-3.5 text-xs font-medium hover:bg-[#F4F2EC] transition-colors cursor-pointer whitespace-nowrap rounded-[2px]"
            >
              참고 규격으로 판정해 보기
            </button>
          )}
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 h-10 border border-[#D9D5CA] bg-[#FFFFFF] text-[#1A1A18] px-3 text-xs font-medium hover:border-[#1A1A18] transition-colors cursor-pointer whitespace-nowrap rounded-[2px]"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            다시 조회
          </button>
          <a
            href={GENRANK_PUBLIC_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 h-10 border border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] px-3 text-xs font-medium hover:text-[#1A1A18] hover:border-[#1A1A18] transition-colors whitespace-nowrap rounded-[2px]"
          >
            GenRank.com
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
