import type { FitVerdict } from '../types/fit.ts';

interface VerdictTagProps {
  verdict: FitVerdict;
  compact?: boolean;
}

const STAMP_META: Record<FitVerdict, { label: string; colorClass: string }> = {
  ok: {
    label: '여유',
    colorClass: 'text-[#1B5E3C] border-[#1B5E3C]',
  },
  tight: {
    label: '빠듯함',
    colorClass: 'text-[#A35B0E] border-[#A35B0E]',
  },
  no: {
    label: '불가',
    colorClass: 'text-[#A62E22] border-[#A62E22]',
  },
  unknown: {
    label: '미등록',
    colorClass: 'text-[#63615A] border-[#63615A]',
  },
};

export function VerdictTag({ verdict, compact = false }: VerdictTagProps) {
  const meta = STAMP_META[verdict];

  return (
    <span
      style={{ letterSpacing: '0.14em', textIndent: '0.14em' }}
      className={`inline-flex items-center justify-center border bg-transparent font-semibold leading-none whitespace-nowrap shrink-0 rounded-none ${meta.colorClass} ${
        compact ? 'min-w-[52px] px-2 py-1 text-[11px]' : 'min-w-[64px] px-2.5 py-1.5 text-[11px]'
      }`}
    >
      {meta.label}
    </span>
  );
}
