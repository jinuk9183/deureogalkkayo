import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, Search, X } from 'lucide-react';
import snapshotRaw from '../data/genrank-snapshot.json';
import { ApiNoticeBanner } from './components/ApiNoticeBanner.tsx';
import { CompareTray } from './components/CompareTray.tsx';
import { ProductThumbnailSvg } from './components/DraftingThumbnails.tsx';
import { GenRankInsightsPanel } from './components/GenRankInsightsPanel.tsx';
import { RealFindingsPanel } from './components/RealFindingsPanel.tsx';
import { SpaceSelector } from './components/SpaceSelector.tsx';
import { Step3ResultPanel } from './components/Step3ResultPanel.tsx';
import { VerdictTag } from './components/VerdictTag.tsx';
import {
  matchProductDimension,
  PRODUCT_DIMENSIONS,
  QUICK_CATEGORIES,
  SPACE_PRESETS,
  STATUS_LABELS,
} from './data/dimensions.ts';
import {
  evaluateFit,
  formatCm,
  formatDims3D,
  sortEvaluatedRows,
} from './lib/fitEngine.ts';
import { analyzeGenRankResponses } from './lib/genrankAnalyzer.ts';
import {
  extractCitationsInsight,
  extractGraphInsight,
  extractHistoryInsight,
  findGraphPassingAlternatives,
  mergeCitationsInsights,
  mergeGraphInsights,
  mergeHistoryInsights,
  resolveCategoryV2Insights,
} from './lib/genrankInsightsV2.ts';
import {
  fetchGenRankCitations,
  fetchGenRankGraph,
  fetchGenRankHistory,
  fetchGenRankMatrix,
  fetchGenRankQuestionResults,
  fetchGenRankQuestions,
  fetchGenRankRankings,
  fetchGenRankRuns,
  GENRANK_PUBLIC_URL,
} from './lib/genrankClient.ts';
import { UI_MESSAGES } from './lib/messages.ts';
import {
  computeCabinBaggageChecks,
  computeCarPassRates,
  computeFeaturedSwapExample,
  getGenRankCategoryUrl,
  getNextMeasurementSundayKst,
} from './lib/realFindings.ts';
import type {
  ApiErrorInfo,
  CarMemoryState,
  Dimensions3D,
  EvaluatedRow,
  GenRankInsights,
  GenRankQuestion,
  GenRankRankingItem,
  GenRankSnapshot,
  SavedCandidateItem,
  SavedUserSettings,
  SpacePreset,
} from './types/fit.ts';

const SETTINGS_KEY = 'fitcheck_car_settings_v1';
const CAR_MEMORY_KEY = 'fitcheck_car_memory_v1';
const CANDIDATES_KEY = 'fitcheck_compare_candidates_v1';
const DEFAULT_CAR_ID = 'avante-cn7';
const DEFAULT_SPEC_ID = 'stroller-dragonfly';
const CORE_CATEGORIES: Array<{ key: string; name: string }> = [
  { key: 'products-baby-strollers', name: '유모차' },
  { key: 'products-sports-camping', name: '캠핑용품' },
];

type SortMode = 'measured' | 'all' | 'original';

const INITIAL_SNAPSHOT = snapshotRaw as unknown as GenRankSnapshot;

const SNAPSHOT_MAX_AGE_DAYS = 10;

function isSnapshotFresh(snapshot: GenRankSnapshot): boolean {
  if (snapshot.status !== 'live' || !snapshot.week_start) return false;
  const wkTime = Date.parse(`${snapshot.week_start}T00:00:00+09:00`);
  if (!Number.isFinite(wkTime)) return false;
  const ageDays = (Date.now() - wkTime) / (1000 * 60 * 60 * 24);
  return ageDays <= SNAPSHOT_MAX_AGE_DAYS;
}

const SNAPSHOT_IS_FRESH = isSnapshotFresh(INITIAL_SNAPSHOT);

const DEFAULT_SETTINGS: SavedUserSettings = {
  carPresetId: DEFAULT_CAR_ID,
  customCar: null,
  clearanceCm: 3,
  uprightOverride: null,
  productOverrides: {},
};

