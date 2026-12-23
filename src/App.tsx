import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, ExternalLink, RefreshCw, Ruler, Search, X } from 'lucide-react';
import {
  matchProductDimension,
  PRODUCT_DIMENSIONS,
  SPACE_PRESETS,
  STATUS_LABELS,
} from './data/dimensions.ts';
import { describeFitResult, evaluateFit, formatCm, formatDims3D } from './lib/fitEngine.ts';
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
import { ProductThumbnailSvg } from './components/DraftingThumbnails.tsx';
import { SpaceSelector } from './components/SpaceSelector.tsx';
import { Step3ResultPanel } from './components/Step3ResultPanel.tsx';
import { VerdictTag } from './components/VerdictTag.tsx';

const STORAGE_KEY = 'fitcheck_kr_settings_v1';
const DIRECT_MEASURE_KEY = 'direct:custom-box';

interface ItemFilterChip {
  id: string;
  label: string;
  categoryKey?: string;
  matchKeywords: string[];
  searchQuery: string;
}

const MODE_CHIPS: Record<SpaceMode, ItemFilterChip[]> = {
  car: [
    { id: 'all', label: '전체', matchKeywords: [], searchQuery: '' },
    { id: 'stroller', label: '유모차', categoryKey: 'products-baby-strollers', matchKeywords: ['유모차', 'stroller', '요요', 'yoyo', '부가부', 'bugaboo', '프리암', 'priam', '에어', 'joolz', '스토케', 'stokke', '싸이벡스'], searchQuery: '유모차' },
    { id: 'carseat', label: '카시트', categoryKey: 'products-baby-strollers', matchKeywords: ['카시트', 'carseat', 'isofix', 'solution', 'sirona', '조이', '아이스핀', '브라이택스', '순성'], searchQuery: '카시트' },
    { id: 'luggage', label: '캐리어', categoryKey: 'products-fashion-luggage', matchKeywords: ['캐리어', 'luggage', '리모와', 'rimowa', '샘소나이트', 'samsonite', '투미', 'tumi'], searchQuery: '여행 캐리어' },
    { id: 'camping', label: '캠핑', categoryKey: 'products-sports-camping', matchKeywords: ['캠핑', 'camping', '헬리녹스', 'helinox', '스노우피크', 'snow peak', '예티', 'yeti', '체어', '테이블', '텐트', '쿨러', 'igt'], searchQuery: '캠핑용품' },
    { id: 'golf', label: '골프백', matchKeywords: ['골프', 'golf', '캐디백', '타이틀리스트', '캘러웨이', '테일러메이드'], searchQuery: '골프백' },
  ],
  home: [
    { id: 'all', label: '전체', matchKeywords: [], searchQuery: '' },
    { id: 'fridge', label: '냉장고', categoryKey: 'products-home-appliances-major', matchKeywords: ['냉장고', 'fridge', '오브제', '비스포크', 't876', 'm626'], searchQuery: '냉장고' },
    { id: 'washer', label: '세탁기', categoryKey: 'products-home-appliances-major', matchKeywords: ['세탁', '건조', '워시타워', 'washer', '트롬', '그랑데'], searchQuery: '세탁기' },
    { id: 'tv', label: 'TV', categoryKey: 'products-electronics-tvs', matchKeywords: ['tv', 'oled', 'qled', 'qn65', 'qn75', '티비'], searchQuery: 'TV' },
    { id: 'robovac', label: '로봇청소기', categoryKey: 'products-home-vacuums', matchKeywords: ['로봇청소기', '청소기', '로보락', 'roborock', '드리미', '에코백스', 's8'], searchQuery: '로봇청소기' },
  ],
};

