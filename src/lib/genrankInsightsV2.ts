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
} from '../types/fit.ts';

const GENRANK_KO_KR = 'https://www.genrank.com/ko-kr';

const CITATION_TYPE_LABELS: Record<string, string> = {
  community: '커뮤니티',
  blog: '블로그',
  social: '소셜',
  shopping: '쇼핑',
  media: '언론/미디어',
  reference: '레퍼런스',
  public: '공식/공공',
  other: '기타',
};

const BLOG_COMMUNITY_TYPES = new Set(['community', 'blog', 'social']);
const OFFICIAL_REF_TYPES = new Set(['reference', 'public']);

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
      nested.domains ||
      nested.weeks ||
      nested.entities ||
      nested.nodes ||
      nested.edges)
  ) {
    return nested;
  }
  return root;
}

/**
 * GenRank API v2 /categories/{key}/citations 응답 파싱
 * 기대 필드: types, domains, urls
 * 응답에 없는 값은 절대 지어내지 않고 null 반환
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
      const typeKey = asString(obj.type || obj.key || obj.name || obj.category).toLowerCase() || 'other';
      const count = asNumber(obj.count ?? obj.citations ?? obj.mentions ?? obj.value);
      if (count !== undefined && count >= 0) {
        typeCounts.set(typeKey, (typeCounts.get(typeKey) || 0) + count);
      }
    }
  } else if (asObject(rawTypes)) {
    for (const [key, val] of Object.entries(asObject(rawTypes)!)) {
      const obj = asObject(val);
      const count = obj
        ? asNumber(obj.count ?? obj.citations ?? obj.mentions ?? obj.value)
        : asNumber(val);
      if (count !== undefined && count >= 0) {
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
    const typeKey = asString(obj.type || obj.source_type || obj.category).toLowerCase() || undefined;
    const count = asNumber(obj.count ?? obj.citations ?? obj.mentions ?? obj.hits) ?? 0;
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
          count: asNumber(uObj.count ?? uObj.citations ?? uObj.mentions),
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

    // types 맵이 비어 있고 도메인에 type이 있으면 도메인 카운트로 실제 유형 집계
    if (typeCounts.size === 0 && typeKey && count > 0) {
      typeCounts.set(typeKey, (typeCounts.get(typeKey) || 0) + count);
    }
  }

  // root.urls가 별도로 제공되면 도메인별 URL이 없는 항목에 매핑
  if (Array.isArray(root.urls) && root.urls.length > 0 && domains.every((d) => d.urls.length === 0)) {
    for (const rawU of root.urls) {
      const uObj = asObject(rawU);
      const safe = typeof rawU === 'string'
        ? safeHttpUrl(rawU)
        : safeHttpUrl(uObj?.url || uObj?.href || uObj?.link);
      if (!safe) continue;
      let host = '';
      try {
        host = new URL(safe).hostname.replace(/^www\./, '');
      } catch {
        continue;
      }
      const match = domains.find((d) => d.domain.replace(/^www\./, '') === host);
      if (match && match.urls.length < 3) {
        match.urls.push({
          url: safe,
          title: asString(uObj?.title || uObj?.label) || undefined,
          count: asNumber(uObj?.count ?? uObj?.citations),
        });
      }
    }
  }

  domains.sort((a, b) => b.count - a.count);

  let totalCitations =
    asNumber(root.total_citations ?? root.total ?? root.citations_count) ?? 0;
  const typeSum = Array.from(typeCounts.values()).reduce((acc, v) => acc + v, 0);
  if (totalCitations <= 0) {
    totalCitations = typeSum > 0 ? typeSum : domains.reduce((acc, d) => acc + d.count, 0);
  }

  if (totalCitations <= 0 && domains.length === 0 && typeCounts.size === 0) {
    return null;
  }

  const denom = typeSum > 0 ? typeSum : totalCitations || 1;
  const types: GenRankCitationTypeStat[] = Array.from(typeCounts.entries())
    .map(([type, count]) => ({
      type,
      label: CITATION_TYPE_LABELS[type] || type,
      count,
      pct: round1((count / denom) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  const blogCommunitySum = types
    .filter((t) => BLOG_COMMUNITY_TYPES.has(t.type))
    .reduce((acc, t) => acc + t.count, 0);
  const officialRefSum = types
    .filter((t) => OFFICIAL_REF_TYPES.has(t.type))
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
 * 기대 필드: weeks, entities[].points[]
 */
