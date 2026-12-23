import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface DraftingSelectOption {
  value: string;
  label: string;
  segment?: string;   // e.g. "경·소형" | "세단" | "SUV" | "미니밴·전기"
  meta?: string;      // e.g. "준중형 세단"
  dims?: string;      // e.g. "103×102×50 cm"
  description?: string;
  icon?: ReactNode;
}

interface DraftingSelectProps {
  id?: string;
  label: string;
  value: string;
  options: DraftingSelectOption[];
  onChange: (value: string) => void;
  sheetTitle?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  segments?: readonly string[];
  compactLabel?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

export function DraftingSelect({
  id,
  label,
  value,
  options,
  onChange,
  sheetTitle,
  searchable = false,
  searchPlaceholder = '검색어 입력',
  segments,
  compactLabel = false,
  isOpen,
  onOpenChange,
  hideTrigger = false,
}: DraftingSelectProps) {
  const autoId = useId();
  const triggerId = id || autoId;
  const listboxId = `${triggerId}-listbox`;

  const [internalOpen, setInternalOpen] = useState(false);
  const open = isOpen !== undefined ? isOpen : internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const val = typeof next === 'function' ? next(open) : next;
    if (onOpenChange) onOpenChange(val);
    else setInternalOpen(val);
  };
  const [query, setQuery] = useState('');
  const [activeSegment, setActiveSegment] = useState<string>('전체');
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveSegment('전체');
      return;
    }

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter((opt) => {
      if (segments && activeSegment !== '전체' && opt.segment !== activeSegment) {
        return false;
      }
      if (!q) return true;
      return (
        opt.label.toLowerCase().includes(q) ||
        (opt.meta?.toLowerCase().includes(q) ?? false) ||
        (opt.segment?.toLowerCase().includes(q) ?? false) ||
        (opt.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [options, query, segments, activeSegment]);

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const showFilterBar = searchable || (segments && segments.length > 0);

  const filterBar = showFilterBar && (
    <div className="p-2.5 border-b border-[#D9D5CA] bg-[#FAF9F5] space-y-2 shrink-0">
      {searchable && (
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[#63615A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-9 pl-8 pr-7 border border-[#D9D5CA] bg-[#FFFFFF] text-[13px] text-[#1A1A18] rounded-[2px] focus:border-[#1A1A18] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="검색어 지우기"
              className="w-6 h-6 inline-flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[#63615A] hover:text-[#1A1A18] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {segments && segments.length > 0 && (
        <div
          className="flex flex-nowrap overflow-x-auto gap-1 pb-0.5"
          role="tablist"
          aria-label="차급 필터"
        >
          {segments.map((seg) => {
            const active = activeSegment === seg;
            return (
              <button
                key={seg}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSegment(seg)}
                className={`h-7 px-2.5 text-[11px] border rounded-[2px] cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] font-medium'
                    : 'border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] hover:border-[#1A1A18] hover:text-[#1A1A18]'
                }`}
              >
                {seg}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className={hideTrigger ? 'relative' : 'relative space-y-1'}>
      {!hideTrigger && !compactLabel && (
        <label htmlFor={triggerId} className="block text-[11px] font-semibold text-[#63615A]">
          {label}
        </label>
      )}

      {!hideTrigger && (
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          aria-label={compactLabel ? label : undefined}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          onClick={() => setOpen((prev) => !prev)}
          className={`w-full h-11 px-3 border bg-[#FFFFFF] text-left flex items-center justify-between gap-2 rounded-[2px] cursor-pointer outline-none transition-colors ${
            open
              ? 'border-[#1A1A18] ring-[0.5px] ring-[#1A1A18]'
              : 'border-[#D9D5CA] hover:border-[#63615A] focus-visible:border-[#1A1A18] focus-visible:outline-[1.5px] focus-visible:outline-[#1A1A18] focus-visible:outline-offset-[-1px]'
          }`}
        >
          <span className="min-w-0 flex items-baseline gap-2 truncate">
            {selected?.meta && (
              <span className="text-[11px] text-[#63615A] shrink-0 hidden sm:inline">
                {selected.meta}
              </span>
            )}
            <span className="text-[13px] sm:text-[14px] text-[#1A1A18] font-bold truncate">
              {selected?.label ?? '선택'}
            </span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            {selected?.dims && (
              <span className="hidden md:inline font-mono tabular-nums text-[11px] text-[#63615A]">
                {selected.dims}
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 text-[#63615A] transition-transform ${open ? 'rotate-180' : ''}`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
        </button>
      )}

      {/* Desktop Dropdown Popover */}
      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={sheetTitle || label}
          className="hidden sm:flex sm:flex-col absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-[420px] border border-[#1A1A18] bg-[#FFFFFF] rounded-[2px]"
        >
          {filterBar}
          <div className="overflow-y-auto flex-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-6 text-center text-[12px] text-[#63615A]">
                조건에 맞는 항목이 없습니다.
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-3 border-b border-[#EAE7DF] last:border-b-0 cursor-pointer outline-none focus-visible:bg-[#F4F2EC] ${
                      isSelected ? 'bg-[#F4F2EC]' : 'bg-[#FFFFFF] hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="w-3.5 shrink-0 text-[#1A1A18]">
                        {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />}
                      </span>
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span
                            className={`text-[13px] truncate ${
                              isSelected ? 'font-bold text-[#1A1A18]' : 'font-medium text-[#1A1A18]'
                            }`}
                          >
                            {opt.label}
                          </span>
                          {opt.meta && (
                            <span className="text-[11px] text-[#63615A] shrink-0">{opt.meta}</span>
                          )}
                        </div>
                        {opt.description && (
                          <div className="text-[11px] text-[#63615A] truncate">{opt.description}</div>
                        )}
                      </div>
                    </div>
                    {opt.dims && (
                      <span className="font-mono tabular-nums text-[11px] text-[#63615A] whitespace-nowrap shrink-0">
                        {opt.dims}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet (prevents dark native Android popup) */}
      {open && (
        <div
          className="sm:hidden fixed inset-0 z-50 flex flex-col justify-end bg-[#1A1A18]/40"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={sheetTitle || label}
            className="bg-[#FFFFFF] border-t border-[#1A1A18] max-h-[82vh] flex flex-col rounded-t-[4px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#D9D5CA] flex items-center justify-between gap-2 bg-[#F4F2EC] shrink-0">
              <span className="text-[13px] font-bold text-[#1A1A18]">
                {sheetTitle || label}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="선택 창 닫기"
                className="w-8 h-8 inline-flex items-center justify-center border border-[#D9D5CA] bg-[#FFFFFF] text-[#1A1A18] rounded-[2px] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            {filterBar}

            <div role="listbox" className="overflow-y-auto divide-y divide-[#EAE7DF] pb-4 flex-1">
              {filteredOptions.length === 0 ? (
                <div className="px-4 py-8 text-center text-[13px] text-[#63615A]">
                  조건에 맞는 항목이 없습니다.
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full min-h-[52px] px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer ${
                        isSelected ? 'bg-[#F4F2EC]' : 'bg-[#FFFFFF] active:bg-[#F4F2EC]'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span className="w-4 shrink-0 text-[#1A1A18]">
                          {isSelected && <Check className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
                        </span>
                        {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-1.5">
                            <span
                              className={`text-[14px] ${
                                isSelected ? 'font-bold text-[#1A1A18]' : 'font-medium text-[#1A1A18]'
                              }`}
                            >
                              {opt.label}
                            </span>
                            {opt.meta && (
                              <span className="text-[11px] text-[#63615A]">{opt.meta}</span>
                            )}
                          </div>
                          {opt.description && (
                            <div className="text-[11px] text-[#63615A] mt-0.5">{opt.description}</div>
                          )}
                        </div>
                      </div>

                      {opt.dims && (
                        <span className="font-mono tabular-nums text-[11px] text-[#63615A] whitespace-nowrap shrink-0 text-right">
                          {opt.dims}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
