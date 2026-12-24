import { ExternalLink, RefreshCw } from 'lucide-react';
import { GENRANK_PUBLIC_URL } from '../lib/genrankClient.ts';
import { UI_MESSAGES } from '../lib/messages.ts';
import type { ApiErrorInfo } from '../types/fit.ts';

interface ApiNoticeBannerProps {
  error: ApiErrorInfo;
  onRetry: () => void;
  fallbackLabel?: string;
}

export function ApiNoticeBanner({
  error,
  onRetry,
  fallbackLabel,
}: ApiNoticeBannerProps) {
  return (
    <div className="border border-[#D9D5CA] bg-[#FAF9F5] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <div className="space-y-0.5 min-w-0">
        <div className="text-[11px] font-mono tabular-nums text-[#A35B0E] font-semibold">
          {UI_MESSAGES.API_ERROR_TITLE}
          {error.status > 0 ? ` · HTTP ${error.status}` : ''}
        </div>
        <p className="text-[12px] text-[#63615A] leading-relaxed break-keep">
          {fallbackLabel ? `${fallbackLabel} ` : ''}
          {error.hint || UI_MESSAGES.API_ERROR_HINT}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 h-8 border border-[#1A1A18] bg-[#FFFFFF] text-[#1A1A18] px-3 text-[11.5px] font-medium hover:bg-[#F4F2EC] transition-colors cursor-pointer whitespace-nowrap rounded-[2px]"
        >
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          {UI_MESSAGES.RETRY_LABEL}
        </button>
        <a
          href={`${GENRANK_PUBLIC_URL}/c/products-baby-strollers`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 h-8 border border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] px-2.5 text-[11.5px] hover:text-[#1A1A18] hover:border-[#1A1A18] transition-colors whitespace-nowrap rounded-[2px]"
        >
          GenRank.com
          <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