export function extractHistoryInsight(
  payload: unknown,
  categoryKey: string,
  fallbackWeekStart: string | null = null,
): GenRankHistoryInsight | null {
  const root = unwrapData(payload);
  if (!root) return null;

  const rawWeeks = Array.isArray(root.weeks) ? root.weeks : [];
  const weeks = rawWeeks
    .map((w) => {
      if (typeof w === 'string') return w.trim();
      const obj = asObject(w);
      return asString(obj?.week_start || obj?.week || obj?.date);
    })
    .filter(Boolean);

  const rawEntities = Array.isArray(root.entities)
    ? root.entities
    : Array.isArray(root.items)
      ? root.items
      : [];

  const entities: GenRankHistoryEntity[] = [];

  for (const rawE of rawEntities) {
    const obj = asObject(rawE);
    if (!obj) continue;
    const slug = asString(obj.slug || obj.entity_slug) || undefined;
    const id = asString(obj.id || obj.entity_id || slug || obj.name);
    const name = asString(obj.name || obj.entity_name || obj.brand);
    if (!id || !name) continue;

    const rawPoints = Array.isArray(obj.points)
      ? obj.points
      : Array.isArray(obj.history)
        ? obj.history
        : Array.isArray(obj.series)
          ? obj.series
          : [];

    const points: GenRankHistoryPoint[] = [];
    rawPoints.forEach((rawP, idx) => {
      const pObj = asObject(rawP);
      if (!pObj) return;
      const week = asString(pObj.week_start || pObj.weekStart || pObj.week || pObj.date) || weeks[idx] || '';
      if (!week) return;
      const rank = asNumber(pObj.rank ?? pObj.position);
      const score = asNumber(pObj.score ?? pObj.points);
      const mentionRate = asNumber(pObj.mention_rate ?? pObj.mentionRate ?? pObj.share);
      points.push({
        week,
        rank: rank !== undefined ? rank : null,
        score: score !== undefined ? score : null,
        mentionRate: mentionRate !== undefined ? mentionRate : null,
      });
    });

    if (points.length === 0) continue;
    points.sort((a, b) => a.week.localeCompare(b.week));

    const rankedPoints = points.filter((p) => typeof p.rank === 'number' && p.rank > 0);
    const latestPoint = rankedPoints[rankedPoints.length - 1];
    const prevPoint = rankedPoints.length >= 2 ? rankedPoints[rankedPoints.length - 2] : undefined;
    const earliestPoint = rankedPoints.length >= 2 ? rankedPoints[0] : undefined;

    const latestRank = latestPoint?.rank ?? null;
    const prevRank = prevPoint?.rank ?? null;
    const weeklyDelta =
      latestRank !== null && prevRank !== null ? prevRank - latestRank : null;
    const trend12wDelta =
      latestRank !== null && earliestPoint?.rank != null
        ? earliestPoint.rank - latestRank
        : null;

    entities.push({
      id,
      slug,
      name,
      categoryKey,
      latestRank,
      prevRank,
      weeklyDelta,
      trend12wDelta,
      points,
      genrankUrl:
        asString(obj.url || obj.genrank_url) ||
        (slug
          ? `${GENRANK_KO_KR}/e/${encodeURIComponent(slug)}`
          : `${GENRANK_KO_KR}/c/${encodeURIComponent(categoryKey)}`),
    });
  }

  if (entities.length === 0) return null;

  const risers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta > 0)
    .sort((a, b) => (b.weeklyDelta || 0) - (a.weeklyDelta || 0))
    .slice(0, 5);

  const fallers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta < 0)
    .sort((a, b) => (a.weeklyDelta || 0) - (b.weeklyDelta || 0))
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
  return Boolean(
    (insights.citations && (insights.citations.totalCitations > 0 || insights.citations.domains.length > 0)) ||
      (insights.history && insights.history.entities.length > 0) ||
      (insights.graph && insights.graph.edges.length > 0),
  );
}

/**
 * 여러 카테고리의 citations 인사이트를 대표 1건으로 병합하거나 기본 카테고리 반환
 */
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
  const risers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta > 0)
    .sort((a, b) => (b.weeklyDelta || 0) - (a.weeklyDelta || 0))
    .slice(0, 5);
  const fallers = [...entities]
    .filter((e) => typeof e.weeklyDelta === 'number' && e.weeklyDelta < 0)
    .sort((a, b) => (a.weeklyDelta || 0) - (b.weeklyDelta || 0))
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
