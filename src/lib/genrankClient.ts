import type {
  ApiErrorInfo,
  GenRankCategory,
  GenRankEntityDetail,
  GenRankQuestion,
  GenRankRankingItem,
  GenRankResponseSample,
} from '../types/fit.ts';
import { buildQuestionUrl, extractResponseSamples } from './genrankAnalyzer.ts';

export const GENRANK_PUBLIC_URL = 'https://www.genrank.com/ko-kr';

interface ApiEnvelope<T = unknown> {
  ok: boolean;
  data?: T;
  code?: string;
  status?: number;
  message?: string;
  hint?: string;
}

export type FetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorInfo };

function safeHttpsUrl(candidate: unknown, fallback: string): string {
  if (typeof candidate !== 'string' || !candidate.trim()) return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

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

function extractArray(payload: unknown, keys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  const obj = asObject(payload);
  if (!obj) return [];
  for (const key of keys) {
    if (Array.isArray(obj[key])) return obj[key] as unknown[];
  }
  const nested = asObject(obj.data);
  if (nested) {
    for (const key of keys) {
      if (Array.isArray(nested[key])) return nested[key] as unknown[];
    }
  }
  return [];
}

async function requestJson(url: string): Promise<FetchResult<unknown>> {
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    let body: ApiEnvelope | null = null;
    try {
      body = (await response.json()) as ApiEnvelope;
    } catch {
      body = null;
    }

    if (!response.ok || !body || body.ok === false) {
      return {
        ok: false,
        error: {
          code: body?.code || `http_${response.status}`,
          status: body?.status || response.status,
          message: body?.message || `요청을 처리하지 못했습니다 (${response.status}).`,
          hint: body?.hint || '잠시 후 다시 시도해 주세요.',
        },
      };
    }

    return { ok: true, data: body.data };
  } catch {
    return {
      ok: false,
      error: {
        code: 'network_error',
        status: 0,
        message: '서버와 통신할 수 없습니다.',
        hint: '네트워크 연결을 확인하거나 잠시 후 다시 시도해 주세요.',
      },
    };
  }
}

export async function fetchGenRankRuns(): Promise<FetchResult<{ latestWeekStart: string | null }>> {
  const res = await requestJson('/api/runs');
  if (!res.ok) return res;

  const rootObj = asObject(res.data);
  const runs = extractArray(res.data, ['runs', 'items', 'results', 'data']);
  let latest: string | null = asString(rootObj?.latest_week_start || rootObj?.week_start) || null;

  for (const r of runs) {
    const obj = asObject(r);
    if (!obj) continue;
    const status = asString(obj.status).toLowerCase();
    if (status && status !== 'completed' && status !== 'done' && status !== 'succeeded') continue;
    const wk = asString(obj.week_start || obj.weekStart);
    if (wk && (!latest || wk > latest)) latest = wk;
  }

  return { ok: true, data: { latestWeekStart: latest } };
}

export async function fetchGenRankCategories(query: string): Promise<FetchResult<GenRankCategory[]>> {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  const qs = params.toString();
  const res = await requestJson(`/api/categories${qs ? `?${qs}` : ''}`);
  if (!res.ok) return res;

  const rawList = extractArray(res.data, ['categories', 'items', 'results', 'data']);
  const rootObj = asObject(res.data);
  const rootWeek = asString(rootObj?.week_start || rootObj?.weekStart);

  const normalized: GenRankCategory[] = [];
  for (const item of rawList) {
    const obj = asObject(item);
    if (!obj) continue;
    const key = asString(obj.key || obj.category_key || obj.slug || obj.id);
    const name = asString(obj.name || obj.label || obj.title || obj.category_name || key);
    if (!key || !name) continue;
    normalized.push({
      key,
      name,
      description: asString(obj.description || obj.summary) || undefined,
      weekStart: asString(obj.week_start || obj.weekStart) || rootWeek || undefined,
      genrankUrl: safeHttpsUrl(
        obj.url || obj.page_url || obj.genrank_url,
        `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(key)}`,
      ),
    });
  }

  return { ok: true, data: normalized };
}

