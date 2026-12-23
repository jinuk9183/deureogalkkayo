import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Link2, Search } from 'lucide-react';
import {
  getPresetProductsForCalculator,
  matchProductDimension,
  QUICK_CATEGORIES,
  SPACE_PRESETS,
} from './data/dimensions.ts';
import { evaluateFit, formatCm } from './lib/fitEngine.ts';
import {
  fetchGenRankCategories,
  fetchGenRankQuestions,
  fetchGenRankRankings,
  GENRANK_PUBLIC_URL,
} from './lib/genrankClient.ts';
import type {
  ApiErrorInfo,
  Dimensions3D,
  EvaluatedRow,
  GenRankCategory,
  GenRankQuestion,
  GenRankRankingItem,
  SavedUserSettings,
  SpaceMode,
  SpacePreset,
} from './types/fit.ts';
import { ApiNoticeBanner } from './components/ApiNoticeBanner.tsx';
import { QuickMeasureBox } from './components/QuickMeasureBox.tsx';
import { ResultRowAccordion } from './components/ResultRowAccordion.tsx';
import { SpaceSelector } from './components/SpaceSelector.tsx';

const STORAGE_KEY = 'fitcheck_kr_settings_v1';

const DEFAULT_SETTINGS: SavedUserSettings = {
  mode: 'car',
  carPresetId: 'avante-cn7',
  homePresetId: 'apt-door-82',
  customSpaces: { car: null, home: null },
  clearanceCm: 3,
  uprightOverride: null,
  productOverrides: {},
};

