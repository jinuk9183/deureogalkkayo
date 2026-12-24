import type {
  EvaluatedRow,
  GenRankCitationDomain,
  GenRankCitationsInsight,
  GenRankCitationTypeStat,
  GenRankGraphEdge,
  GenRankGraphInsight,
  GenRankGraphNode,
  GenRankHistoryEntity,
  GenRankHistoryInsight,
  GenRankHistoryPoint,
  GenRankInsights,
  GenRankSnapshotCategory,
} from '../types/fit.ts';

const GENRANK_KO_KR = 'https://www.genrank.com/ko-kr';

const CITATION_TYPE_LABELS: Record<string, string> = {
  portal: '포털',
  blog: '블로그',
  blogs: '블로그',
  youtube: '유튜브',
  video: '유튜브',
  community: '커뮤니티',
  forum: '커뮤니티',
  cafe: '커뮤니티',
  qna: '커뮤니티',
  social: '소셜',
  sns: '소셜',
  shopping: '쇼핑',
  commerce: '쇼핑',
  ecommerce: '쇼핑',
  mall: '쇼핑',
  store: '쇼핑',
  marketplace: '쇼핑',
  retail: '쇼핑',
  media: '언론/미디어',
  news: '언론/미디어',
  press: '언론/미디어',
  reference: '레퍼런스',
  wiki: '레퍼런스',
  encyclopedia: '레퍼런스',
  public: '공식/공공',
  gov: '공공기관',
  official: '공식',
  brand: '브랜드 공식',
  manufacturer: '제조사 공식',
  review: '리뷰',
  other: '기타',
};

const BLOG_COMMUNITY_TYPES = new Set([
  'community',
  'blog',
  'blogs',
  'social',
  'sns',
  'portal',
  'youtube',
  'video',
  'forum',
  'cafe',
  'qna',
  'review',
  '커뮤니티',
  '블로그',
  '소셜',
  '포털',
  '유튜브',
  '카페',
  '리뷰',
]);

const OFFICIAL_REF_TYPES = new Set([
  'reference',
  'wiki',
  'encyclopedia',
  'public',
  'gov',
  'official',
  'brand',
  'manufacturer',
  '레퍼런스',
  '공식',
  '공식/공공',
  '공공기관',
  '브랜드 공식',
  '제조사 공식',
  '위키',
]);