export async function fetchGenRankRankings(
  categoryKey: string,
  limit = 50,
): Promise<FetchResult<{ items: GenRankRankingItem[]; weekStart?: string; categoryUrl: string }>> {
  const params = new URLSearchParams({ key: categoryKey, limit: String(limit) });
  const res = await requestJson(`/api/rankings?${params.toString()}`);
  if (!res.ok) return res;

  const rootObj = asObject(res.data);
  const rootWeek = asString(
    rootObj?.week_start ||
      rootObj?.weekStart ||
      asObject(rootObj?.edition)?.week_start ||
      asObject(rootObj?.meta)?.week_start,
  );
  const categoryUrl = safeHttpsUrl(
    rootObj?.url || rootObj?.page_url || rootObj?.genrank_url,
    `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(categoryKey)}`,
  );

  const rawList = extractArray(res.data, ['rankings', 'entities', 'items', 'results', 'brands']);
  const items: GenRankRankingItem[] = [];

  rawList.forEach((raw, index) => {
    const obj = asObject(raw);
    if (!obj) return;
    const entityObj = asObject(obj.entity);
    const slug = asString(obj.slug || entityObj?.slug);
    const id = asString(
      obj.entity_id || obj.entityId || entityObj?.id || obj.id || slug || `row-${index + 1}`,
    );
    const name = asString(
      obj.name || obj.entity_name || obj.brand_name || obj.brand || entityObj?.name || id,
    );
    if (!name) return;
    const rank = asNumber(obj.rank || obj.position || obj.ranking) ?? index + 1;
    const score = asNumber(obj.score ?? obj.genrank_score ?? obj.visibility_score ?? obj.points);
    const mentionShare = asNumber(obj.mention_rate ?? obj.mention_share ?? obj.share ?? obj.visibility);
    const aiCount = asNumber(obj.ai_count ?? obj.models_count ?? obj.mentioned_models);

    items.push({
      id,
      slug: slug || undefined,
      rank,
      name,
      score,
      mentionShare,
      aiCount,
      weekStart: asString(obj.week_start || obj.weekStart) || rootWeek || undefined,
      genrankUrl: safeHttpsUrl(
        obj.url || obj.page_url || obj.genrank_url || entityObj?.url,
        slug
          ? `${GENRANK_PUBLIC_URL}/e/${encodeURIComponent(slug)}`
          : categoryUrl,
      ),
      raw: obj,
    });
  });

  items.sort((a, b) => a.rank - b.rank);

  return {
    ok: true,
    data: {
      items,
      weekStart: rootWeek || items.find((i) => i.weekStart)?.weekStart,
      categoryUrl,
    },
  };
}

export async function fetchGenRankQuestions(
  categoryKey: string,
  limit = 50,
): Promise<FetchResult<GenRankQuestion[]>> {
  const params = new URLSearchParams({ key: categoryKey, limit: String(limit) });
  const res = await requestJson(`/api/questions?${params.toString()}`);
  if (!res.ok) return res;

  const fallbackCatUrl = `${GENRANK_PUBLIC_URL}/c/${encodeURIComponent(categoryKey)}`;
  const rawList = extractArray(res.data, ['questions', 'prompts', 'items', 'results']);
  const items: GenRankQuestion[] = [];

  rawList.forEach((raw, index) => {
    const obj = asObject(raw);
    if (!obj) {
      if (typeof raw === 'string' && raw.trim()) {
        items.push({
          id: `q-${index + 1}`,
          text: raw.trim(),
          genrankUrl: fallbackCatUrl,
        });
      }
      return;
    }
    const text = asString(obj.text || obj.question || obj.prompt || obj.query || obj.title);
    if (!text) return;
    const slug = asString(obj.slug || obj.question_slug);
    items.push({
      id: asString(obj.id || obj.question_id || slug || `q-${index + 1}`),
      slug: slug || undefined,
      text,
      topic: asString(obj.topic || obj.intent || obj.segment) || undefined,
      genrankUrl: safeHttpsUrl(
        obj.url || obj.page_url,
        slug ? buildQuestionUrl(slug, fallbackCatUrl) : fallbackCatUrl,
      ),
    });
  });

  return { ok: true, data: items };
}

export async function fetchGenRankMatrix(
  categoryKey: string,
  limit = 50,
): Promise<FetchResult<unknown>> {
  const params = new URLSearchParams({ key: categoryKey, limit: String(limit) });
  return requestJson(`/api/matrix?${params.toString()}`);
}