type ListViewMode = 'verified' | 'all' | 'rank';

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
      productOverrides:
        parsed.productOverrides && typeof parsed.productOverrides === 'object'
          ? parsed.productOverrides
          : {},
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function readInitialQueryParams() {
  if (typeof window === 'undefined') {
    return { mode: null, spaceId: null, cat: '', key: '', clearance: null };
  }
  const sp = new URLSearchParams(window.location.search);
  const modeParam = sp.get('mode');
  const carParam = sp.get('car') || sp.get('space');
  const catParam = sp.get('cat') || '';
  const keyParam = sp.get('key') || '';
  const clrParam = sp.get('clearance');

  return {
    mode: modeParam === 'home' ? ('home' as SpaceMode) : modeParam === 'car' ? ('car' as SpaceMode) : null,
    spaceId: carParam,
    cat: catParam,
    key: keyParam,
    clearance:
      clrParam !== null && Number.isFinite(Number(clrParam))
        ? Math.max(0, Math.min(20, Number(clrParam)))
        : null,
  };
}

function verdictOrder(verdict: EvaluatedRow['fit']['verdict']): number {
  if (verdict === 'ok') return 0;
  if (verdict === 'tight') return 1;
  if (verdict === 'no') return 2;
  return 3;
}

function inferCategoryMode(categoryHint: string): SpaceMode {
  const h = categoryHint.toLowerCase();
  if (h.includes('냉장고') || h.includes('세탁') || h.includes('tv') || h.includes('로봇청소기') || h.includes('청소기')) {
    return 'home';
  }
  return 'car';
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

  const [itemSearch, setItemSearch] = useState<string>(() => readInitialQueryParams().cat || '');
  const [activeChipId, setActiveChipId] = useState<string>('all');
  const [listViewMode, setListViewMode] = useState<ListViewMode>('verified');

  const [selectedCategory, setSelectedCategory] = useState<GenRankCategory | null>(null);
  const [rankings, setRankings] = useState<GenRankRankingItem[]>([]);
  const [rankingWeekStart, setRankingWeekStart] = useState<string | undefined>(undefined);
  const [rankingCategoryUrl, setRankingCategoryUrl] = useState<string>(GENRANK_PUBLIC_URL);
  const [questions, setQuestions] = useState<GenRankQuestion[]>([]);
  const [apiError, setApiError] = useState<ApiErrorInfo | null>(null);
  const [loadingRankings, setLoadingRankings] = useState(false);

  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState<string>('');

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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    params.set('mode', settings.mode);
    params.set('car', activeSpace.id);
    if (itemSearch.trim()) params.set('cat', itemSearch.trim());
    if (selectedCategory?.key) params.set('key', selectedCategory.key);
    if (settings.clearanceCm !== 3) params.set('clearance', String(settings.clearanceCm));
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  }, [settings.mode, activeSpace.id, itemSearch, selectedCategory?.key, settings.clearanceCm]);

  const loadRankingsByKey = useCallback(async (category: GenRankCategory) => {
    setSelectedCategory(category);
    setLoadingRankings(true);
    setApiError(null);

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

  const searchAndLoadCategory = useCallback(
    async (query: string) => {
      if (!query.trim()) return;
      setLoadingRankings(true);
      setApiError(null);
      const res = await fetchGenRankCategories(query.trim());
      if (!res.ok) {
        setLoadingRankings(false);
        setApiError(res.error);
        return;
      }
      if (res.data.length === 0) {
        setLoadingRankings(false);
        return;
      }
      await loadRankingsByKey(res.data[0]);
    },
    [loadRankingsByKey],
  );

  // Load initial GenRank category rankings silently on first visit
  useEffect(() => {
    const qp = readInitialQueryParams();
    if (qp.key) {
      loadRankingsByKey({
        key: qp.key,
        name: qp.cat || qp.key,
        genrankUrl: `${GENRANK_PUBLIC_URL}/ko/categories/${encodeURIComponent(qp.key)}`,
      });
    } else {
      const initialKey =
        (qp.mode ?? settings.mode) === 'home'
          ? 'products-electronics-tvs'
          : 'products-baby-strollers';
      const initialLabel =
        (qp.mode ?? settings.mode) === 'home' ? 'TV' : '유모차';
      loadRankingsByKey({
        key: initialKey,
        name: initialLabel,
        genrankUrl: `${GENRANK_PUBLIC_URL}/ko/categories/${encodeURIComponent(initialKey)}`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleModeChange = (nextMode: SpaceMode) => {
    if (nextMode === settings.mode) return;
    setSettings((prev) => ({ ...prev, mode: nextMode }));
    setActiveChipId('all');
    setItemSearch('');
    setSelectedRowKey(null);
    const defaultKey = nextMode === 'home' ? 'products-electronics-tvs' : 'products-baby-strollers';
    const defaultName = nextMode === 'home' ? 'TV' : '유모차';
    loadRankingsByKey({
      key: defaultKey,
      name: defaultName,
      genrankUrl: `${GENRANK_PUBLIC_URL}/ko/categories/${encodeURIComponent(defaultKey)}`,
    });
  };

  const handleChipSelect = (chip: ItemFilterChip) => {
    setActiveChipId(chip.id);
    if (chip.id === 'all') return;
    if (chip.categoryKey && selectedCategory?.key !== chip.categoryKey) {
      loadRankingsByKey({
        key: chip.categoryKey,
        name: chip.label,
        genrankUrl: `${GENRANK_PUBLIC_URL}/ko/categories/${encodeURIComponent(chip.categoryKey)}`,
      });
    } else if (!chip.categoryKey && chip.searchQuery) {
      searchAndLoadCategory(chip.searchQuery);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyToast('결과 링크를 복사했습니다.');
    } catch {
      setCopyToast('주소창의 주소를 복사해 공유하세요.');
    }
    setTimeout(() => setCopyToast(''), 2600);
  };

  // Build unified item list: live GenRank rankings + verified catalog products (never inventing fake specs)
  const { allRows, directMeasureRow } = useMemo(() => {
    const catHint = selectedCategory?.name || '';
    const genRankRows: EvaluatedRow[] = rankings.map((item) => {
      const rowKey = `gr:${selectedCategory?.key || 'cat'}:${item.id}`;
      const override = settings.productOverrides[rowKey];
      const matched = override ? null : matchProductDimension(item.name, catHint);

      const dimensions = override ? override.dimensions : matched ? matched.dimensions : null;
      const modelName = override ? override.modelName : matched ? matched.modelName : '치수 미등록';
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
          ? '사용자 직접 입력 (이 브라우저에 저장)'
          : matched
            ? matched.source
            : '대표 모델 치수 미등록',
        sourceUrl: matched?.sourceUrl,
        status: override ? 'measured' : matched ? matched.status : 'unregistered',
        isUserOverride: Boolean(override),
        fit,
      };
    });

    // Collect IDs of catalog entries already matched in GenRank rankings so we don't duplicate them
    const matchedCatalogKeys = new Set<string>();
    for (const r of genRankRows) {
      if (r.modelName && r.modelName !== '치수 미등록') {
        matchedCatalogKeys.add(r.modelName.toLowerCase());
      }
    }

    const catalogRows: EvaluatedRow[] = PRODUCT_DIMENSIONS.filter(
      (entry) =>
        inferCategoryMode(entry.categoryHint) === settings.mode &&
        !matchedCatalogKeys.has(entry.modelName.toLowerCase()),
    ).map((entry, idx) => {
      const rowKey = `cat:${entry.id}`;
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
        source: override ? '사용자 직접 입력 (이 브라우저에 저장)' : entry.source,
        sourceUrl: override ? undefined : entry.sourceUrl,
        status: override ? 'measured' : entry.status,
        isUserOverride: Boolean(override),
        fit,
      };
    });

    // Dedicated direct-measure row stored in browser overrides
    const directOverride = settings.productOverrides[DIRECT_MEASURE_KEY];
    const directDims: Dimensions3D | null = directOverride ? directOverride.dimensions : null;
    const directUpright =
      settings.uprightOverride !== null
        ? settings.uprightOverride
        : directOverride
          ? directOverride.uprightOnly
          : false;
    const directRow: EvaluatedRow = {
      rowKey: DIRECT_MEASURE_KEY,
      rank: 0,
      brand: '직접 입력한 물건',
      isGenRank: false,
      modelName: directOverride ? directOverride.modelName : '치수 미등록',
      dimensions: directDims,
      defaultUprightOnly: directOverride ? directOverride.uprightOnly : false,
      measureNote: '사용자 직접 입력',
      source: '사용자 직접 입력 (이 브라우저에 저장)',
      status: directOverride ? 'measured' : 'unregistered',
      isUserOverride: Boolean(directOverride),
      fit: evaluateFit(directDims, activeSpace, {
        clearanceCm: settings.clearanceCm,
        uprightOnly: directUpright,
      }),
    };

    return {
      allRows: [...genRankRows, ...catalogRows],
      directMeasureRow: directRow,
    };
  }, [
    rankings,
    selectedCategory,
    settings.mode,
    settings.productOverrides,
    settings.uprightOverride,
    settings.clearanceCm,
    activeSpace,
    rankingWeekStart,
    rankingCategoryUrl,
  ]);

  const activeChips = MODE_CHIPS[settings.mode];
  const activeChip = activeChips.find((c) => c.id === activeChipId) ?? activeChips[0];

  const filteredRows = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();

    let rows = allRows.filter((r) => {
      // Chip filter
      if (activeChip && activeChip.id !== 'all') {
        const hay = `${r.brand} ${r.modelName} ${r.measureNote}`.toLowerCase();
        // Keep GenRank rows if the chip matches the loaded category, otherwise match keywords
        const inLoadedCat = Boolean(activeChip.categoryKey && selectedCategory?.key === activeChip.categoryKey && r.isGenRank);
        if (!inLoadedCat && !activeChip.matchKeywords.some((kw) => hay.includes(kw.toLowerCase()))) {
          return false;
        }
      }
      // Search input real-time filter across brand, model name, and notes
      if (q) {
        const hay = `${r.brand} ${r.modelName} ${r.measureNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (listViewMode === 'verified') {
      rows = rows.filter((r) => r.dimensions !== null);
      return [...rows].sort((a, b) => {
        const vo = verdictOrder(a.fit.verdict) - verdictOrder(b.fit.verdict);
        if (vo !== 0) return vo;
        if (a.isGenRank !== b.isGenRank) return a.isGenRank ? -1 : 1;
        return (b.fit.best?.minMargin ?? -999) - (a.fit.best?.minMargin ?? -999);
      });
    }

    if (listViewMode === 'rank') {
      const onlyGr = rows.filter((r) => r.isGenRank);
      const source = onlyGr.length > 0 ? onlyGr : rows;
      return [...source].sort((a, b) => a.rank - b.rank);
    }

    // 'all': show verified fitting first, then remaining GenRank & unregistered honestly
    return [...rows].sort((a, b) => {
      const vo = verdictOrder(a.fit.verdict) - verdictOrder(b.fit.verdict);
      if (vo !== 0) return vo;
      if (a.isGenRank !== b.isGenRank) return a.isGenRank ? -1 : 1;
      return a.rank - b.rank;
    });
  }, [allRows, activeChip, itemSearch, listViewMode, selectedCategory?.key]);

  const counts = useMemo(() => {
    const verified = allRows.filter((r) => r.dimensions !== null).length;
    const genrank = allRows.filter((r) => r.isGenRank).length;
    return { total: allRows.length, verified, genrank };
  }, [allRows]);

  const selectedRow: EvaluatedRow | null = useMemo(() => {
    if (selectedRowKey === DIRECT_MEASURE_KEY) return directMeasureRow;
    if (selectedRowKey) {
      const found = allRows.find((r) => r.rowKey === selectedRowKey);
      if (found) return found;
    }
    return filteredRows[0] ?? null;
  }, [selectedRowKey, directMeasureRow, allRows, filteredRows]);

  const firstGenRankCallout = useMemo(() => {
    const byRank = allRows.filter((r) => r.isGenRank).sort((a, b) => a.rank - b.rank);
    const top1 = byRank[0];
    if (!top1 || top1.fit.verdict !== 'no') return null;
    const nextFit = byRank.find(
      (r) => r.rank > top1.rank && (r.fit.verdict === 'ok' || r.fit.verdict === 'tight'),
    );
    return { top1, nextFit };
  }, [allRows]);

  const jumpToStep3 = (rowKey: string) => {
    setSelectedRowKey(rowKey);
    requestAnimationFrame(() => {
      document.getElementById('step-3-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSaveOverride = (
    rowKey: string,
    override: { modelName: string; dimensions: Dimensions3D; uprightOnly: boolean },
  ) => {
    setSettings((prev) => ({
      ...prev,
      productOverrides: { ...prev.productOverrides, [rowKey]: override },
    }));
  };

  const handleResetOverride = (rowKey: string) => {
    setSettings((prev) => {
      const next = { ...prev.productOverrides };
      delete next[rowKey];
      return { ...prev, productOverrides: next };
    });
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col text-[#1A1A18]">
      {/* Solid 1px hairline header — centered title */}
      <header className="sticky top-0 z-30 bg-[#F4F2EC] border-b border-[#D9D5CA] w-full">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-13 flex items-center justify-center min-w-0">
          <a
            href="#top"
            className="text-[17px] sm:text-[18px] font-bold tracking-[-0.03em] text-[#1A1A18] whitespace-nowrap shrink-0"
          >
            들어갈까요?
          </a>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-4xl w-full min-w-0 mx-auto px-3.5 sm:px-6 py-5 sm:py-6 space-y-5">
        {/* Clean, honest title block */}
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#1A1A18] break-keep">
              {settings.mode === 'car' ? '내 차에 들어갈까요?' : '우리 집에 들어갈까요?'}
            </h1>
            <a
              href={rankingCategoryUrl || GENRANK_PUBLIC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[12px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              출처: GenRank.com
              <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
          <p className="text-[13px] text-[#63615A] break-keep">
            GenRank 추천 지수 × 실측·참고 치수로 바로 확인
          </p>
        </div>

        {copyToast && (
          <div
            role="status"
            className="inline-block text-[12px] font-medium text-[#1B5E3C] border border-[#1B5E3C] bg-[#FFFFFF] px-3 py-1.5"
          >
            {copyToast}
          </div>
        )}

        {/* STEP 1. 내 차(또는 문) 고르기 */}
        <SpaceSelector
          mode={settings.mode}
          activeSpace={activeSpace}
          isCustomSaved={Boolean(settings.customSpaces[settings.mode])}
          clearanceCm={settings.clearanceCm}
          uprightOverride={settings.uprightOverride}
          onModeChange={handleModeChange}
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

        {/* STEP 2. 넣을 물건 고르기 */}
        <section
          id="step-2-items"
          className="border border-[#D9D5CA] bg-[#FFFFFF] p-3.5 sm:p-4 space-y-3.5 scroll-mt-16 min-w-0"
        >
          {/* Header + Direct Measure Shortcut */}
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-mono text-[11px] font-semibold text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-2 py-0.5 shrink-0">
                STEP 2
              </span>
              <h2 className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18] break-keep">
                넣을 물건 고르기
              </h2>
            </div>

            <button
              type="button"
              onClick={() => jumpToStep3(DIRECT_MEASURE_KEY)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 border border-[#1A1A18] bg-[#FFFFFF] text-[12px] font-medium text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-[2px]"
            >
              <Ruler className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              직접 가로·깊이·높이 입력하기
            </button>
          </div>

          {/* Real-time product/brand search input */}
          <div className="flex items-stretch gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#63615A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                type="search"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder={
                  settings.mode === 'car'
                    ? '제품명·브랜드 검색 (예: 요요, 부가부, 리모와, 캠핑 의자)'
                    : '제품명·브랜드 검색 (예: OLED65C4, 로보락, 오브제)'
                }
                className="w-full h-11 pl-9 pr-8 border border-[#D9D5CA] bg-[#FAF9F5] text-[13px] sm:text-[14px] text-[#1A1A18] rounded-[2px] focus:border-[#1A1A18] focus:bg-[#FFFFFF]"
              />
              {itemSearch && (
                <button
                  type="button"
                  onClick={() => setItemSearch('')}
                  aria-label="검색어 지우기"
                  className="w-7 h-7 inline-flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-[#63615A] hover:text-[#1A1A18] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              )}
            </div>
            {itemSearch.trim() && (
              <button
                type="button"
                onClick={() => searchAndLoadCategory(itemSearch)}
                title="GenRank에서 해당 키워드 순위 불러오기"
                className="px-3 h-11 border border-[#D9D5CA] bg-[#FFFFFF] text-[12px] font-medium text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer whitespace-nowrap shrink-0 rounded-[2px] inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">외부 조회</span>
              </button>
            )}
          </div>

          {/* Mode-exclusive item filter chips (1 horizontal scroll row) */}
          <div className="w-full max-w-full overflow-x-auto pb-1">
            <div className="flex flex-nowrap items-center gap-1.5 min-w-max" role="tablist" aria-label="품목 필터">
              {activeChips.map((chip) => {
                const active = activeChipId === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleChipSelect(chip)}
                    className={`h-8 px-3 text-[12px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-[2px] ${
                      active
                        ? 'border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] font-medium'
                        : 'border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] hover:border-[#1A1A18] hover:text-[#1A1A18]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* View Mode Toggle + Metadata Row (wrapped cleanly on 360px mobile) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1 min-w-0">
            <div className="inline-flex flex-wrap gap-1 self-start max-w-full" role="group" aria-label="목록 보기 기준">
              {([
                ['verified', `치수 확인됨 (${counts.verified})`],
                ['all', `전체 (${counts.total})`],
                ['rank', `GenRank 원순위 (${counts.genrank})`],
              ] as Array<[ListViewMode, string]>).map(([modeKey, label]) => {
                const active = listViewMode === modeKey;
                return (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => setListViewMode(modeKey)}
                    className={`px-2.5 h-8 text-[11px] border rounded-[2px] cursor-pointer whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] font-medium'
                        : 'border-[#D9D5CA] bg-[#FAF9F5] text-[#63615A] hover:border-[#1A1A18] hover:text-[#1A1A18]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#63615A] min-w-0 break-keep">
              {selectedCategory && rankings.length > 0 && (
                <>
                  <span className="truncate max-w-[180px]">{selectedCategory.name}</span>
                  {rankingWeekStart && (
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      · {rankingWeekStart}
                    </span>
                  )}
                </>
              )}
              {loadingRankings && <span>추천 지수 불러오는 중…</span>}
            </div>
          </div>

          {apiError && (
            <ApiNoticeBanner
              error={apiError}
              showingReference
              onRetry={() => {
                if (selectedCategory?.key) loadRankingsByKey(selectedCategory);
                else searchAndLoadCategory(itemSearch || (settings.mode === 'home' ? 'TV' : '유모차'));
              }}
              onUseReferenceList={() => setListViewMode('verified')}
              onJumpToDirectMeasure={() => jumpToStep3(DIRECT_MEASURE_KEY)}
            />
          )}

          {firstGenRankCallout && (
            <div className="border border-[#A62E22] bg-[#FAF9F5] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] min-w-0">
              <p className="text-[#1A1A18] leading-snug break-keep min-w-0">
                <strong className="text-[#A62E22]">GenRank #1 {firstGenRankCallout.top1.brand}</strong>
                은(는) {firstGenRankCallout.top1.fit.best?.limitingFactor}{' '}
                <span className="font-mono tabular-nums text-[#A62E22] font-semibold">
                  {formatCm(firstGenRankCallout.top1.fit.best?.minMargin ?? 0, true)}
                </span>{' '}
                부족.
                {firstGenRankCallout.nextFit && (
                  <>
                    {' '}
                    <ArrowRight className="inline w-3 h-3 mx-0.5 text-[#63615A]" strokeWidth={1.5} aria-hidden="true" />
                    대안:{' '}
                    <strong className="text-[#1B5E3C]">
                      #{firstGenRankCallout.nextFit.rank} {firstGenRankCallout.nextFit.brand}
                    </strong>
                  </>
                )}
              </p>
              {firstGenRankCallout.nextFit && (
                <button
                  type="button"
                  onClick={() => jumpToStep3(firstGenRankCallout.nextFit!.rowKey)}
                  className="h-7 px-2.5 border border-[#1B5E3C] text-[#1B5E3C] text-[11px] font-medium hover:bg-[#1B5E3C] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap shrink-0 rounded-[2px]"
                >
                  확인하기
                </button>
              )}
            </div>
          )}

          {/* Item Picker List */}
          {filteredRows.length === 0 ? (
            <div className="border-t border-b border-[#EAE7DF] py-7 text-center space-y-2.5">
              <p className="text-[13px] font-medium text-[#1A1A18] break-keep">
                {itemSearch.trim()
                  ? `‘${itemSearch.trim()}’와 일치하는 항목이 없습니다.`
                  : '현재 조건에 맞는 등록 항목이 없습니다.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {listViewMode === 'verified' && counts.total > counts.verified && (
                  <button
                    type="button"
                    onClick={() => setListViewMode('all')}
                    className="h-9 px-3 border border-[#D9D5CA] bg-[#FFFFFF] text-[12px] text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer rounded-[2px]"
                  >
                    전체 보기 ({counts.total})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => jumpToStep3(DIRECT_MEASURE_KEY)}
                  className="h-9 px-3 border border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] text-[12px] font-medium cursor-pointer rounded-[2px]"
                >
                  직접 가로·깊이·높이 입력하기
                </button>
              </div>
            </div>
          ) : (
            <div className="border-t border-b border-[#D9D5CA] divide-y divide-[#EAE7DF] max-h-[420px] overflow-y-auto">
              {filteredRows.map((row) => {
                const isSelected = selectedRow?.rowKey === row.rowKey;
                const marginColor =
                  row.fit.verdict === 'ok'
                    ? 'text-[#1B5E3C]'
                    : row.fit.verdict === 'tight'
                      ? 'text-[#A35B0E]'
                      : row.fit.verdict === 'no'
                        ? 'text-[#A62E22]'
                        : 'text-[#63615A]';

                return (
                  <button
                    key={row.rowKey}
                    type="button"
                    onClick={() => jumpToStep3(row.rowKey)}
                    className={`w-full min-w-0 py-3 px-2 sm:px-3 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F4F2EC]' : 'bg-[#FFFFFF] hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <ProductThumbnailSvg
                        categoryHint={row.isGenRank ? (activeChip?.id !== 'all' ? activeChip.label : selectedCategory?.name || '') : ''}
                        label={`${row.brand} ${row.modelName} ${row.measureNote || ''}`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                          {row.isGenRank && (
                            <span className="font-mono tabular-nums text-[10px] font-medium text-[#63615A] bg-[#F4F2EC] border border-[#D9D5CA] px-1.5 py-0.5 leading-none whitespace-nowrap shrink-0">
                              GenRank #{row.rank}
                            </span>
                          )}
                          <span className="text-[14px] font-bold text-[#1A1A18] break-keep">
                            {row.brand}
                          </span>
                          {row.modelName !== '치수 미등록' && (
                            <span className="text-[12px] text-[#63615A] break-keep">
                              {row.modelName}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#63615A] min-w-0">
                          {row.dimensions ? (
                            <span className="font-mono tabular-nums text-[#1A1A18]">
                              {formatDims3D(row.dimensions)}
                            </span>
                          ) : (
                            <span>치수 미등록 · 직접 입력 가능</span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="break-keep">
                            {row.isUserOverride ? '사용자 입력' : STATUS_LABELS[row.status]}
                          </span>
                        </div>
                        {row.fit.best && (
                          <p className="text-[11px] text-[#63615A] truncate">
                            {describeFitResult(row.fit)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="hidden sm:block text-right min-w-[60px]">
                        {row.fit.best && (
                          <div className={`font-mono tabular-nums text-[12px] font-semibold ${marginColor}`}>
                            {formatCm(row.fit.best.minMargin, true)}
                          </div>
                        )}
                      </div>
                      <VerdictTag verdict={row.fit.verdict} compact />
                      <ChevronRight className="w-3.5 h-3.5 text-[#63615A] shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Bottom direct-measure CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#63615A] pt-0.5 min-w-0">
            <span className="break-keep">
              원하는 모델이 목록에 없거나 공식 치수가 미등록인가요?
            </span>
            <button
              type="button"
              onClick={() => jumpToStep3(DIRECT_MEASURE_KEY)}
              className="text-[#1A1A18] font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              직접 가로·깊이·높이 입력하기
            </button>
          </div>
        </section>

        {/* STEP 3. [들어갈까요? 확인] 결과 화면 */}
        <Step3ResultPanel
          row={selectedRow}
          space={activeSpace}
          clearanceCm={settings.clearanceCm}
          questions={questions}
          categoryHint={selectedRow?.isGenRank ? (activeChip?.id !== 'all' ? activeChip.label : selectedCategory?.name || '') : ''}
          onSaveOverride={handleSaveOverride}
          onResetOverride={handleResetOverride}
          onCopyShareLink={handleCopyShareLink}
        />

        {/* Calculation Rules */}
        <section
          id="rules"
          className="border-t border-[#D9D5CA] pt-5 grid grid-cols-1 md:grid-cols-3 gap-5 text-[12px] text-[#63615A] leading-relaxed"
        >
          <div className="space-y-1">
            <h2 className="text-[13px] font-bold text-[#1A1A18]">01. 회전과 개구부 검사</h2>
            <p className="break-keep">
              제품 가로 · 깊이 · 높이를 6가지 방향으로 돌려 내부 적재 공간과 입구(개구부)를 따로 검사합니다.
              세워서 운반 필수 항목은 높이 축 고정 2방향만 계산합니다.
            </p>
          </div>
          <div className="space-y-1">
            <h2 className="text-[13px] font-bold text-[#1A1A18]">02. 여유 간격 판정 기준</h2>
            <p className="tabular-nums break-keep">
              모든 축에 여유 간격(기본 3.0 cm)을 먼저 뺍니다. 최소 여유가 5.0 cm 이상이면{' '}
              <strong className="text-[#1B5E3C] whitespace-nowrap">여유</strong>, 0.0~4.9 cm이면{' '}
              <strong className="text-[#A35B0E] whitespace-nowrap">빠듯함</strong>, 0.0 cm 미만이면{' '}
              <strong className="text-[#A62E22] whitespace-nowrap">불가</strong>로 표기합니다.
            </p>
          </div>
          <div className="space-y-1">
            <h2 className="text-[13px] font-bold text-[#1A1A18]">03. 치수 출처와 저장</h2>
            <p className="break-keep">
              트렁크 개구부처럼 공식 cm 표기가 없는 값은 참고치(실측 권장)로 구분하고, 확인되지 않은 모델은 미등록으로 표시합니다.
              직접 수정한 치수는 이 브라우저에만 저장됩니다.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D9D5CA] mt-6">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[12px] text-[#63615A]">
          <div className="break-keep">
            들어갈까요? · 데이터 출처:{' '}
            <a
              href={GENRANK_PUBLIC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1A1A18] underline underline-offset-2 font-medium"
            >
              GenRank.com
            </a>{' '}
            (한국어 추천 지수 API v2)
          </div>
          <div className="break-keep">구매·배송 전 실제 모델명과 문틀 · 트림 돌출부 치수를 다시 재어 확인하세요.</div>
        </div>
      </footer>
    </div>
  );
}