function loadSavedSettings(): SavedUserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SavedUserSettings>;
    return {
      mode: parsed.mode === 'home' ? 'home' : 'car',
      carPresetId: typeof parsed.carPresetId === 'string' ? parsed.carPresetId : DEFAULT_SETTINGS.carPresetId,
      homePresetId: typeof parsed.homePresetId === 'string' ? parsed.homePresetId : DEFAULT_SETTINGS.homePresetId,
      customSpaces: {
        car: parsed.customSpaces?.car ?? null,
        home: parsed.customSpaces?.home ?? null,
      },
      clearanceCm:
        typeof parsed.clearanceCm === 'number' && Number.isFinite(parsed.clearanceCm)
          ? Math.max(0, Math.min(20, parsed.clearanceCm))
          : 3,
      uprightOverride:
        parsed.uprightOverride === true || parsed.uprightOverride === false
          ? parsed.uprightOverride
          : null,
      productOverrides: parsed.productOverrides && typeof parsed.productOverrides === 'object'
        ? parsed.productOverrides
        : {},
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function readInitialQueryParams() {
  if (typeof window === 'undefined') {
    return { mode: null, spaceId: null, cat: '', key: '', clearance: null, fitOnly: false };
  }
  const sp = new URLSearchParams(window.location.search);
  const modeParam = sp.get('mode');
  const carParam = sp.get('car') || sp.get('space');
  const catParam = sp.get('cat') || '';
  const keyParam = sp.get('key') || '';
  const clrParam = sp.get('clearance');
  const fitOnlyParam = sp.get('fitOnly') === '1';

  return {
    mode: modeParam === 'home' ? ('home' as SpaceMode) : modeParam === 'car' ? ('car' as SpaceMode) : null,
    spaceId: carParam,
    cat: catParam,
    key: keyParam,
    clearance:
      clrParam !== null && Number.isFinite(Number(clrParam))
        ? Math.max(0, Math.min(20, Number(clrParam)))
        : null,
    fitOnly: fitOnlyParam,
  };
}

function verdictOrder(verdict: EvaluatedRow['fit']['verdict']): number {
  if (verdict === 'ok') return 0;
  if (verdict === 'tight') return 1;
  if (verdict === 'unknown') return 2;
  return 3;
}

export default function App() {
  const [settings, setSettings] = useState<SavedUserSettings>(() => {
    const saved = loadSavedSettings();
    const qp = readInitialQueryParams();
    const mode = qp.mode ?? saved.mode;
    const validPreset = qp.spaceId ? SPACE_PRESETS.find((p) => p.id === qp.spaceId) : undefined;
    return {
      ...saved,
      mode: validPreset ? validPreset.mode : mode,
      carPresetId: validPreset && validPreset.mode === 'car' ? validPreset.id : saved.carPresetId,
      homePresetId: validPreset && validPreset.mode === 'home' ? validPreset.id : saved.homePresetId,
      clearanceCm: qp.clearance ?? saved.clearanceCm,
    };
  });

  const [categoryQuery, setCategoryQuery] = useState<string>(() => readInitialQueryParams().cat || '유모차');
  const [categories, setCategories] = useState<GenRankCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<GenRankCategory | null>(null);
  const [rankings, setRankings] = useState<GenRankRankingItem[]>([]);
  const [rankingWeekStart, setRankingWeekStart] = useState<string | undefined>(undefined);
  const [rankingCategoryUrl, setRankingCategoryUrl] = useState<string>(GENRANK_PUBLIC_URL);
  const [questions, setQuestions] = useState<GenRankQuestion[]>([]);
  const [apiError, setApiError] = useState<ApiErrorInfo | null>(null);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingRankings, setLoadingRankings] = useState(false);
  const [showReferenceList, setShowReferenceList] = useState(false);

  const [fitOnly, setFitOnly] = useState<boolean>(() => readInitialQueryParams().fitOnly);
  const [sortMode, setSortMode] = useState<'fit' | 'rank'>('fit');
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState<string>('');

  // Persist user settings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  const activeSpace: SpacePreset = useMemo(() => {
    const custom = settings.customSpaces[settings.mode];
    if (custom) return custom;
    const presetId = settings.mode === 'car' ? settings.carPresetId : settings.homePresetId;
    return (
      SPACE_PRESETS.find((p) => p.id === presetId && p.mode === settings.mode) ??
      SPACE_PRESETS.find((p) => p.mode === settings.mode)!
    );
  }, [settings]);

  // Keep URL query synchronized for shareable links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    params.set('mode', settings.mode);
    params.set('car', activeSpace.id);
    if (categoryQuery.trim()) params.set('cat', categoryQuery.trim());
    if (selectedCategory?.key) params.set('key', selectedCategory.key);
    if (settings.clearanceCm !== 3) params.set('clearance', String(settings.clearanceCm));
    if (fitOnly) params.set('fitOnly', '1');
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  }, [settings.mode, activeSpace.id, categoryQuery, selectedCategory?.key, settings.clearanceCm, fitOnly]);

  const loadRankingsForCategory = useCallback(async (category: GenRankCategory) => {
    setSelectedCategory(category);
    setLoadingRankings(true);
    setApiError(null);
    setShowReferenceList(false);

    const [rankRes, qRes] = await Promise.all([
      fetchGenRankRankings(category.key),
      fetchGenRankQuestions(category.key),
    ]);

    setLoadingRankings(false);

    if (!rankRes.ok) {
      setRankings([]);
      setQuestions([]);
      setApiError(rankRes.error);
      return;
    }

    setRankings(rankRes.data.items);
    setRankingWeekStart(rankRes.data.weekStart || category.weekStart);
    setRankingCategoryUrl(rankRes.data.categoryUrl || category.genrankUrl);
    setQuestions(qRes.ok ? qRes.data : []);
  }, []);

  const searchCategories = useCallback(
    async (query: string, preferredKey?: string) => {
      setLoadingCategories(true);
      setApiError(null);

      const res = await fetchGenRankCategories(query);
      setLoadingCategories(false);

      if (!res.ok) {
        setCategories([]);
        setRankings([]);
        setSelectedCategory(null);
        setQuestions([]);
        setApiError(res.error);
        return;
      }

      setCategories(res.data);

      if (res.data.length === 0) {
        setSelectedCategory(null);
        setRankings([]);
        setQuestions([]);
        return;
      }

      const target =
        (preferredKey && res.data.find((c) => c.key === preferredKey)) || res.data[0];
      await loadRankingsForCategory(target);
    },
    [loadRankingsForCategory],
  );

  useEffect(() => {
    const qp = readInitialQueryParams();
    if (qp.key) {
      const matchedQuick = QUICK_CATEGORIES.find((q) => q.categoryKey === qp.key);
      const cat: GenRankCategory = {
        key: qp.key,
        name: qp.cat || matchedQuick?.label || qp.key,
        genrankUrl: `${GENRANK_PUBLIC_URL}/ko/categories/${encodeURIComponent(qp.key)}`,
      };
      loadRankingsForCategory(cat);
    } else {
      const initialCat = qp.cat || '유모차';
      const matchedQuick = QUICK_CATEGORIES.find(
        (q) => q.query === initialCat || q.label === initialCat,
      );
      if (matchedQuick) {
        loadRankingsForCategory({
          key: matchedQuick.categoryKey,
          name: matchedQuick.label,
          genrankUrl: `${GENRANK_PUBLIC_URL}/ko/categories/${encodeURIComponent(matchedQuick.categoryKey)}`,
        });
      } else {
        searchCategories(initialCat);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuickCategory = (item: (typeof QUICK_CATEGORIES)[number]) => {
    setCategoryQuery(item.label);
    if (settings.mode !== item.defaultMode) {
      setSettings((prev) => ({ ...prev, mode: item.defaultMode }));
    }
    setExpandedRowKey(null);
    setCategories([]);
    setShowReferenceList(false);
    loadRankingsForCategory({
      key: item.categoryKey,
      name: item.label,
      genrankUrl: `${GENRANK_PUBLIC_URL}/ko/categories/${encodeURIComponent(item.categoryKey)}`,
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setExpandedRowKey(null);
    setShowReferenceList(false);
    searchCategories(categoryQuery);
  };

  const handleCopyShareLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopyToast('결과 링크를 복사했습니다.');
    } catch {
      setCopyToast('주소창의 주소를 복사해 공유하세요.');
    }
    setTimeout(() => setCopyToast(''), 2600);
  };

  const evaluatedRows: EvaluatedRow[] = useMemo(() => {
    const isUsingGenRank = rankings.length > 0 && !showReferenceList;

    if (isUsingGenRank) {
      const catHint = selectedCategory?.name || categoryQuery;
      return rankings.map((item) => {
        const rowKey = `gr:${selectedCategory?.key || 'cat'}:${item.id}`;
        const override = settings.productOverrides[rowKey];
        const matched = override ? null : matchProductDimension(item.name, catHint);

        const dimensions = override
          ? override.dimensions
          : matched
            ? matched.dimensions
            : null;
        const modelName = override
          ? override.modelName
          : matched
            ? matched.modelName
            : '치수 미등록';
        const defaultUprightOnly = override
          ? override.uprightOnly
          : matched
            ? matched.defaultUprightOnly
            : false;
        const uprightOnly =
          settings.uprightOverride !== null ? settings.uprightOverride : defaultUprightOnly;

        const fit = evaluateFit(dimensions, activeSpace, {
          clearanceCm: settings.clearanceCm,
          uprightOnly,
        });

        return {
          rowKey,
          rank: item.rank,
          brand: item.name,
          entityId: item.id,
          weekStart: item.weekStart || rankingWeekStart,
          score: item.score,
          mentionShare: item.mentionShare,
          genrankUrl: item.genrankUrl || rankingCategoryUrl,
          isGenRank: true,
          modelName,
          dimensions,
          defaultUprightOnly,
          measureNote: override
            ? '사용자 직접 입력'
            : matched
              ? matched.measureNote
              : '대표 모델 치수 미등록',
          source: override
            ? '사용자 직접 입력 (브라우저 저장)'
            : matched
              ? matched.source
              : '브랜드 대표 치수 미등록',
          sourceUrl: matched?.sourceUrl,
          status: override ? 'measured' : matched ? matched.status : 'unregistered',
          isUserOverride: Boolean(override),
          fit,
        };
      });
    }

    if (showReferenceList) {
      const presets = getPresetProductsForCalculator(categoryQuery);
      return presets.map((entry, idx) => {
        const rowKey = `ref:${entry.id}`;
        const override = settings.productOverrides[rowKey];
        const dimensions = override ? override.dimensions : entry.dimensions;
        const modelName = override ? override.modelName : entry.modelName;
        const defaultUprightOnly = override ? override.uprightOnly : entry.defaultUprightOnly;
        const uprightOnly =
          settings.uprightOverride !== null ? settings.uprightOverride : defaultUprightOnly;

        const fit = evaluateFit(dimensions, activeSpace, {
          clearanceCm: settings.clearanceCm,
          uprightOnly,
        });

        return {
          rowKey,
          rank: idx + 1,
          brand: entry.brand,
          isGenRank: false,
          modelName,
          dimensions,
          defaultUprightOnly,
          measureNote: override ? '사용자 직접 입력' : entry.measureNote,
          source: override ? '사용자 직접 입력 (브라우저 저장)' : entry.source,
          sourceUrl: override ? undefined : entry.sourceUrl,
          status: override ? 'measured' : entry.status,
          isUserOverride: Boolean(override),
          fit,
        };
      });
    }

    return [];
  }, [
    rankings,
    showReferenceList,
    selectedCategory,
    categoryQuery,
    settings.productOverrides,
    settings.uprightOverride,
    settings.clearanceCm,
    activeSpace,
    rankingWeekStart,
    rankingCategoryUrl,
  ]);

  const sortedRows = useMemo(() => {
    const filtered = fitOnly
      ? evaluatedRows.filter((r) => r.fit.verdict === 'ok' || r.fit.verdict === 'tight')
      : evaluatedRows;

    return [...filtered].sort((a, b) => {
      if (sortMode === 'rank') return a.rank - b.rank;
      const vo = verdictOrder(a.fit.verdict) - verdictOrder(b.fit.verdict);
      if (vo !== 0) return vo;
      if (a.rank !== b.rank) return a.rank - b.rank;
      return (b.fit.best?.minMargin ?? -999) - (a.fit.best?.minMargin ?? -999);
    });
  }, [evaluatedRows, fitOnly, sortMode]);

  const summaryCounts = useMemo(() => {
    let ok = 0;
    let tight = 0;
    let no = 0;
    let unknown = 0;
    for (const r of evaluatedRows) {
      if (r.fit.verdict === 'ok') ok++;
      else if (r.fit.verdict === 'tight') tight++;
      else if (r.fit.verdict === 'no') no++;
      else unknown++;
    }
    return { ok, tight, no, unknown, total: evaluatedRows.length };
  }, [evaluatedRows]);

  const firstGenRankCallout = useMemo(() => {
    if (!evaluatedRows.some((r) => r.isGenRank)) return null;
    const byRank = [...evaluatedRows].sort((a, b) => a.rank - b.rank);
    const top1 = byRank[0];
    if (!top1 || top1.fit.verdict !== 'no') return null;
    const nextFit = byRank.find(
      (r) => r.rank > top1.rank && (r.fit.verdict === 'ok' || r.fit.verdict === 'tight'),
    );
    return { top1, nextFit };
  }, [evaluatedRows]);

  const handleSaveProductOverride = (
    rowKey: string,
    override: { modelName: string; dimensions: Dimensions3D; uprightOnly: boolean },
  ) => {
    setSettings((prev) => ({
      ...prev,
      productOverrides: {
        ...prev.productOverrides,
        [rowKey]: override,
      },
    }));
  };

  const handleResetProductOverride = (rowKey: string) => {
    setSettings((prev) => {
      const next = { ...prev.productOverrides };
      delete next[rowKey];
      return { ...prev, productOverrides: next };
    });
  };

  return (
    <div className="min-h-screen flex flex-col text-[#1A1A18]">
      {/* Solid 1px hairline header — no blur, no shadows, 3 clean zones */}
      <header className="sticky top-0 z-30 bg-[#F4F2EC] border-b border-[#D9D5CA]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-[17px] font-bold tracking-[-0.03em] text-[#1A1A18] whitespace-nowrap shrink-0"
          >
            들어갈까요?
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] text-[#63615A]">
            <a href="#space-config" className="hover:text-[#1A1A18] whitespace-nowrap shrink-0">
              공간 설정
            </a>
            <a href="#results" className="hover:text-[#1A1A18] whitespace-nowrap shrink-0">
              판정 표
            </a>
            <a href="#direct-measure" className="hover:text-[#1A1A18] whitespace-nowrap shrink-0">
              직접 재기
            </a>
            <a href="#rules" className="hover:text-[#1A1A18] whitespace-nowrap shrink-0">
              계산 기준
            </a>
          </nav>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 h-8 px-3 border border-[#1A1A18] bg-[#FFFFFF] text-[12px] font-medium text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-[2px]"
          >
            <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            링크 복사
          </button>
        </div>
      </header>

      {/* Main Drafting Workbench — starts immediately with controls & results */}
      <main id="top" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* Compact Tool Title Strip (no marketing hero) */}
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h1 className="text-[20px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#1A1A18]">
            {settings.mode === 'car'
              ? 'AI가 추천한 1위, 내 차에 들어갈까요?'
              : 'AI가 추천한 1위, 우리 집 현관에 들어갈까요?'}
          </h1>
          <a
            href={rankingCategoryUrl || GENRANK_PUBLIC_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            출처: GenRank.com
            <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
          </a>
        </div>

        {copyToast && (
          <div
            role="status"
            className="inline-block text-[12px] font-medium text-[#1B5E3C] border border-[#1B5E3C] bg-[#FFFFFF] px-3 py-1.5"
          >
            {copyToast}
          </div>
        )}

        {/* [공간 선택] */}
        <SpaceSelector
          mode={settings.mode}
          activeSpace={activeSpace}
          isCustomSaved={Boolean(settings.customSpaces[settings.mode])}
          clearanceCm={settings.clearanceCm}
          uprightOverride={settings.uprightOverride}
          onModeChange={(mode) => setSettings((prev) => ({ ...prev, mode }))}
          onSelectPreset={(presetId) => {
            setSettings((prev) => ({
              ...prev,
              carPresetId: prev.mode === 'car' ? presetId : prev.carPresetId,
              homePresetId: prev.mode === 'home' ? presetId : prev.homePresetId,
              customSpaces: { ...prev.customSpaces, [prev.mode]: null },
            }));
          }}
          onSaveCustomSpace={(space) => {
            setSettings((prev) => ({
              ...prev,
              customSpaces: { ...prev.customSpaces, [prev.mode]: space },
            }));
          }}
          onResetCustomSpace={() => {
            setSettings((prev) => ({
              ...prev,
              customSpaces: { ...prev.customSpaces, [prev.mode]: null },
            }));
          }}
          onClearanceChange={(cm) => setSettings((prev) => ({ ...prev, clearanceCm: cm }))}
          onUprightOverrideChange={(val) => setSettings((prev) => ({ ...prev, uprightOverride: val }))}
        />

        {/* [카테고리] + [판정 결과] */}
        <section id="results" className="space-y-4">
          <div className="space-y-3">
            <div className="text-[11px] font-semibold text-[#63615A]">
              02. 카테고리 선택 및 순위 조회 (GenRank 한국어 지수)
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-2.5">
              <form onSubmit={handleSearchSubmit} className="flex items-stretch gap-2 w-full md:max-w-sm">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#63615A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={categoryQuery}
                    onChange={(e) => setCategoryQuery(e.target.value)}
                    placeholder="카테고리 검색 (예: 유모차)"
                    className="w-full h-11 pl-9 pr-3 border border-[#D9D5CA] bg-[#FFFFFF] text-[14px] text-[#1A1A18] rounded-[2px] focus:border-[#1A1A18]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 h-11 border border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] text-[13px] font-medium hover:bg-[#33332F] cursor-pointer whitespace-nowrap shrink-0 rounded-[2px]"
                >
                  조회
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5" aria-label="빠른 카테고리">
                {QUICK_CATEGORIES.map((item) => {
                  const active =
                    selectedCategory?.key === item.categoryKey &&
                    categoryQuery.trim() === item.label;
                  return (
                    <button
                      key={`${item.categoryKey}-${item.label}`}
                      type="button"
                      onClick={() => handleQuickCategory(item)}
                      className={`h-9 px-2.5 text-[12px] border transition-colors cursor-pointer whitespace-nowrap rounded-[2px] ${
                        active
                          ? 'border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] font-medium'
                          : 'border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] hover:border-[#1A1A18] hover:text-[#1A1A18]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {categories.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <span className="text-[#63615A]">검색된 항목:</span>
                {categories.slice(0, 8).map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => loadRankingsForCategory(cat)}
                    className={`px-2 py-1 border-b cursor-pointer whitespace-nowrap ${
                      selectedCategory?.key === cat.key
                        ? 'border-[#1A1A18] text-[#1A1A18] font-semibold'
                        : 'border-transparent text-[#63615A] hover:text-[#1A1A18]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {apiError && (
            <ApiNoticeBanner
              error={apiError}
              showingReference={showReferenceList}
              onRetry={() => {
                if (selectedCategory?.key) {
                  loadRankingsForCategory(selectedCategory);
                } else {
                  searchCategories(categoryQuery);
                }
              }}
              onUseReferenceList={() => setShowReferenceList(true)}
              onJumpToDirectMeasure={() => {
                const el = document.getElementById('direct-measure');
                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                setTimeout(() => {
                  document.getElementById('quick-measure-width')?.focus({ preventScroll: true });
                }, 350);
              }}
            />
          )}

          {/* Static quiet loading state (no pulse animation) */}
          {(loadingCategories || loadingRankings) && (
            <div className="border-t border-b border-[#D9D5CA] py-6 text-center text-[13px] text-[#63615A]">
              GenRank 한국어 순위와 질문을 불러오는 중입니다.
            </div>
          )}

          {/* Empty state */}
          {!loadingCategories && !loadingRankings && !apiError && evaluatedRows.length === 0 && (
            <div className="border-t border-b border-[#D9D5CA] py-8 text-center space-y-2">
              <p className="text-[14px] font-medium text-[#1A1A18]">
                ‘{categoryQuery}’에 해당하는 GenRank 순위 결과가 없습니다.
              </p>
              <p className="text-[12px] text-[#63615A]">
                다른 키워드로 조회하거나 아래 버튼으로 참고 규격 계산기를 열 수 있습니다.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowReferenceList(true)}
                  className="h-10 px-4 text-[12px] font-medium border border-[#1A1A18] bg-[#FFFFFF] text-[#1A1A18] hover:bg-[#EAE7DF] cursor-pointer rounded-[2px]"
                >
                  참고 규격 목록 보기 (GenRank 순위 아님)
                </button>
              </div>
            </div>
          )}

          {/* Populated Checklist / Drafting Table Rows with Inline Accordion */}
          {!loadingCategories && !loadingRankings && evaluatedRows.length > 0 && (
            <div className="space-y-3 pt-1">
              {firstGenRankCallout && (
                <div className="border border-[#A62E22] bg-[#FFFFFF] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[13px]">
                  <p className="text-[#1A1A18] leading-relaxed">
                    <strong className="text-[#A62E22] font-semibold">AI 1위 {firstGenRankCallout.top1.brand}</strong>
                    은(는) {firstGenRankCallout.top1.fit.best?.limitingFactor} 기준{' '}
                    <span className="font-mono tabular-nums font-semibold text-[#A62E22]">
                      {formatCm(firstGenRankCallout.top1.fit.best?.minMargin ?? 0, true)}
                    </span>{' '}
                    부족합니다.
                    {firstGenRankCallout.nextFit ? (
                      <>
                        {' '}
                        <ArrowRight className="inline w-3.5 h-3.5 mx-0.5 text-[#63615A]" strokeWidth={1.5} aria-hidden="true" />
                        다음 순위:{' '}
                        <strong className="text-[#1B5E3C]">
                          AI {firstGenRankCallout.nextFit.rank}위 {firstGenRankCallout.nextFit.brand}
                        </strong>
                      </>
                    ) : (
                      ' 현재 등록된 치수 중 들어가는 다음 순위 제품이 없습니다.'
                    )}
                  </p>
                  {firstGenRankCallout.nextFit && (
                    <button
                      type="button"
                      onClick={() => setExpandedRowKey(firstGenRankCallout.nextFit!.rowKey)}
                      className="h-8 px-3 border border-[#1B5E3C] text-[#1B5E3C] text-[12px] font-medium hover:bg-[#1B5E3C] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto rounded-[2px]"
                    >
                      도면 열기
                    </button>
                  )}
                </div>
              )}

              {/* Table Header Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#63615A]">
                  {showReferenceList ? (
                    <span className="font-semibold text-[#A35B0E]">
                      참고 규격 목록 (GenRank 순위 아님)
                    </span>
                  ) : (
                    <>
                      <span className="font-bold text-[#1A1A18]">
                        {selectedCategory?.name || categoryQuery}
                      </span>
                      {rankingWeekStart && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">측정 주 {rankingWeekStart}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <a
                        href={rankingCategoryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 hover:text-[#1A1A18]"
                      >
                        출처: GenRank.com
                      </a>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    전체 {summaryCounts.total} · 여유 {summaryCounts.ok} · 빠듯함 {summaryCounts.tight} · 불가 {summaryCounts.no}
                    {summaryCounts.unknown > 0 ? ` · 미등록 ${summaryCounts.unknown}` : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex border border-[#D9D5CA] bg-[#FFFFFF] text-[12px]">
                    <button
                      type="button"
                      onClick={() => setSortMode('fit')}
                      className={`px-2.5 h-8 cursor-pointer whitespace-nowrap ${
                        sortMode === 'fit'
                          ? 'bg-[#1A1A18] text-[#FFFFFF] font-medium'
                          : 'text-[#63615A] hover:text-[#1A1A18]'
                      }`}
                    >
                      적합 우선
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortMode('rank')}
                      className={`px-2.5 h-8 border-l border-[#D9D5CA] cursor-pointer whitespace-nowrap ${
                        sortMode === 'rank'
                          ? 'bg-[#1A1A18] text-[#FFFFFF] font-medium'
                          : 'text-[#63615A] hover:text-[#1A1A18]'
                      }`}
                    >
                      {showReferenceList ? '기본 순' : 'AI 원순위'}
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-1.5 border border-[#D9D5CA] bg-[#FFFFFF] px-2.5 h-8 text-[12px] text-[#1A1A18] cursor-pointer whitespace-nowrap select-none rounded-[2px]">
                    <input
                      type="checkbox"
                      checked={fitOnly}
                      onChange={(e) => setFitOnly(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#1A1A18]"
                    />
                    들어가는 것만
                  </label>
                </div>
              </div>

              {/* 1px Horizontal-Rule Checklist / Accordion Table */}
              <div className="border-b border-[#D9D5CA]">
                {sortedRows.length === 0 ? (
                  <div className="border-t border-[#D9D5CA] py-8 text-center text-[13px] text-[#63615A]">
                    현재 조건({activeSpace.name}, 여유 간격 {formatCm(settings.clearanceCm)})에 들어가는 항목이 없습니다.
                  </div>
                ) : (
                  sortedRows.map((row, idx) => (
                    <ResultRowAccordion
                      key={row.rowKey}
                      displayIndex={idx + 1}
                      row={row}
                      space={activeSpace}
                      clearanceCm={settings.clearanceCm}
                      questions={questions}
                      expanded={expandedRowKey === row.rowKey}
                      onToggle={() =>
                        setExpandedRowKey((prev) => (prev === row.rowKey ? null : row.rowKey))
                      }
                      onSaveOverride={handleSaveProductOverride}
                      onResetOverride={handleResetProductOverride}
                      onCopyShareLink={handleCopyShareLink}
                    />
                  ))
                )}
              </div>

              <p className="text-[11px] text-[#63615A]">
                각 행을 누르면 아래로 펼쳐져 실제 비율의 1px SVG 도면, 6방향 회전표, 치수 직접 수정 란이 나타납니다.
              </p>

              {/* Related GenRank Questions */}
              {!showReferenceList && questions.length > 0 && (
                <div className="pt-4 border-t border-[#D9D5CA] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-bold text-[#1A1A18]">GenRank 측정 질문</span>
                    <a
                      href={rankingCategoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2"
                    >
                      출처: GenRank.com
                    </a>
                  </div>
                  <div className="divide-y divide-[#EAE7DF] text-[12px] text-[#63615A]">
                    {questions.slice(0, 6).map((q) => (
                      <div key={q.id} className="py-2">
                        {q.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Direct Measure Section */}
        <QuickMeasureBox
          space={activeSpace}
          clearanceCm={settings.clearanceCm}
          uprightOverride={settings.uprightOverride}
        />

        {/* Calculation Rules */}
        <section id="rules" className="border-t border-[#D9D5CA] pt-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-[12px] text-[#63615A] leading-relaxed">
          <div className="space-y-1">
            <h2 className="text-[13px] font-bold text-[#1A1A18]">01. 회전과 개구부 검사</h2>
            <p>
              제품 가로 · 깊이 · 높이를 6가지 방향으로 돌려 내부 적재 공간과 입구(개구부)를 따로 검사합니다.
              세워서 운반 필수 항목은 높이 축 고정 2방향만 계산합니다.
            </p>
          </div>
          <div className="space-y-1">
            <h2 className="text-[13px] font-bold text-[#1A1A18]">02. 여유 간격 판정 기준</h2>
            <p className="tabular-nums">
              모든 축에 여유 간격(기본 3.0 cm)을 먼저 뺍니다. 최소 여유가 5.0 cm 이상이면{' '}
              <strong className="text-[#1B5E3C] whitespace-nowrap">여유</strong>, 0.0~4.9 cm이면{' '}
              <strong className="text-[#A35B0E] whitespace-nowrap">빠듯함</strong>, 0.0 cm 미만이면{' '}
              <strong className="text-[#A62E22] whitespace-nowrap">불가</strong>로 표기합니다.
            </p>
          </div>
          <div className="space-y-1">
            <h2 className="text-[13px] font-bold text-[#1A1A18]">03. 치수 출처와 저장</h2>
            <p>
              트렁크 개구부처럼 공식 cm 표기가 없는 값은 참고치(실측 권장)로 구분합니다.
              직접 수정한 치수는 이 브라우저의 localStorage에만 저장됩니다.
            </p>
          </div>
        </section>
      </main>

      {/* Quiet drafting footer */}
      <footer className="border-t border-[#D9D5CA] mt-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[12px] text-[#63615A]">
          <div>
            들어갈까요? · 데이터 출처:{' '}
            <a
              href={GENRANK_PUBLIC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1A1A18] underline underline-offset-2 font-medium"
            >
              GenRank.com
            </a>{' '}
            (한국어 지수 API v2)
          </div>
          <div>구매·배송 전 실제 모델명과 문틀 · 트림 돌출부 치수를 다시 재어 확인하세요.</div>
        </div>
      </footer>
    </div>
  );
}