function asObject(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asString(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return '';
}

function asNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function safeHttpUrl(candidate: unknown): string | null {
  if (typeof candidate !== 'string' || !candidate.trim()) return null;
  try {
    const u = new URL(candidate.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return null;
  } catch {
    return null;
  }
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function normalizeToken(input: string): string {
  return input
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9가-힣]+/g, '')
    .trim();
}

function unwrapData(payload: unknown): Record<string, unknown> | null {
  const root = asObject(payload);
  if (!root) return null;
  const nested = asObject(root.data);
  if (
    nested &&
    (nested.types ||
      nested.source_types ||
      nested.by_type ||
      nested.domains ||
      nested.top_domains ||
      nested.weeks ||
      nested.dates ||
      nested.entities ||
      nested.series ||
      nested.rows ||
      nested.items ||
      nested.nodes ||
      nested.edges)
  ) {
    return nested;
  }
  return root;
}

function sumByModelField(
  byModel: unknown,
  field: 'responses' | 'answers' | 'questions' | 'count' | 'citations' | 'mentions',
): number {
  if (!Array.isArray(byModel) || byModel.length === 0) return 0;
  let total = 0;
  for (const m of byModel) {
    const mObj = asObject(m);
    if (!mObj) continue;
    const val = asNumber(mObj[field]);
    if (val !== undefined && val > 0) total += val;
  }
  return total;
}

function extractTypeCount(obj: Record<string, unknown>): number {
  // 1) Primary GenRank v2 shape: { type, by_model: [{ model_id, responses, questions, answers }] }
  if (Array.isArray(obj.by_model) && obj.by_model.length > 0) {
    const respSum = sumByModelField(obj.by_model, 'responses');
    if (respSum > 0) return respSum;
    const ansSum = sumByModelField(obj.by_model, 'answers');
    if (ansSum > 0) return ansSum;
    const qSum = sumByModelField(obj.by_model, 'questions');
    if (qSum > 0) return qSum;
    const cSum = sumByModelField(obj.by_model, 'count');
    if (cSum > 0) return cSum;
  }

  // 2) Explicit total / responses / count fields
  const direct =
    asNumber(obj.responses) ??
    asNumber(obj.total) ??
    asNumber(obj.answers) ??
    asNumber(obj.questions) ??
    asNumber(obj.count) ??
    asNumber(obj.citations) ??
    asNumber(obj.mentions) ??
    asNumber(obj.value);
  return direct !== undefined && direct >= 0 ? direct : 0;
}

function extractDomainCount(obj: Record<string, unknown>): number {
  // Priority: responses > by_model[].responses > questions > models > total/count/citations/mentions/hits
  const resp = asNumber(obj.responses);
  if (resp !== undefined && resp > 0) return resp;

  if (Array.isArray(obj.by_model) && obj.by_model.length > 0) {
    const respSum = sumByModelField(obj.by_model, 'responses');
    if (respSum > 0) return respSum;
    const ansSum = sumByModelField(obj.by_model, 'answers');
    if (ansSum > 0) return ansSum;
    const qSum = sumByModelField(obj.by_model, 'questions');
    if (qSum > 0) return qSum;
  }

  const questions = asNumber(obj.questions);
  if (questions !== undefined && questions > 0) return questions;

  const modelsNum = asNumber(obj.models);
  if (modelsNum !== undefined && modelsNum > 0) return modelsNum;
  if (Array.isArray(obj.models) && obj.models.length > 0) return obj.models.length;

  const fallback =
    asNumber(obj.total) ??
    asNumber(obj.count) ??
    asNumber(obj.citations) ??
    asNumber(obj.mentions) ??
    asNumber(obj.hits) ??
    asNumber(obj.answers);
  return fallback !== undefined && fallback >= 0 ? fallback : 0;
}

function getTypeLabel(typeKey: string): string {
  const lower = typeKey.trim().toLowerCase();
  if (!lower) return '미분류';
  return CITATION_TYPE_LABELS[lower] || typeKey.trim();
}

/**
 * GenRank API v2 /categories/{key}/citations 응답 파싱
 * - domains[]: responses (없으면 questions, models, count 등) 사용
 * - types[]: { type, by_model: [{ model_id, responses, questions, answers }] } 합계(또는 total) 집계
 * - 실제 type명 한글 라벨 매핑으로 "기타 100.0%" 방지
 */
export function extractCitationsInsight(
  payload: unknown,
  categoryKey: string,
  categoryName: string,
  fallbackWeekStart: string | null = null,
): GenRankCitationsInsight | null {
  const root = unwrapData(payload);
  if (!root) return null;

  const weekStart =
    asString(root.week_start || root.weekStart) || fallbackWeekStart || null;

  const typeCounts = new Map<string, number>();
  const rawTypes = root.types || root.source_types || root.by_type;
  if (Array.isArray(rawTypes)) {
    for (const item of rawTypes) {
      const obj = asObject(item);
      if (!obj) continue;
      const typeKey =
        asString(obj.type || obj.source_type || obj.key || obj.name || obj.category || obj.kind).toLowerCase() ||
        'other';
      const count = extractTypeCount(obj);
      if (count > 0) {
        typeCounts.set(typeKey, (typeCounts.get(typeKey) || 0) + count);
      }
    }
  } else if (asObject(rawTypes)) {
    for (const [key, val] of Object.entries(asObject(rawTypes)!)) {
      const obj = asObject(val);
      const count = obj ? extractTypeCount(obj) : asNumber(val) ?? 0;
      if (count > 0) {
        typeCounts.set(key.toLowerCase(), (typeCounts.get(key.toLowerCase()) || 0) + count);
      }
    }
  }

  const rawDomains = Array.isArray(root.domains)
    ? root.domains
    : Array.isArray(root.top_domains)
      ? root.top_domains
      : [];

  const domains: GenRankCitationDomain[] = [];
  for (const rawD of rawDomains) {
    const obj = asObject(rawD);
    if (!obj) continue;
    const domain = asString(obj.domain || obj.host || obj.name);
    if (!domain) continue;
    const typeKey =
      asString(obj.type || obj.source_type || obj.category || obj.kind).toLowerCase() ||
      undefined;
    const count = extractDomainCount(obj);
    const pct = asNumber(obj.pct ?? obj.share ?? obj.ratio);

    const urls: Array<{ url: string; title?: string; count?: number }> = [];
    const rawUrls = Array.isArray(obj.urls)
      ? obj.urls
      : Array.isArray(obj.top_urls)
        ? obj.top_urls
        : Array.isArray(obj.links)
          ? obj.links
          : [];
    for (const rawU of rawUrls) {
      if (typeof rawU === 'string') {
        const safe = safeHttpUrl(rawU);
        if (safe) urls.push({ url: safe });
      } else {
        const uObj = asObject(rawU);
        if (!uObj) continue;
        const safe = safeHttpUrl(uObj.url || uObj.href || uObj.link);
        if (!safe) continue;
        urls.push({
          url: safe,
          title: asString(uObj.title || uObj.label) || undefined,
          count: asNumber(uObj.responses ?? uObj.count ?? uObj.citations ?? uObj.mentions),
        });
      }
    }

    domains.push({
      domain,
      type: typeKey,
      count,
      pct: pct !== undefined ? round1(pct <= 1 && pct > 0 ? pct * 100 : pct) : undefined,
      urls: urls.slice(0, 3),
    });

    // types 맵이 비어 있고 도메인에 type이 있으면 도메인 responses/count로 실제 유형 집계
    if (typeCounts.size === 0 && typeKey && count > 0) {
      typeCounts.set(typeKey, (typeCounts.get(typeKey) || 0) + count);
    }
  }

  // root.urls가 별도로 제공되면 도메인별 URL이 없는 항목에 매핑
  if (Array.isArray(root.urls) && root.urls.length > 0 && domains.some((d) => d.urls.length === 0)) {
    for (const rawU of root.urls) {
      const uObj = asObject(rawU);
      const safe =
        typeof rawU === 'string'
          ? safeHttpUrl(rawU)
          : safeHttpUrl(uObj?.url || uObj?.href || uObj?.link);
      if (!safe) continue;
      let host = '';
      try {
        host = new URL(safe).hostname.replace(/^www\./, '');
      } catch {
        continue;
      }
      const explicitDomain = asString(uObj?.domain).replace(/^www\./, '');
      const match = domains.find((d) => {
        const dClean = d.domain.replace(/^www\./, '');
        return dClean === host || (explicitDomain && dClean === explicitDomain);
      });
      if (match && match.urls.length < 3 && !match.urls.some((u) => u.url === safe)) {
        match.urls.push({
          url: safe,
          title: asString(uObj?.title || uObj?.label) || undefined,
          count: asNumber(uObj?.responses ?? uObj?.count ?? uObj?.citations),
        });
      }
    }
  }

  domains.sort((a, b) => b.count - a.count);

  const typeSum = Array.from(typeCounts.values()).reduce((acc, v) => acc + v, 0);
  const domainSum = domains.reduce((acc, d) => acc + d.count, 0);

  let totalCitations =
    asNumber(
      root.total_citations ?? root.total_responses ?? root.total ?? root.citations_count,
    ) ?? 0;
  if (totalCitations <= 0) {
    totalCitations = typeSum > 0 ? typeSum : domainSum;
  }

  if (totalCitations <= 0 && domains.length === 0 && typeCounts.size === 0) {
    return null;
  }

  // 도메인별 pct가 없으면 실제 responses/count 합계 기준 비중 계산
  const domainDenom = domainSum > 0 ? domainSum : totalCitations || 1;
  for (const d of domains) {
    if (d.pct === undefined && d.count > 0 && domainDenom > 0) {
      d.pct = round1((d.count / domainDenom) * 100);
    }
  }

  const denom = typeSum > 0 ? typeSum : domainSum > 0 ? domainSum : totalCitations || 1;
  const types: GenRankCitationTypeStat[] = Array.from(typeCounts.entries())
    .map(([type, count]) => ({
      type,
      label: getTypeLabel(type),
      count,
      pct: round1((count / denom) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  const blogCommunitySum = types
    .filter((t) => BLOG_COMMUNITY_TYPES.has(t.type) || BLOG_COMMUNITY_TYPES.has(t.label))
    .reduce((acc, t) => acc + t.count, 0);
  const officialRefSum = types
    .filter((t) => OFFICIAL_REF_TYPES.has(t.type) || OFFICIAL_REF_TYPES.has(t.label))
    .reduce((acc, t) => acc + t.count, 0);

  return {
    categoryKey,
    categoryName,
    weekStart,
    totalCitations,
    types,
    blogCommunityPct: denom > 0 ? round1((blogCommunitySum / denom) * 100) : 0,
    officialRefPct: denom > 0 ? round1((officialRefSum / denom) * 100) : 0,
    domains: domains.slice(0, 10),
    genrankUrl: `${GENRANK_KO_KR}/sources`,
  };
}

/**
 * GenRank API v2 /categories/{key}/history 응답 파싱
 * 지원 구조: weeks/dates/periods + entities/series/items/rows + points/history/values/ranks (객체·숫자 배열 모두 호환)
 */
export function extractHistoryInsight(
  payload: unknown,
  categoryKey: string,
  fallbackWeekStart: string | null = null,
): GenRankHistoryInsight | null {
  const root = unwrapData(payload);
  if (!root) return null;

  const rawWeeks = Array.isArray(root.weeks)
    ? root.weeks
    : Array.isArray(root.dates)
      ? root.dates
      : Array.isArray(root.periods)
        ? root.periods
        : Array.isArray(root.labels)
          ? root.labels
          : [];
  const weeks = rawWeeks
    .map((w) => {
      if (typeof w === 'string') return w.trim();
      const obj = asObject(w);
      return asString(obj?.week_start || obj?.weekStart || obj?.week || obj?.date || obj?.label);
    })
    .filter(Boolean);

  let rawEntities: Array<{ key?: string; value: unknown }> = [];
  const listSource =
    (Array.isArray(root.entities) && root.entities) ||
    (Array.isArray(root.series) && root.series) ||
    (Array.isArray(root.items) && root.items) ||
    (Array.isArray(root.rows) && root.rows) ||
    (Array.isArray(root.history) && root.history) ||
    null;

  if (listSource) {
    rawEntities = listSource.map((value) => ({ value }));
  } else if (asObject(root.entities)) {
    rawEntities = Object.entries(asObject(root.entities)!).map(([key, value]) => ({
      key,
      value,
    }));
  } else if (asObject(root.series)) {
    rawEntities = Object.entries(asObject(root.series)!).map(([key, value]) => ({
      key,
      value,
    }));
  }

  const entities: GenRankHistoryEntity[] = [];

  for (const entry of rawEntities) {
    const obj = asObject(entry.value);
    if (!obj) continue;
    const slug = asString(obj.slug || obj.entity_slug) || undefined;
    const id = asString(obj.id || obj.entity_id || slug || entry.key || obj.name);
    const name = asString(obj.name || obj.entity_name || obj.brand || obj.label || entry.key);
    if (!id || !name) continue;

    const rawPoints = Array.isArray(obj.points)
      ? obj.points
      : Array.isArray(obj.history)
        ? obj.history
        : Array.isArray(obj.series)
          ? obj.series
          : Array.isArray(obj.values)
            ? obj.values
            : Array.isArray(obj.ranks)
              ? obj.ranks
              : Array.isArray(obj.data)
                ? obj.data
                : [];

    const points: GenRankHistoryPoint[] = [];
    rawPoints.forEach((rawP, idx) => {
      if (typeof rawP === 'number' && Number.isFinite(rawP)) {
        const week = weeks[idx] || `W${idx + 1}`;
        points.push({ week, rank: rawP > 0 ? rawP : null, score: null, mentionRate: null });
        return;
      }
      if (rawP === null || rawP === undefined) return;
      const pObj = asObject(rawP);
      if (!pObj) return;
      const week =
        asString(
          pObj.week_start || pObj.weekStart || pObj.week || pObj.date || pObj.period || pObj.label,
        ) ||
        weeks[idx] ||
        '';
      if (!week) return;
      const rank = asNumber(pObj.rank ?? pObj.position ?? pObj.avg_rank ?? pObj.r);
      const score = asNumber(pObj.score ?? pObj.points ?? pObj.visibility_score ?? pObj.value);
      const mentionRate = asNumber(
        pObj.mention_rate ?? pObj.mentionRate ?? pObj.share ?? pObj.rate ?? pObj.visibility,
      );
      points.push({
        week,
        rank: rank !== undefined && rank > 0 ? rank : null,
        score: score !== undefined ? score : null,
        mentionRate: mentionRate !== undefined ? mentionRate : null,
      });
    });

    points.sort((a, b) => a.week.localeCompare(b.week));

    const rankedPoints = points.filter((p) => typeof p.rank === 'number' && p.rank > 0);
    const scoredPoints = points.filter(
      (p) => typeof p.mentionRate === 'number' || typeof p.score === 'number',
    );

    const latestRank =
      rankedPoints[rankedPoints.length - 1]?.rank ??
      asNumber(obj.latest_rank ?? obj.current_rank ?? obj.rank) ??
      null;
    const prevRank =
      (rankedPoints.length >= 2 ? rankedPoints[rankedPoints.length - 2]?.rank : null) ??
      asNumber(obj.prev_rank ?? obj.previous_rank) ??
      null;
    const earliestRank =
      (rankedPoints.length >= 2 ? rankedPoints[0]?.rank : null) ?? prevRank ?? null;

    const explicitDelta = asNumber(obj.weekly_delta ?? obj.rank_change ?? obj.delta ?? obj.change);
    const weeklyDelta =
      latestRank !== null && prevRank !== null
        ? prevRank - latestRank
        : explicitDelta !== undefined
          ? explicitDelta
          : null;
    const trend12wDelta =
      latestRank !== null && earliestRank !== null
        ? earliestRank - latestRank
        : weeklyDelta;

    const latestScoreVal =
      scoredPoints.length > 0
        ? (scoredPoints[scoredPoints.length - 1].mentionRate ??
            scoredPoints[scoredPoints.length - 1].score ??
            null)
        : null;
    const prevScoreVal =
      scoredPoints.length >= 2
        ? (scoredPoints[scoredPoints.length - 2].mentionRate ??
            scoredPoints[scoredPoints.length - 2].score ??
            null)
        : null;
    const scoreDelta =
      latestScoreVal !== null && prevScoreVal !== null
        ? round1(latestScoreVal - prevScoreVal)
        : null;

    if (points.length === 0 && latestRank === null && weeklyDelta === null) continue;

    entities.push({
      id,
      slug,
      name,
      categoryKey,
      latestRank,
      prevRank,
      weeklyDelta,
      trend12wDelta,
      latestScore: latestScoreVal,
      prevScore: prevScoreVal,
      scoreDelta,
      points,
      genrankUrl:
        asString(obj.url || obj.genrank_url) ||
        (slug
          ? `${GENRANK_KO_KR}/e/${encodeURIComponent(slug)}`
          : `${GENRANK_KO_KR}/c/${encodeURIComponent(categoryKey)}`),
    });
  }

  if (entities.length === 0) return null;

  // 순위 기반 급상승/급락 우선, 없으면 score/mentionRate 변화로 보강
  const rankRisers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta > 0)
    .sort((a, b) => (b.weeklyDelta || 0) - (a.weeklyDelta || 0))
    .slice(0, 5);
  const rankFallers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta < 0)
    .sort((a, b) => (a.weeklyDelta || 0) - (b.weeklyDelta || 0))
    .slice(0, 5);

  const risers =
    rankRisers.length > 0
      ? rankRisers
      : [...entities]
          .filter((e) => typeof e.scoreDelta === 'number' && e.scoreDelta > 0)
          .sort((a, b) => (b.scoreDelta || 0) - (a.scoreDelta || 0))
          .slice(0, 5);

  const fallers =
    rankFallers.length > 0
      ? rankFallers
      : [...entities]
          .filter((e) => typeof e.scoreDelta === 'number' && e.scoreDelta < 0)
          .sort((a, b) => (a.scoreDelta || 0) - (b.scoreDelta || 0))
          .slice(0, 5);

  const fallbackWeeks =
    weeks.length > 0
      ? weeks
      : Array.from(new Set(entities.flatMap((e) => e.points.map((p) => p.week)))).sort();

  return {
    weeks: fallbackWeeks.length > 0 ? fallbackWeeks : fallbackWeekStart ? [fallbackWeekStart] : [],
    entities,
    risers,
    fallers,
    genrankUrl: `${GENRANK_KO_KR}/c/${encodeURIComponent(categoryKey)}`,
  };
}

/**
 * GenRank API v2 /categories/{key}/graph 응답 파싱
 * 기대 필드: nodes, edges (edges[].answers 포함)
 */
export function extractGraphInsight(
  payload: unknown,
  categoryKey: string,
): GenRankGraphInsight | null {
  const root = unwrapData(payload);
  if (!root) return null;

  const rawNodes = Array.isArray(root.nodes) ? root.nodes : [];
  const rawEdges = Array.isArray(root.edges) ? root.edges : [];

  const nodeNameMap = new Map<string, string>();
  const nodes: GenRankGraphNode[] = [];

  for (const rawN of rawNodes) {
    const obj = asObject(rawN);
    if (!obj) continue;
    const id = asString(obj.id || obj.node_id || obj.entity_id || obj.slug || obj.name);
    const name = asString(obj.name || obj.label || obj.entity_name || id);
    if (!id || !name) continue;
    const slug = asString(obj.slug || obj.entity_slug) || undefined;
    nodeNameMap.set(id, name);
    nodes.push({
      id,
      slug,
      name,
      type: asString(obj.type || obj.kind || obj.node_type) || undefined,
      count: asNumber(obj.count ?? obj.mentions ?? obj.answers),
      categoryKey,
    });
  }

  const edges: GenRankGraphEdge[] = [];
  for (const rawE of rawEdges) {
    const obj = asObject(rawE);
    if (!obj) continue;
    const source = asString(obj.source || obj.from || obj.a);
    const target = asString(obj.target || obj.to || obj.b);
    if (!source || !target || source === target) continue;
    const answers =
      asNumber(obj.answers ?? obj.co_mentions ?? obj.count ?? obj.weight) ?? 0;
    if (answers <= 0) continue;
    edges.push({
      source,
      target,
      sourceName: nodeNameMap.get(source) || asString(obj.source_name) || source,
      targetName: nodeNameMap.get(target) || asString(obj.target_name) || target,
      answers: Math.round(answers),
      weight: asNumber(obj.weight),
      categoryKey,
    });
  }

  if (edges.length === 0 && nodes.length === 0) return null;
  edges.sort((a, b) => b.answers - a.answers);

  return {
    nodes,
    edges,
    genrankUrl: `${GENRANK_KO_KR}/c/${encodeURIComponent(categoryKey)}`,
  };
}

/**
 * 이미 저장된 스냅샷의 categories[key].{citations, history, graph} 원문에서
 * 항상 최신 파서로 실데이터를 재추출한다 (구버전 파서로 null/0이 저장된 스냅샷도 즉시 복구).
 */
export function resolveCategoryV2Insights(
  insights: GenRankInsights | null | undefined,
  categories: Record<string, GenRankSnapshotCategory> | null | undefined,
  activeCategoryKey: string,
  fallbackWeekStart: string | null = null,
): {
  citations: GenRankCitationsInsight | null;
  history: GenRankHistoryInsight | null;
  graph: GenRankGraphInsight | null;
} {
  const cat = categories?.[activeCategoryKey];
  const catName = cat?.name || (activeCategoryKey.includes('camping') ? '캠핑용품' : '유모차');
  const catWeek = cat?.week_start || fallbackWeekStart || null;

  const rawCitParsed = cat?.citations
    ? extractCitationsInsight(cat.citations, activeCategoryKey, catName, catWeek)
    : null;
  const fallbackCit =
    insights?.citations_by_category?.[activeCategoryKey] || insights?.citations || null;
  const citations =
    rawCitParsed && rawCitParsed.totalCitations > 0
      ? rawCitParsed
      : fallbackCit && fallbackCit.totalCitations > 0
        ? fallbackCit
        : rawCitParsed || fallbackCit || null;

  const rawHistParsed = cat?.history
    ? extractHistoryInsight(cat.history, activeCategoryKey, catWeek)
    : null;
  const fallbackHist =
    insights?.history_by_category?.[activeCategoryKey] || insights?.history || null;
  const history =
    rawHistParsed && rawHistParsed.entities.length > 0
      ? rawHistParsed
      : fallbackHist && fallbackHist.entities.length > 0
        ? fallbackHist
        : rawHistParsed || fallbackHist || null;

  const rawGraphParsed = cat?.graph
    ? extractGraphInsight(cat.graph, activeCategoryKey)
    : null;
  const fallbackGraph =
    insights?.graph_by_category?.[activeCategoryKey] || insights?.graph || null;
  const graph =
    rawGraphParsed && rawGraphParsed.edges.length > 0
      ? rawGraphParsed
      : fallbackGraph && fallbackGraph.edges.length > 0
        ? fallbackGraph
        : rawGraphParsed || fallbackGraph || null;

  return { citations, history, graph };
}

function rowMatchesEntityName(row: EvaluatedRow, name: string): boolean {
  const nNorm = normalizeToken(name);
  if (!nNorm || nNorm.length < 2) return false;
  const brandNorm = normalizeToken(row.brand);
  const modelNorm = normalizeToken(row.modelName === '치수 미등록' ? '' : row.modelName);
  const fullNorm = `${brandNorm}${modelNorm}`;
  if (brandNorm && (brandNorm === nNorm || nNorm.includes(brandNorm) || brandNorm.includes(nNorm))) {
    return true;
  }
  if (fullNorm && (fullNorm.includes(nNorm) || nNorm.includes(fullNorm))) {
    return true;
  }
  return false;
}

export interface GraphPassingAlternative {
  row: EvaluatedRow;
  answers: number;
  sourceLabel: string;
  neighborLabel: string;
}

/**
 * /graph edges[]에서 현재 선택 제품과 함께 언급(co-mention)된 브랜드/모델 중
 * 현재 차량 트렁크에 실제로 '여유(ok)' 판정을 받는 대안을 answers 내림차순으로 반환한다.
 */
export function findGraphPassingAlternatives(
  graph: GenRankGraphInsight | null | undefined,
  targetRow: EvaluatedRow | null,
  allRows: EvaluatedRow[],
  limit = 3,
): GraphPassingAlternative[] {
  if (!graph || !graph.edges.length || !targetRow) return [];

  const targetKeys = [
    targetRow.entityId,
    targetRow.specId,
    targetRow.brand,
    targetRow.modelName === '치수 미등록' ? '' : targetRow.modelName,
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => v.trim());

  const targetNorms = targetKeys.map(normalizeToken).filter((t) => t.length >= 2);
  const isTargetNode = (id: string, name: string): boolean => {
    const idNorm = normalizeToken(id);
    const nameNorm = normalizeToken(name);
    if (targetKeys.includes(id)) return true;
    return targetNorms.some(
      (t) =>
        (nameNorm && (nameNorm === t || nameNorm.includes(t) || t.includes(nameNorm))) ||
        (idNorm && idNorm === t),
    );
  };

  const results: GraphPassingAlternative[] = [];
  const seenRowKeys = new Set<string>([targetRow.rowKey]);

  for (const edge of graph.edges) {
    let sourceLabel = '';
    let neighborId = '';
    let neighborName = '';
    if (isTargetNode(edge.source, edge.sourceName)) {
      sourceLabel = edge.sourceName;
      neighborId = edge.target;
      neighborName = edge.targetName;
    } else if (isTargetNode(edge.target, edge.targetName)) {
      sourceLabel = edge.targetName;
      neighborId = edge.source;
      neighborName = edge.sourceName;
    } else {
      continue;
    }

    const match = allRows.find(
      (r) =>
        !seenRowKeys.has(r.rowKey) &&
        r.fit.verdict === 'ok' &&
        (r.entityId === neighborId || rowMatchesEntityName(r, neighborName)),
    );
    if (!match) continue;
    seenRowKeys.add(match.rowKey);
    results.push({
      row: match,
      answers: edge.answers,
      sourceLabel,
      neighborLabel: neighborName,
    });
    if (results.length >= limit) break;
  }

  return results;
}

export interface HistoryPassingRiser {
  entity: GenRankHistoryEntity;
  row: EvaluatedRow;
}

/**
 * /history entities[].points[]에서 최근 12주(또는 제공 기간) AI 추천 순위가 오른 모델 중
 * 현재 차량 트렁크에 실제로 '여유(ok)' 통과하는 모델을 매칭한다.
 */
export function findHistoryPassingRisers(
  history: GenRankHistoryInsight | null | undefined,
  allRows: EvaluatedRow[],
  limit = 3,
): HistoryPassingRiser[] {
  if (!history || !history.entities.length) return [];

  const climbed = history.entities
    .filter((e) => typeof e.trend12wDelta === 'number' && e.trend12wDelta > 0)
    .sort((a, b) => (b.trend12wDelta || 0) - (a.trend12wDelta || 0));

  const out: HistoryPassingRiser[] = [];
  const seenRowKeys = new Set<string>();

  for (const entity of climbed) {
    const match = allRows.find(
      (r) =>
        !seenRowKeys.has(r.rowKey) &&
        r.fit.verdict === 'ok' &&
        (r.entityId === entity.id || rowMatchesEntityName(r, entity.name)),
    );
    if (!match) continue;
    seenRowKeys.add(match.rowKey);
    out.push({ entity, row: match });
    if (out.length >= limit) break;
  }

  return out;
}

export function hasAnyV2InsightData(insights: GenRankInsights | null | undefined): boolean {
  if (!insights) return false;
  const hasCit = Boolean(
    (insights.citations &&
      (insights.citations.totalCitations > 0 || insights.citations.domains.length > 0)) ||
      (insights.citations_by_category &&
        Object.values(insights.citations_by_category).some(
          (c) => c.totalCitations > 0 || c.domains.length > 0,
        )),
  );
  const hasHist = Boolean(
    (insights.history && insights.history.entities.length > 0) ||
      (insights.history_by_category &&
        Object.values(insights.history_by_category).some((h) => h.entities.length > 0)),
  );
  const hasGraph = Boolean(
    (insights.graph && insights.graph.edges.length > 0) ||
      (insights.graph_by_category &&
        Object.values(insights.graph_by_category).some((g) => g.edges.length > 0)),
  );
  return hasCit || hasHist || hasGraph;
}

export function mergeCitationsInsights(
  list: GenRankCitationsInsight[],
): GenRankCitationsInsight | null {
  if (list.length === 0) return null;
  if (list.length === 1) return list[0];
  return list[0];
}

export function mergeHistoryInsights(
  list: GenRankHistoryInsight[],
): GenRankHistoryInsight | null {
  if (list.length === 0) return null;
  const weeks = Array.from(new Set(list.flatMap((h) => h.weeks))).sort();
  const entities = list.flatMap((h) => h.entities);
  if (entities.length === 0) return null;
  const rankRisers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta > 0)
    .sort((a, b) => (b.weeklyDelta || 0) - (a.weeklyDelta || 0))
    .slice(0, 5);
  const rankFallers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta < 0)
    .sort((a, b) => (a.weeklyDelta || 0) - (b.weeklyDelta || 0))
    .slice(0, 5);
  const risers =
    rankRisers.length > 0
      ? rankRisers
      : [...entities]
          .filter((e) => typeof e.scoreDelta === 'number' && e.scoreDelta > 0)
          .sort((a, b) => (b.scoreDelta || 0) - (a.scoreDelta || 0))
          .slice(0, 5);
  const fallers =
    rankFallers.length > 0
      ? rankFallers
      : [...entities]
          .filter((e) => typeof e.scoreDelta === 'number' && e.scoreDelta < 0)
          .sort((a, b) => (a.scoreDelta || 0) - (b.scoreDelta || 0))
          .slice(0, 5);
  return {
    weeks,
    entities,
    risers,
    fallers,
    genrankUrl: list[0].genrankUrl,
  };
}

export function mergeGraphInsights(
  list: GenRankGraphInsight[],
): GenRankGraphInsight | null {
  if (list.length === 0) return null;
  const nodeMap = new Map<string, GenRankGraphNode>();
  for (const g of list) {
    for (const n of g.nodes) {
      if (!nodeMap.has(`${g.genrankUrl}:${n.id}`)) {
        nodeMap.set(`${g.genrankUrl}:${n.id}`, n);
      }
    }
  }
  const edges = list.flatMap((g) => g.edges).sort((a, b) => b.answers - a.answers);
  if (edges.length === 0 && nodeMap.size === 0) return null;
  return {
    nodes: Array.from(nodeMap.values()),
    edges,
    genrankUrl: list[0].genrankUrl,
  };
}