export async function fetchGenRankCitations(
  categoryKey: string,
  limit = 20,
  urls = 3,
): Promise<FetchResult<unknown>> {
  const params = new URLSearchParams({
    key: categoryKey,
    limit: String(limit),
    urls: String(urls),
  });
  return requestJson(`/api/citations?${params.toString()}`);
}

export async function fetchGenRankHistory(
  categoryKey: string,
  weeks = 12,
  top = 50,
): Promise<FetchResult<unknown>> {
  const params = new URLSearchParams({
    key: categoryKey,
    weeks: String(weeks),
    top: String(top),
  });
  return requestJson(`/api/history?${params.toString()}`);
}

export async function fetchGenRankGraph(
  categoryKey: string,
  nodes = 50,
  minAnswers = 2,
  domains = 10,
): Promise<FetchResult<unknown>> {
  const params = new URLSearchParams({
    key: categoryKey,
    nodes: String(nodes),
    min_answers: String(minAnswers),
    domains: String(domains),
  });
  return requestJson(`/api/graph?${params.toString()}`);
}

export async function fetchGenRankQuestionResults(
  slugs: string[],
  categoryKey?: string,
): Promise<FetchResult<GenRankResponseSample[]>> {
  const valid = slugs.map((s) => s.trim()).filter(Boolean).slice(0, 50);
  if (valid.length === 0) return { ok: true, data: [] };
  const params = new URLSearchParams({ slugs: valid.join(',') });
  const res = await requestJson(`/api/question-results?${params.toString()}`);
  if (!res.ok) return res;
  return { ok: true, data: extractResponseSamples(res.data, categoryKey) };
}

export async function fetchGenRankEntity(entityId: string): Promise<FetchResult<GenRankEntityDetail>> {
  const params = new URLSearchParams({ id: entityId });
  const res = await requestJson(`/api/entity?${params.toString()}`);
  if (!res.ok) return res;

  const rootObj = asObject(res.data);
  const entityObj = asObject(rootObj?.entity) || rootObj || {};
  const slug = asString(entityObj.slug);

  const aiBreakdown: Array<{ label: string; value: string }> = [];
  const rawModels = entityObj.by_model || entityObj.models || entityObj.ai_mentions || rootObj?.by_model;
  if (Array.isArray(rawModels)) {
    for (const m of rawModels) {
      const mObj = asObject(m);
      if (!mObj) continue;
      const label = asString(mObj.model || mObj.provider || mObj.name || mObj.engine);
      const val = asString(mObj.rank ? `#${mObj.rank}` : mObj.mention_rate ?? mObj.score ?? mObj.mentions ?? '');
      if (label && val) aiBreakdown.push({ label, value: val });
    }
  } else if (asObject(rawModels)) {
    for (const [k, v] of Object.entries(asObject(rawModels)!)) {
      const valStr = asString(v);
      if (valStr) aiBreakdown.push({ label: k, value: valStr });
    }
  }

  const citations: Array<{ title: string; url: string }> = [];
  const rawCitations = entityObj.citations || entityObj.sources || rootObj?.citations;
  if (Array.isArray(rawCitations)) {
    for (const c of rawCitations) {
      const cObj = asObject(c);
      if (!cObj) continue;
      const url = safeHttpsUrl(cObj.url || cObj.href || cObj.link, '');
      if (!url) continue;
      const title = asString(cObj.title || cObj.domain || url);
      citations.push({ title, url });
    }
  }

  return {
    ok: true,
    data: {
      id: asString(entityObj.id || entityId),
      name: asString(entityObj.name || entityObj.brand_name || entityId),
      summary: asString(entityObj.description || entityObj.summary) || undefined,
      mentionRate: asNumber(entityObj.mention_rate ?? entityObj.visibility ?? entityObj.share),
      rank: asNumber(entityObj.rank ?? entityObj.position),
      weekStart: asString(entityObj.week_start || entityObj.weekStart || rootObj?.week_start) || undefined,
      aiBreakdown,
      citations: citations.slice(0, 6),
      genrankUrl: safeHttpsUrl(
        entityObj.url || entityObj.page_url || entityObj.genrank_url,
        slug
          ? `${GENRANK_PUBLIC_URL}/e/${encodeURIComponent(slug)}`
          : `${GENRANK_PUBLIC_URL}/c/products-baby-strollers`,
      ),
    },
  };
}