function loadSettings(): SavedUserSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SavedUserSettings>;
    const validCar = SPACE_PRESETS.some((p) => p.id === parsed.carPresetId);
    return {
      carPresetId: validCar && parsed.carPresetId ? parsed.carPresetId : DEFAULT_CAR_ID,
      customCar: parsed.customCar && parsed.customCar.interior && parsed.customCar.opening ? parsed.customCar : null,
      clearanceCm: typeof parsed.clearanceCm === 'number' && Number.isFinite(parsed.clearanceCm)
        ? Math.max(0, Math.min(20, parsed.clearanceCm))
        : 3,
      uprightOverride: typeof parsed.uprightOverride === 'boolean' ? parsed.uprightOverride : null,
      productOverrides: parsed.productOverrides && typeof parsed.productOverrides === 'object'
        ? parsed.productOverrides
        : {},
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadCarMemory(): CarMemoryState | null {
  try {
    const raw = window.localStorage.getItem(CAR_MEMORY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CarMemoryState;
    if (!parsed || typeof parsed.carId !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadSavedCandidates(): SavedCandidateItem[] {
  try {
    const raw = window.localStorage.getItem(CANDIDATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is SavedCandidateItem => Boolean(x && typeof x.rowKey === 'string' && typeof x.brand === 'string'))
      .slice(0, 3);
  } catch {
    return [];
  }
}

const CAR_SLUG_ALIASES: Record<string, string> = {
  'tesla-model-y': 'tesla-modely',
};

const ITEM_SLUG_ALIASES: Record<string, string> = {
  'stokke-yoyo3': 'stroller-yoyo3',
  'stokke-yoyo2': 'stroller-yoyo2',
  'bugaboo-dragonfly': 'stroller-dragonfly',
  'bugaboo-fox5': 'stroller-fox5',
  'bugaboo-butterfly': 'stroller-butterfly',
  'cybex-priam': 'stroller-priam',
  'joolz-aer-plus': 'stroller-joolz-aer-plus',
};

function parseRouteHints(): { carSlug: string | null; itemSlug: string | null } {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  let carSlug: string | null = params.get('car');
  let itemSlug: string | null = params.get('item');

  const carMatch = path.match(/^\/car\/([^/?#]+)/);
  if (carMatch) carSlug = decodeURIComponent(carMatch[1]);
  const itemMatch = path.match(/^\/item\/([^/?#]+)/);
  if (itemMatch) itemSlug = decodeURIComponent(itemMatch[1]);

  if (carSlug && CAR_SLUG_ALIASES[carSlug]) {
    carSlug = CAR_SLUG_ALIASES[carSlug];
  }
  if (itemSlug && ITEM_SLUG_ALIASES[itemSlug]) {
    itemSlug = ITEM_SLUG_ALIASES[itemSlug];
  }

  if (carSlug && !SPACE_PRESETS.some((c) => c.id === carSlug)) {
    carSlug = null;
  }
  if (itemSlug && !PRODUCT_DIMENSIONS.some((d) => d.id === itemSlug)) {
    itemSlug = null;
  }
  return { carSlug, itemSlug };
}

function normalizeCategoryKey(hint: string): string {
  if (hint.includes('캠핑')) return '캠핑';
  if (hint.includes('카시트')) return '카시트';
  if (hint.includes('골프')) return '골프백';
  if (hint.includes('캐리어')) return '캐리어';
  return '유모차';
}

export default function App() {
  const initialRoute = useMemo(() => parseRouteHints(), []);
  const [settings, setSettings] = useState<SavedUserSettings>(() => {
    const base = loadSettings();
    const memory = loadCarMemory();
    if (initialRoute.carSlug) {
      return { ...base, carPresetId: initialRoute.carSlug, customCar: null };
    }
    if (memory && SPACE_PRESETS.some((c) => c.id === memory.carId)) {
      return { ...base, carPresetId: memory.carId };
    }
    return base;
  });

  const [carMemory, setCarMemory] = useState<CarMemoryState | null>(() => loadCarMemory());
  const [savedCandidates, setSavedCandidates] = useState<SavedCandidateItem[]>(() => loadSavedCandidates());
  const [activeCategoryChip, setActiveCategoryChip] = useState<string>('전체');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('measured');
  const [selectedRowKey, setSelectedRowKey] = useState<string>(
    initialRoute.itemSlug ? `spec:${initialRoute.itemSlug}` : `spec:${DEFAULT_SPEC_ID}`,
  );
  const [toast, setToast] = useState<string | null>(null);

  // GenRank v2 live state + honest snapshot fallback
  const [rankingsByCat, setRankingsByCat] = useState<Record<string, GenRankRankingItem[]>>(() => {
    const out: Record<string, GenRankRankingItem[]> = {};
    for (const cat of CORE_CATEGORIES) {
      out[cat.key] = INITIAL_SNAPSHOT.categories[cat.key]?.rankings || [];
    }
    return out;
  });
  const [questionsByCat, setQuestionsByCat] = useState<Record<string, GenRankQuestion[]>>(() => {
    const out: Record<string, GenRankQuestion[]> = {};
    for (const cat of CORE_CATEGORIES) {
      out[cat.key] = INITIAL_SNAPSHOT.categories[cat.key]?.questions || [];
    }
    return out;
  });
  const [insights, setInsights] = useState<GenRankInsights>(INITIAL_SNAPSHOT.insights);
  const [weekStart, setWeekStart] = useState<string | null>(INITIAL_SNAPSHOT.week_start);
  const [isSnapshotPrimary, setIsSnapshotPrimary] = useState<boolean>(SNAPSHOT_IS_FRESH);
  const [isLiveLoaded, setIsLiveLoaded] = useState<boolean>(false);
  const [isFallbackSnapshot, setIsFallbackSnapshot] = useState<boolean>(
    INITIAL_SNAPSHOT.status === 'live' && !SNAPSHOT_IS_FRESH,
  );
  const [apiLoading, setApiLoading] = useState<boolean>(false);
  const [slowLoading, setSlowLoading] = useState<boolean>(false);
  const [apiError, setApiError] = useState<ApiErrorInfo | null>(null);
  const [rankDiffCount, setRankDiffCount] = useState<number | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const loadingTimerRef = useRef<number | null>(null);
  const referenceCar = useMemo(
    () => SPACE_PRESETS.find((c) => c.id === DEFAULT_CAR_ID) || SPACE_PRESETS[0],
    [],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CANDIDATES_KEY, JSON.stringify(savedCandidates));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [savedCandidates]);

  const nextSchedule = useMemo(() => getNextMeasurementSundayKst(), []);
  const carPassRates = useMemo(
    () => computeCarPassRates(SPACE_PRESETS, PRODUCT_DIMENSIONS, settings.clearanceCm),
    [settings.clearanceCm],
  );
  const cabinCheck = useMemo(() => computeCabinBaggageChecks(PRODUCT_DIMENSIONS), []);
  const swapExample = useMemo(
    () => computeFeaturedSwapExample(SPACE_PRESETS, PRODUCT_DIMENSIONS, 'avante-cn7', 'stroller-dragonfly', 'stroller-butterfly2', settings.clearanceCm),
    [settings.clearanceCm],
  );

  const activeSpace: SpacePreset = useMemo(() => {
    if (settings.customCar && settings.customCar.id === settings.carPresetId) {
      return settings.customCar;
    }
    return SPACE_PRESETS.find((p) => p.id === settings.carPresetId) || SPACE_PRESETS[0];
  }, [settings.carPresetId, settings.customCar]);

  // Compute rank diffs when revisiting with a newer week_start
  const computeRankDiff = useCallback(
    (
      nextWeekStart: string | null,
      nextRankings: Record<string, GenRankRankingItem[]>,
    ) => {
      const mem = loadCarMemory();
      if (!mem || !mem.lastWeekStart || !nextWeekStart || mem.lastWeekStart === nextWeekStart) {
        setRankDiffCount(null);
        return;
      }
      let changed = 0;
      for (const [catKey, items] of Object.entries(nextRankings)) {
        const prevMap = mem.lastRankings[catKey];
        if (!prevMap) continue;
        for (const item of items) {
          const prevRank = prevMap[item.name] ?? prevMap[item.id];
          if (typeof prevRank === 'number' && prevRank !== item.rank) {
            changed += 1;
          }
        }
      }
      setRankDiffCount(changed > 0 ? changed : 0);
    },
    [],
  );

  const loadGenRankData = useCallback(async (forceLive = false) => {
    // Snapshot-first: when weekly snapshot is live and fresh, skip all runtime /api/* calls (0 HTTP 429s)
    if (!forceLive && SNAPSHOT_IS_FRESH) {
      setIsSnapshotPrimary(true);
      setIsLiveLoaded(false);
      setIsFallbackSnapshot(false);
      setApiError(null);
      setApiLoading(false);
      const snapRanks: Record<string, GenRankRankingItem[]> = {};
      for (const cat of CORE_CATEGORIES) {
        snapRanks[cat.key] = INITIAL_SNAPSHOT.categories[cat.key]?.rankings || [];
      }
      computeRankDiff(INITIAL_SNAPSHOT.week_start, snapRanks);
      return;
    }

    setApiLoading(true);
    setSlowLoading(false);
    setApiError(null);

    if (loadingTimerRef.current) window.clearTimeout(loadingTimerRef.current);
    loadingTimerRef.current = window.setTimeout(() => {
      setSlowLoading(true);
    }, 4000);

    try {
      const [runsRes, ...catPairs] = await Promise.all([
        fetchGenRankRuns(),
        ...CORE_CATEGORIES.map(async (cat) => {
          const [rankingsRes, citationsRes, historyRes, graphRes, questionsRes, matrixRes] =
            await Promise.all([
              fetchGenRankRankings(cat.key, 50),
              fetchGenRankCitations(cat.key, 20, 3),
              fetchGenRankHistory(cat.key, 12, 50),
              fetchGenRankGraph(cat.key, 50, 2, 10),
              fetchGenRankQuestions(cat.key, 50),
              fetchGenRankMatrix(cat.key, 50),
            ]);
          return { key: cat.key, name: cat.name, rankingsRes, citationsRes, historyRes, graphRes, questionsRes, matrixRes };
        }),
      ]);

      const anySuccess = catPairs.some((p) => p.rankingsRes.ok);
      if (!anySuccess) {
        const firstErr = catPairs.find((p) => !p.rankingsRes.ok)?.rankingsRes;
        if (firstErr && !firstErr.ok) {
          // On missing_api_key / 429 with an empty awaiting snapshot, avoid noisy error banner spam
          if (firstErr.error.code === 'missing_api_key' && INITIAL_SNAPSHOT.status === 'awaiting_key') {
            setApiError(null);
          } else {
            setApiError(firstErr.error);
          }
        }
        setIsLiveLoaded(false);
        setIsSnapshotPrimary(INITIAL_SNAPSHOT.status === 'live');
        setIsFallbackSnapshot(INITIAL_SNAPSHOT.status === 'live');
        return;
      }

      const nextRankings: Record<string, GenRankRankingItem[]> = {};
      const nextQuestions: Record<string, GenRankQuestion[]> = {};
      const matrixPayloads: unknown[] = [];
      const citationsByCat: NonNullable<GenRankInsights['citations_by_category']> = {};
      const historyByCat: NonNullable<GenRankInsights['history_by_category']> = {};
      const graphByCat: NonNullable<GenRankInsights['graph_by_category']> = {};
      const citationsList = [];
      const historyList = [];
      const graphList = [];
      const slugs: string[] = [];
      const slugToCategory: Record<string, string> = {};
      let detectedWeek: string | null = runsRes.ok ? runsRes.data.latestWeekStart : null;

      for (const pair of catPairs) {
        if (pair.rankingsRes.ok) {
          nextRankings[pair.key] = pair.rankingsRes.data.items;
          if (!detectedWeek && pair.rankingsRes.data.weekStart) {
            detectedWeek = pair.rankingsRes.data.weekStart;
          }
        } else {
          nextRankings[pair.key] = INITIAL_SNAPSHOT.categories[pair.key]?.rankings || [];
        }

        if (pair.questionsRes.ok) {
          nextQuestions[pair.key] = pair.questionsRes.data;
          for (const q of pair.questionsRes.data) {
            if (q.slug) {
              slugToCategory[q.slug] = pair.key;
              if (slugs.length < 50 && !slugs.includes(q.slug)) {
                slugs.push(q.slug);
              }
            }
          }
        } else {
          nextQuestions[pair.key] = INITIAL_SNAPSHOT.categories[pair.key]?.questions || [];
        }

        if (pair.matrixRes.ok) {
          matrixPayloads.push(pair.matrixRes.data);
        }

        if (pair.citationsRes.ok) {
          const parsed = extractCitationsInsight(pair.citationsRes.data, pair.key, pair.name, detectedWeek);
          if (parsed) {
            citationsByCat[pair.key] = parsed;
            citationsList.push(parsed);
          }
        }
        if (pair.historyRes.ok) {
          const parsed = extractHistoryInsight(pair.historyRes.data, pair.key, detectedWeek);
          if (parsed) {
            historyByCat[pair.key] = parsed;
            historyList.push(parsed);
          }
        }
        if (pair.graphRes.ok) {
          const parsed = extractGraphInsight(pair.graphRes.data, pair.key);
          if (parsed) {
            graphByCat[pair.key] = parsed;
            graphList.push(parsed);
          }
        }
      }

      setRankingsByCat(nextRankings);
      setQuestionsByCat(nextQuestions);
      setWeekStart(detectedWeek);
      setIsSnapshotPrimary(false);
      setIsLiveLoaded(true);
      setIsFallbackSnapshot(false);
      computeRankDiff(detectedWeek, nextRankings);

      let responseSamples: Awaited<ReturnType<typeof fetchGenRankQuestionResults>> extends infer R
        ? R extends { ok: true; data: infer D } ? D : never
        : never = [];
      if (slugs.length > 0) {
        const qRes = await fetchGenRankQuestionResults(slugs.slice(0, 50));
        if (qRes.ok) {
          responseSamples = qRes.data.map((s) => ({
            ...s,
            categoryKey: s.categoryKey || slugToCategory[s.slug],
          }));
        }
      }

      const baseInsights = analyzeGenRankResponses(
        responseSamples,
        matrixPayloads,
        PRODUCT_DIMENSIONS,
        referenceCar,
        detectedWeek,
      );
      setInsights({
        ...baseInsights,
        citations: mergeCitationsInsights(citationsList),
        citations_by_category: citationsByCat,
        history: mergeHistoryInsights(historyList),
        history_by_category: historyByCat,
        graph: mergeGraphInsights(graphList),
        graph_by_category: graphByCat,
      });
    } finally {
      if (loadingTimerRef.current) {
        window.clearTimeout(loadingTimerRef.current);
        loadingTimerRef.current = null;
      }
      setSlowLoading(false);
      setApiLoading(false);
    }
  }, [computeRankDiff, referenceCar]);

  useEffect(() => {
    void loadGenRankData(false);
    return () => {
      if (loadingTimerRef.current) window.clearTimeout(loadingTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build unified evaluated rows combining GenRank live items + official/reference specs
  const allEvaluatedRows: EvaluatedRow[] = useMemo(() => {
    const rows: EvaluatedRow[] = [];
    const matchedSpecIds = new Set<string>();

    // 1. Live or snapshot GenRank ranked items (deduplicate EN/KR names matching the same specId)
    for (const cat of CORE_CATEGORIES) {
      const list = rankingsByCat[cat.key] || [];
      const sortedList = [...list].sort((a, b) => a.rank - b.rank);
      for (const item of sortedList) {
        const matched = matchProductDimension(item.name, cat.name);
        if (matched && matchedSpecIds.has(matched.id)) {
          continue;
        }
        if (matched) matchedSpecIds.add(matched.id);

        const rowKey = `gr:${cat.key}:${item.id}`;
        const override = settings.productOverrides[rowKey];
        const dims = override?.dimensions || matched?.dimensions || null;
        const defaultUpright = override?.uprightOnly ?? matched?.defaultUprightOnly ?? false;
        const uprightOnly = settings.uprightOverride !== null ? settings.uprightOverride : defaultUpright;

        rows.push({
          rowKey,
          rank: item.rank,
          brand: item.name,
          entityId: item.id,
          specId: matched?.id,
          categoryKey: cat.key,
          categoryHint: matched?.categoryHint || cat.name,
          weekStart: item.weekStart || weekStart || undefined,
          score: item.score,
          mentionShare: item.mentionShare,
          genrankUrl: item.genrankUrl,
          isGenRank: true,
          modelName: override?.modelName || matched?.modelName || '치수 미등록',
          dimensions: dims,
          defaultUprightOnly: defaultUpright,
          measureNote: override ? '사용자 직접 입력' : matched?.measureNote || '치수 미등록 (직접 입력 가능)',
          source: override ? '사용자 직접 입력 (이 브라우저 저장)' : matched?.source || '치수 미등록 — 브랜드명만으로는 추정 치수를 연결하지 않습니다.',
          sourceUrl: override ? undefined : matched?.sourceUrl,
          status: override ? 'measured' : matched?.status || 'unregistered',
          isUserOverride: Boolean(override),
          fit: evaluateFit(dims, activeSpace, {
            clearanceCm: settings.clearanceCm,
            uprightOnly,
          }),
        });
      }
    }

    // 2. Official & reference specs catalog (always available for direct instant checks)
    PRODUCT_DIMENSIONS.forEach((spec, idx) => {
      const rowKey = `spec:${spec.id}`;
      const override = settings.productOverrides[rowKey];
      const dims = override?.dimensions || spec.dimensions;
      const defaultUpright = override?.uprightOnly ?? spec.defaultUprightOnly;
      const uprightOnly = settings.uprightOverride !== null ? settings.uprightOverride : defaultUpright;

      // Avoid duplicating if the exact spec is already matched unless the user explicitly visited /item/{slug}
      if (matchedSpecIds.has(spec.id) && selectedRowKey !== rowKey) return;

      rows.push({
        rowKey,
        rank: 100 + idx,
        brand: spec.brand,
        specId: spec.id,
        categoryKey: spec.categoryKey,
        categoryHint: spec.categoryHint,
        weekStart: weekStart || undefined,
        genrankUrl: spec.categoryKey
          ? `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(spec.categoryKey)}`
          : `${GENRANK_PUBLIC_URL}/c/products-baby-strollers`,
        isGenRank: false,
        modelName: override?.modelName || spec.modelName,
        dimensions: dims,
        defaultUprightOnly: defaultUpright,
        measureNote: override ? '사용자 직접 입력' : spec.measureNote,
        source: override ? '사용자 직접 입력 (이 브라우저 저장)' : spec.source,
        sourceUrl: override ? undefined : spec.sourceUrl,
        status: override ? 'measured' : spec.status,
        isUserOverride: Boolean(override),
        fit: evaluateFit(dims, activeSpace, {
          clearanceCm: settings.clearanceCm,
          uprightOnly,
        }),
      });
    });

    return rows;
  }, [
    activeSpace,
    rankingsByCat,
    selectedRowKey,
    settings.clearanceCm,
    settings.productOverrides,
    settings.uprightOverride,
    weekStart,
  ]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const narrowed = allEvaluatedRows.filter((r) => {
      if (activeCategoryChip !== '전체') {
        const chipCat = normalizeCategoryKey(activeCategoryChip);
        const rowCat = normalizeCategoryKey(`${r.categoryHint} ${r.brand} ${r.modelName}`);
        if (chipCat !== rowCat) return false;
      }
      if (sortMode === 'measured' && !r.dimensions) return false;
      if (!q) return true;
      return `${r.brand} ${r.modelName} ${r.categoryHint}`.toLowerCase().includes(q);
    });

    if (sortMode === 'original') {
      return [...narrowed].sort((a, b) => a.rank - b.rank);
    }
    return sortEvaluatedRows(narrowed);
  }, [activeCategoryChip, allEvaluatedRows, searchQuery, sortMode]);

  const selectedRow: EvaluatedRow | null = useMemo(() => {
    return (
      allEvaluatedRows.find((r) => r.rowKey === selectedRowKey) ||
      filteredRows[0] ||
      allEvaluatedRows[0] ||
      null
    );
  }, [allEvaluatedRows, filteredRows, selectedRowKey]);

  // Keep document.title synchronized with active selection
  useEffect(() => {
    if (!selectedRow) return;
    const itemName = selectedRow.modelName !== '치수 미등록'
      ? `${selectedRow.brand} ${selectedRow.modelName}`
      : selectedRow.brand;
    document.title = `${activeSpace.name} × ${itemName} — 들어갈까요?`;
  }, [activeSpace.name, selectedRow]);

  // Highest-ranked passing alternative in the same category
  const alternativeRow: EvaluatedRow | null = useMemo(() => {
    if (!selectedRow) return null;
    const targetCat = normalizeCategoryKey(selectedRow.categoryHint);
    const candidates = allEvaluatedRows.filter(
      (r) =>
        r.rowKey !== selectedRow.rowKey &&
        normalizeCategoryKey(r.categoryHint) === targetCat &&
        r.fit.verdict === 'ok',
    );
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      if (a.isGenRank !== b.isGenRank) return a.isGenRank ? -1 : 1;
      return a.rank - b.rank;
    });
    return candidates[0];
  }, [allEvaluatedRows, selectedRow]);

  const activeQuestions: GenRankQuestion[] = useMemo(() => {
    if (selectedRow?.categoryKey && questionsByCat[selectedRow.categoryKey]?.length) {
      return questionsByCat[selectedRow.categoryKey];
    }
    return questionsByCat['products-baby-strollers'] || [];
  }, [questionsByCat, selectedRow?.categoryKey]);

  const graphAlternatives = useMemo(() => {
    const activeCatKey = selectedRow?.categoryKey || 'products-baby-strollers';
    const resolved = resolveCategoryV2Insights(
      insights,
      INITIAL_SNAPSHOT.categories,
      activeCatKey,
      weekStart,
    );
    return findGraphPassingAlternatives(resolved.graph, selectedRow, allEvaluatedRows, 3);
  }, [allEvaluatedRows, insights, selectedRow, weekStart]);

  const maxModelSpread = useMemo(() => {
    if (!insights.model_variance?.length) return 0;
    return Math.max(...insights.model_variance.map((mv) => mv.spread || 0));
  }, [insights.model_variance]);

  const totalGraphEdges = useMemo(() => {
    const byCat = insights.graph_by_category;
    if (byCat && Object.keys(byCat).length > 0) {
      return Object.values(byCat).reduce((acc, g) => acc + (g?.edges?.length || 0), 0);
    }
    const resolvedStroller = resolveCategoryV2Insights(
      insights,
      INITIAL_SNAPSHOT.categories,
      'products-baby-strollers',
      weekStart,
    );
    const resolvedCamping = resolveCategoryV2Insights(
      insights,
      INITIAL_SNAPSHOT.categories,
      'products-sports-camping',
      weekStart,
    );
    return (
      (resolvedStroller.graph?.edges?.length || 0) +
      (resolvedCamping.graph?.edges?.length || 0)
    );
  }, [insights, weekStart]);

  const handleSelectPreset = (presetId: string) => {
    setSettings((prev) => ({
      ...prev,
      carPresetId: presetId,
      customCar: null,
    }));
  };

  const handleRememberCar = () => {
    const snapshotRanks: Record<string, Record<string, number>> = {};
    for (const [catKey, items] of Object.entries(rankingsByCat)) {
      const m: Record<string, number> = {};
      for (const item of items) {
        m[item.name] = item.rank;
        m[item.id] = item.rank;
      }
      snapshotRanks[catKey] = m;
    }
    const nextMemory: CarMemoryState = {
      carId: activeSpace.id,
      carName: activeSpace.name,
      rememberedAt: new Date().toISOString(),
      lastWeekStart: weekStart,
      lastRankings: snapshotRanks,
    };
    try {
      window.localStorage.setItem(CAR_MEMORY_KEY, JSON.stringify(nextMemory));
    } catch {
      // ignore
    }
    setCarMemory(nextMemory);
    showToast(`${activeSpace.name}을(를) 내 차로 기억했습니다.`);
  };

  const handleSaveOverride = (
    rowKey: string,
    override: { modelName: string; dimensions: Dimensions3D; uprightOnly: boolean },
  ) => {
    setSettings((prev) => ({
      ...prev,
      productOverrides: { ...prev.productOverrides, [rowKey]: override },
    }));
    showToast('치수를 적용해 판정을 업데이트했습니다.');
  };

  const handleResetOverride = (rowKey: string) => {
    setSettings((prev) => {
      const next = { ...prev.productOverrides };
      delete next[rowKey];
      return { ...prev, productOverrides: next };
    });
    showToast('기본 치수로 복원했습니다.');
  };

  const handleCopyShareLink = async () => {
    const url = new URL(window.location.href);
    url.pathname = `/car/${encodeURIComponent(activeSpace.id)}`;
    url.search = '';
    if (selectedRow?.specId) {
      url.searchParams.set('item', selectedRow.specId);
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast('결과 공유 링크를 복사했습니다.');
    } catch {
      showToast('링크 복사에 실패했습니다.');
    }
  };

  const handleToggleCandidate = useCallback(
    (target: EvaluatedRow) => {
      setSavedCandidates((prev) => {
        const exists = prev.some((c) => c.rowKey === target.rowKey);
        if (exists) {
          showToast('후보 비교함에서 제외했습니다.');
          return prev.filter((c) => c.rowKey !== target.rowKey);
        }
        const entry: SavedCandidateItem = {
          rowKey: target.rowKey,
          specId: target.specId,
          entityId: target.entityId,
          categoryKey: target.categoryKey,
          categoryHint: target.categoryHint,
          brand: target.brand,
          modelName: target.modelName,
          savedRank: target.isGenRank ? target.rank : null,
          savedWeekStart: target.weekStart || weekStart,
          savedAt: new Date().toISOString(),
          genrankUrl: target.genrankUrl,
        };
        if (prev.length >= 3) {
          showToast('비교함은 최대 3개까지 저장됩니다. 가장 오래된 항목을 교체했습니다.');
          return [...prev.slice(1), entry];
        }
        showToast(`${target.brand}을(를) 내 후보 비교함에 저장했습니다.`);
        return [...prev, entry];
      });
    },
    [showToast, weekStart],
  );

  const isRememberedCar = carMemory?.carId === activeSpace.id;
  const isCurrentCandidateSaved = selectedRow
    ? savedCandidates.some((c) => c.rowKey === selectedRow.rowKey)
    : false;
  const rayRate = carPassRates.find((r) => r.carId === 'kia-ray');
  const avanteRate = carPassRates.find((r) => r.carId === 'avante-cn7');

  return (
    <div className="min-h-screen bg-[#F4F2EC] text-[#1A1A18] overflow-x-hidden">
      {/* Minimal Centered Drafting-Sheet Header */}
      <header className="sticky top-0 z-30 border-b border-[#D9D5CA] bg-[#F4F2EC]/95 backdrop-blur-[2px]">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-12 flex items-center justify-center">
          <a
            href="/"
            className="text-[18px] sm:text-[20px] font-bold tracking-[-0.02em] text-[#1A1A18] whitespace-nowrap"
          >
            들어갈까요?
          </a>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-4">
        {/* Tagline & Data Source Line */}
        <section className="text-center space-y-1.5">
          <h1 className="text-[16px] sm:text-[19px] font-bold text-[#1A1A18] tracking-[-0.02em] break-keep">
            {UI_MESSAGES.APP_TAGLINE}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11.5px] text-[#63615A]">
            <span className="font-mono tabular-nums">
              {weekStart
                ? `측정 주 ${weekStart} (출처: GenRank.com)`
                : '측정 주 확인 대기 (출처: GenRank.com)'}
            </span>
            <span className="font-mono tabular-nums text-[10.5px] text-[#1A1A18] bg-[#FFFFFF] border border-[#D9D5CA] px-1.5 py-0.5 whitespace-nowrap">
              다음 측정 주 {nextSchedule.dateStr} (D-{nextSchedule.daysLeft})
            </span>
            <a
              href={`${GENRANK_PUBLIC_URL}/c/products-baby-strollers`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[#1A1A18] whitespace-nowrap"
            >
              GenRank.com
              <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>

          {/* Compact Real-Data Discovery Summary Strip */}
          {rayRate && avanteRate && (
            <div className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 border border-[#D9D5CA] bg-[#FFFFFF] px-3 py-1.5 text-[11.5px] text-[#1A1A18] max-w-full">
              <span className="font-mono tabular-nums whitespace-nowrap">
                기아 레이 <strong>{rayRate.passPct.toFixed(1)}%</strong> ({rayRate.passed}/{rayRate.total})
                {' > '}
                아반떼 CN7 <strong>{avanteRate.passPct.toFixed(1)}%</strong> ({avanteRate.passed}/{avanteRate.total})
              </span>
              {insights.sample_count > 0 && insights.no_numeric_spec ? (
                <>
                  <span aria-hidden="true" className="text-[#D9D5CA] hidden sm:inline">|</span>
                  <span className="font-mono tabular-nums whitespace-nowrap text-[#A35B0E]">
                    AI 답변 {insights.sample_count}건 중 <strong>{insights.no_numeric_spec.pct.toFixed(1)}%</strong> 수치 누락
                  </span>
                </>
              ) : (
                <>
                  <span aria-hidden="true" className="text-[#D9D5CA] hidden sm:inline">|</span>
                  <span className="font-mono tabular-nums whitespace-nowrap text-[#A62E22]">
                    기내반입 55×40×20 초과 {cabinCheck.portableExceedCount}/{cabinCheck.portableCount}종
                  </span>
                </>
              )}
              {maxModelSpread > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#D9D5CA] hidden sm:inline">|</span>
                  <span className="font-mono tabular-nums whitespace-nowrap text-[#1A1A18]">
                    AI 모델 편차 최대 <strong>{maxModelSpread.toFixed(1)}%p</strong>
                  </span>
                </>
              )}
              {totalGraphEdges > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#D9D5CA] hidden sm:inline">|</span>
                  <span className="font-mono tabular-nums whitespace-nowrap text-[#1B5E3C]">
                    동반 추천 <strong>{totalGraphEdges}건</strong>
                  </span>
                </>
              )}
              <a
                href="#real-findings"
                className="text-[11px] font-semibold text-[#1B5E3C] underline underline-offset-2 whitespace-nowrap"
              >
                상세 검증 ↓
              </a>
            </div>
          )}

          {/* Revisit Rank Diff Banner */}
          {rankDiffCount !== null && carMemory?.lastWeekStart && weekStart && (
            <div className="inline-flex items-center gap-2 border border-[#1B5E3C] bg-[#1B5E3C]/[0.06] text-[#1B5E3C] px-3 py-1 text-[12px] font-medium">
              <span>
                지난 측정 주({carMemory.lastWeekStart}) 대비 AI 순위 변동{' '}
                <strong className="font-mono tabular-nums">{rankDiffCount}건</strong>
              </span>
            </div>
          )}
        </section>

        {/* Slow Loading (4s+) / API Error / Honest Snapshot Notice */}
        {apiLoading && slowLoading && (
          <div className="border border-[#A35B0E] bg-[#A35B0E]/[0.05] px-3.5 py-2.5 text-[12px] text-[#A35B0E] flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="break-keep">{UI_MESSAGES.SLOW_LOADING}</span>
          </div>
        )}

        {!apiLoading && apiError && (
          <ApiNoticeBanner
            error={apiError}
            onRetry={() => void loadGenRankData(true)}
            fallbackLabel={
              isFallbackSnapshot
                ? UI_MESSAGES.SNAPSHOT_FALLBACK
                : UI_MESSAGES.AWAITING_SNAPSHOT
            }
          />
        )}

        {/* STEP 1: Select Car Trunk */}
        <SpaceSelector
          activeSpace={activeSpace}
          isCustomSaved={Boolean(settings.customCar && settings.customCar.id === settings.carPresetId)}
          isRememberedCar={isRememberedCar}
          clearanceCm={settings.clearanceCm}
          uprightOverride={settings.uprightOverride}
          onSelectPreset={handleSelectPreset}
          onRememberCar={handleRememberCar}
          onSaveCustomSpace={(next) =>
            setSettings((prev) => ({ ...prev, customCar: next, carPresetId: next.id }))
          }
          onResetCustomSpace={() =>
            setSettings((prev) => ({ ...prev, customCar: null }))
          }
          onClearanceChange={(cm) =>
            setSettings((prev) => ({ ...prev, clearanceCm: cm }))
          }
          onUprightOverrideChange={(val) =>
            setSettings((prev) => ({ ...prev, uprightOverride: val }))
          }
        />

        {/* LocalStorage Candidate Compare Tray (1-3 items) */}
        <CompareTray
          items={savedCandidates}
          allRows={allEvaluatedRows}
          carName={activeSpace.name}
          weekStart={weekStart}
          onSelectItem={(rowKey) => {
            setSelectedRowKey(rowKey);
            const el = document.getElementById('step-3-result');
            if (el && window.innerWidth < 1024) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }}
          onRemoveItem={(rowKey) => {
            setSavedCandidates((prev) => prev.filter((c) => c.rowKey !== rowKey));
            showToast('후보 비교함에서 제외했습니다.');
          }}
          onClearAll={() => {
            setSavedCandidates([]);
            showToast('후보 비교함을 비웠습니다.');
          }}
        />

        {/* Desktop 2-col layout keeps STEP 3 Verdict + Blueprints immediately visible above the fold */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* STEP 2: Pick Object */}
          <section
            id="step-2-object"
            className="lg:col-span-5 lg:sticky lg:top-[60px] lg:self-start border border-[#D9D5CA] bg-[#FFFFFF] p-3 sm:p-3.5 space-y-2.5 min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[10.5px] font-semibold text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-1.5 py-0.5 shrink-0">
                  STEP 2
                </span>
                <h2 className="text-[14px] font-bold text-[#1A1A18] break-keep">
                  넣을 물건 고르기
                </h2>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#63615A] whitespace-nowrap">
                {filteredRows.length}건
              </span>
            </div>

            {/* Search */}
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#63615A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="모델명·브랜드 검색 (예: 요요3, 드래곤플라이, 예티)"
                className="w-full h-9 pl-8 pr-8 border border-[#D9D5CA] bg-[#FAF9F5] text-[12.5px] text-[#1A1A18] placeholder:text-[#8A8579] focus:border-[#1A1A18] focus:bg-[#FFFFFF] outline-none rounded-[2px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="검색어 지우기"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#63615A] hover:text-[#1A1A18] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* 1-row Horizontal Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {['전체', ...QUICK_CATEGORIES.map((c) => c.label)].map((label) => {
                const active = activeCategoryChip === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setActiveCategoryChip(label)}
                    className={`h-8 px-2.5 border text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer rounded-[2px] transition-colors ${
                      active
                        ? 'border-[#1A1A18] bg-[#1A1A18] text-[#FFFFFF] font-medium'
                        : 'border-[#D9D5CA] bg-[#FFFFFF] text-[#63615A] hover:border-[#1A1A18] hover:text-[#1A1A18]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Sort / Filter Toggle */}
            <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-[#EAE7DF]">
              <div className="flex items-center gap-1">
                {(
                  [
                    ['measured', '치수 확인됨'],
                    ['all', '전체'],
                    ['original', 'GenRank 원순위'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSortMode(mode)}
                    className={`h-7 px-2 text-[11px] whitespace-nowrap cursor-pointer border rounded-[2px] ${
                      sortMode === mode
                        ? 'border-[#1A1A18] bg-[#F4F2EC] text-[#1A1A18] font-semibold'
                        : 'border-transparent text-[#63615A] hover:text-[#1A1A18]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Product List */}
            {filteredRows.length === 0 ? (
              <div className="border border-dashed border-[#D9D5CA] bg-[#FAF9F5] p-4 text-center text-[12px] text-[#63615A]">
                {UI_MESSAGES.EMPTY_RESULTS}
              </div>
            ) : (
              <ul className="divide-y divide-[#EAE7DF] border-t border-[#EAE7DF] max-h-[420px] lg:max-h-[calc(100vh-250px)] overflow-y-auto">
                {filteredRows.map((row) => {
                  const isSelected = selectedRow?.rowKey === row.rowKey;
                  const bestMargin = row.fit.best?.minMargin;
                  return (
                    <li key={row.rowKey}>
                      <button
                        type="button"
                        onClick={() => setSelectedRowKey(row.rowKey)}
                        className={`w-full text-left px-2 py-2.5 flex items-center gap-2.5 transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#F4F2EC]' : 'hover:bg-[#FAF9F5]'
                        }`}
                      >
                        <ProductThumbnailSvg
                          categoryHint={row.categoryHint}
                          label={`${row.brand} ${row.modelName} ${row.measureNote || ''}`}
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {row.isGenRank && (
                              <span className="font-mono text-[10px] text-[#63615A] border border-[#D9D5CA] bg-[#FFFFFF] px-1 shrink-0">
                                #{row.rank}
                              </span>
                            )}
                            <span className="text-[13px] font-bold text-[#1A1A18] truncate">
                              {row.brand}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[#63615A] truncate">
                            {row.modelName}
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] font-mono tabular-nums text-[#8A8579] min-w-0">
                            <span className="truncate">
                              {row.dimensions ? formatDims3D(row.dimensions) : STATUS_LABELS.unregistered}
                            </span>
                            {bestMargin !== undefined && (
                              <span
                                className={
                                  bestMargin < 0
                                    ? 'text-[#A62E22] font-semibold shrink-0 whitespace-nowrap'
                                    : bestMargin < 5
                                      ? 'text-[#A35B0E] shrink-0 whitespace-nowrap'
                                      : 'text-[#1B5E3C] shrink-0 whitespace-nowrap'
                                }
                              >
                                {formatCm(bestMargin, true)}
                              </span>
                            )}
                            <a
                              href={row.genrankUrl || getGenRankCategoryUrl(row.categoryKey)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-sans text-[10px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 shrink-0 whitespace-nowrap ml-auto"
                            >
                              GenRank
                            </a>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <VerdictTag verdict={row.fit.verdict} compact />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* STEP 3: Immediate Verdict + Isometric 3D + CAD Blueprints */}
          <div className="lg:col-span-7 min-w-0">
            <Step3ResultPanel
              row={selectedRow}
              alternativeRow={alternativeRow}
              space={activeSpace}
              clearanceCm={settings.clearanceCm}
              questions={activeQuestions}
              weekStart={weekStart}
              onSelectAlternative={(rowKey) => {
                setSelectedRowKey(rowKey);
                showToast('통과하는 대체 모델로 변경했습니다.');
              }}
              onSaveOverride={handleSaveOverride}
              onResetOverride={handleResetOverride}
              onCopyShareLink={() => void handleCopyShareLink()}
              onActionToast={showToast}
              categoryHint={selectedRow?.categoryHint || ''}
              nextSchedule={nextSchedule}
              isCandidateSaved={isCurrentCandidateSaved}
              onToggleCandidate={handleToggleCandidate}
              graphAlternatives={graphAlternatives}
              allowLiveEntityFetch={isLiveLoaded && !apiError}
            />
          </div>
        </div>

        {/* Real Official-Spec Findings: 5-Car Pass Rate Table + Cabin Baggage Check + Featured Swap */}
        <RealFindingsPanel
          carPassRates={carPassRates}
          cabinCheck={cabinCheck}
          swapExample={swapExample}
          activeCarId={activeSpace.id}
          onSelectCar={(carId) => {
            handleSelectPreset(carId);
            showToast('선택한 차종으로 판정을 갱신했습니다.');
          }}
          onTrySwapExample={(carId, specId) => {
            handleSelectPreset(carId);
            setSelectedRowKey(`spec:${specId}`);
            const el = document.getElementById('step-3-result');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            showToast('대체 모델(부가부 버터플라이 2) 판정을 불러왔습니다.');
          }}
        />

        {/* GenRank API v2 Insights Section: (A) /citations, (B) /history, (C) /graph + Raw-Text Facts */}
        <GenRankInsightsPanel
          insights={insights}
          categories={INITIAL_SNAPSHOT.categories}
          weekStart={weekStart}
          isLive={isLiveLoaded}
          isFallback={isFallbackSnapshot}
          isSnapshotPrimary={isSnapshotPrimary}
          carName={activeSpace.name}
          allRows={allEvaluatedRows}
          selectedRow={selectedRow}
          graphAlternatives={graphAlternatives}
          onSelectAlternative={(rowKey) => {
            setSelectedRowKey(rowKey);
            const el = document.getElementById('step-3-result');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            showToast('선택한 대안 모델 판정을 불러왔습니다.');
          }}
        />

        {/* Source Distinction & Static Route Links Footer */}
        <footer className="border-t border-[#D9D5CA] pt-4 pb-6 space-y-3 text-[11.5px] text-[#63615A]">
          <p className="leading-relaxed break-keep">{UI_MESSAGES.SOURCE_DISTINCTION}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <a
              href={`${GENRANK_PUBLIC_URL}/c/products-baby-strollers`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-[#1A1A18]"
            >
              GenRank 유모차 순위
            </a>
            <a
              href={`${GENRANK_PUBLIC_URL}/c/products-sports-camping`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-[#1A1A18]"
            >
              GenRank 캠핑용품 순위
            </a>
            <a href="/car/avante-cn7" className="underline underline-offset-2 hover:text-[#1A1A18]">
              아반떼 CN7 적재표
            </a>
            <a href="/car/kia-ray" className="underline underline-offset-2 hover:text-[#1A1A18]">
              기아 레이 적재표
            </a>
            <a href="/car/tesla-model-y" className="underline underline-offset-2 hover:text-[#1A1A18]">
              테슬라 모델 Y 적재표
            </a>
            <a href="/car/sorento-mq4" className="underline underline-offset-2 hover:text-[#1A1A18]">
              쏘렌토 MQ4 적재표
            </a>
            <a href="/item/stroller-dragonfly" className="underline underline-offset-2 hover:text-[#1A1A18]">
              부가부 드래곤플라이
            </a>
            <a href="/item/stroller-yoyo3" className="underline underline-offset-2 hover:text-[#1A1A18]">
              스토케 요요3
            </a>
            <a href="/sitemap.xml" className="underline underline-offset-2 hover:text-[#1A1A18]">
              sitemap.xml
            </a>
          </div>
        </footer>
      </main>

      {/* Lightweight Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[#1A1A18] text-[#FFFFFF] px-4 py-2 text-[12px] font-medium border border-[#1A1A18] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
