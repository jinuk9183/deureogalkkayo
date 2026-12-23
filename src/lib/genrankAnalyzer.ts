import { evaluateFit } from './fitEngine.ts';
import type {
  GenRankContradiction,
  GenRankInsights,
  GenRankModelStat,
  GenRankModelVariance,
  GenRankResponseSample,
  ProductDimensionEntry,
  SpacePreset,
} from '../types/fit.ts';

const GENRANK_KO_KR = 'https://www.genrank.com/ko-kr';
const TRUNK_KEYWORD_RE = /트렁크|접이|폴딩|크기|컴팩트|콤팩트|소형|부피|수납|기내반입/;
const PRIORITY_EXCERPT_RE = /트렁크|컴팩트|콤팩트|접이|폴딩|크기|부피/;
const NUMERIC_SPEC_RE = /\d{1,4}(?:\.\d+)?\s*(?:cm|mm|kg|ℓ|L|리터)/i;
const COMPACT_CLAIM_RE = /차에\s*쏙|트렁크에?\s*쏙|컴팩트|콤팩트|소형|경차에도|세단에도|작게\s*접/;

// 단독으로 등장하면 일반 명사·외래어와 혼동될 수 있는 모델 토큰 (반드시 브랜드 토큰과 함께 매칭)
const GENERIC_MODEL_TOKENS = new Set([
  'solo', '솔로',
  'clic', '클릭',
  'air', '에어',
  'mini', '미니',
  'lite', '라이트',
  'plus', '플러스',
  'pro', '프로',
  'one', '원',
  'max', '맥스',
  'slim', '슬림',
  'fold', '폴드',
  'pack', '팩',
  'home', '홈',
  'camp', '캠프',
  'tent', '텐트',
  'chair', '체어',
  'table', '테이블',
  'bag', '백',
  'box', '박스',
  'cabin', '캐빈',
  'trunk', '트렁크',
  'urban', '어반',
  'bee', '비',
  'day', '데이',
  'hub', '허브',
  'geo', '지오',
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

function pickModelLabel(obj: Record<string, unknown>): string {
  return (
    asString(obj.model_name) ||
    asString(obj.surface_name) ||
    asString(obj.model_id) ||
    asString(obj.surface_id) ||
    asString(obj.model) ||
    asString(obj.surface) ||
    asString(obj.provider) ||
    asString(obj.engine) ||
    asString(obj.llm)
  );
}

export function stripMarkdown(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/^\s*[-*+•]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/[*#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildQuestionUrl(slug: string, fallback = `${GENRANK_KO_KR}/c/products-baby-strollers`): string {
  const clean = slug.trim();
  if (!clean) return fallback;
  return `${GENRANK_KO_KR}/q/${encodeURIComponent(clean)}`;
}

export function extractResponseSamples(
  payload: unknown,
  defaultCategoryKey?: string,
): GenRankResponseSample[] {
  const samples: GenRankResponseSample[] = [];
  const root = asObject(payload);
  const rootCategoryKey =
    asString(root?.category_key || root?.categoryKey || root?.category) ||
    defaultCategoryKey ||
    undefined;
  const items: unknown[] = Array.isArray(payload)
    ? payload
    : Array.isArray(root?.results)
      ? root.results
      : Array.isArray(root?.questions)
        ? root.questions
        : Array.isArray(root?.items)
          ? root.items
          : Array.isArray(root?.data)
            ? root.data
            : [];

  for (const raw of items) {
    const obj = asObject(raw);
    if (!obj) continue;
    const slug = asString(obj.slug || obj.question_slug || obj.id);
    const question = asString(obj.question || obj.text || obj.prompt || obj.title);
    const weekStart = asString(obj.week_start || obj.weekStart) || undefined;
    const genrankUrl = buildQuestionUrl(slug);
    const outerModel = pickModelLabel(obj);
    const outerCategoryKey =
      asString(obj.category_key || obj.categoryKey || obj.category) ||
      rootCategoryKey ||
      undefined;

    const directText = asString(obj.response_text || obj.responseText || obj.answer || obj.content);
    if (directText) {
      samples.push({
        categoryKey: outerCategoryKey,
        slug,
        question,
        model: outerModel || '모델 미상',
        responseText: directText,
        weekStart,
        genrankUrl,
      });
    }

    const nested = obj.responses || obj.answers || obj.model_responses || obj.results;
    if (Array.isArray(nested)) {
      for (const r of nested) {
        const rObj = asObject(r);
        if (!rObj) continue;
        const text = asString(rObj.response_text || rObj.responseText || rObj.answer || rObj.content || rObj.text);
        if (!text) continue;
        const nestedModel = pickModelLabel(rObj) || outerModel || '모델 미상';
        const nestedSlug = asString(rObj.slug || slug);
        const nestedCategoryKey =
          asString(rObj.category_key || rObj.categoryKey || rObj.category) ||
          outerCategoryKey ||
          undefined;
        samples.push({
          categoryKey: nestedCategoryKey,
          slug: nestedSlug,
          question: asString(rObj.question || question),
          model: nestedModel,
          responseText: text,
          weekStart: asString(rObj.week_start || rObj.weekStart) || weekStart,
          genrankUrl: buildQuestionUrl(nestedSlug),
        });
      }
    }
  }

  return samples;
}

function truncateCleanly(text: string, maxLen = 120): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= maxLen * 0.65 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trim()}…`;
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsToken(lowerText: string, rawToken: string): boolean {
  const token = rawToken.trim().toLowerCase();
  if (!token) return false;
  // ASCII-only tokens use word-boundary guards so "solo" != "solomon", "clic" != "click"
  if (/^[a-z0-9\s\-+()./]+$/i.test(token)) {
    const re = new RegExp(`(?<![a-z0-9])${escapeRegExp(token)}(?![a-z0-9])`, 'i');
    return re.test(lowerText);
  }
  return lowerText.includes(token);
}

function isDistinctiveModelToken(rawToken: string): boolean {
  const token = rawToken.trim().toLowerCase();
  if (!token || GENERIC_MODEL_TOKENS.has(token)) return false;
  const compact = token.replace(/[\s\-+()./]/g, '');
  if (compact.length < 2) return false;
  if (/^\d+$/.test(compact)) return false;
  return true;
}

/**
 * 인용문 매칭 조건:
 * 1) excludePatterns가 있으면 제외
 * 2) 브랜드 토큰 + 모델 토큰이 같은 문장에 함께 포함되거나 (예: 리안 + 솔로, 부가부 + 폭스5),
 *    일반 단어가 아닌 2글자 이상 고유 모델 토큰이 포함될 때만 인정 (예: 폭스5, 드래곤플라이, 요요3)
 */
function matchesModelForQuote(sentence: string, spec: ProductDimensionEntry): boolean {
  const lower = sentence.toLowerCase();
  if (spec.excludePatterns?.some((ex) => lower.includes(ex.toLowerCase()))) return false;

  const modelTokens = (spec.modelPatterns || []).map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (modelTokens.length === 0) return false;

  const matchedModels = modelTokens.filter((tok) => containsToken(lower, tok));
  if (matchedModels.length === 0) return false;

  const brandTokens = (spec.brandTokens?.length ? spec.brandTokens : [spec.brand])
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const hasBrand = brandTokens.some((tok) => containsToken(lower, tok));

  if (hasBrand) return true;
  return matchedModels.some((tok) => isDistinctiveModelToken(tok));
}

function splitCleanSentences(text: string): string[] {
  return text
    .split(/\r?\n+/)
    .flatMap((line) => line.split(/(?<=[.!?다요])\s+/))
    .map((s) => stripMarkdown(s))
    .filter((s) => s.length >= 6);
}

function findSpecClaimMatches(
  text: string,
  specs: ProductDimensionEntry[],
  sampleCategoryKey?: string,
): Array<{ spec: ProductDimensionEntry; excerpt: string }> {
  if (!sampleCategoryKey) return [];
  const sentences = splitCleanSentences(text);
  if (sentences.length === 0) return [];

  const results: Array<{ spec: ProductDimensionEntry; excerpt: string }> = [];

  for (const spec of specs) {
    if (spec.matchable === false || !spec.modelPatterns?.length) continue;
    // 반드시 해당 모델과 같은 카테고리(categoryKey)의 질문 응답 안에서만 검색
    if (!spec.categoryKey || spec.categoryKey !== sampleCategoryKey) continue;

    const exactClaim = sentences.find(
      (s) =>
        matchesModelForQuote(s, spec) &&
        (COMPACT_CLAIM_RE.test(s) || PRIORITY_EXCERPT_RE.test(s)),
    );
    if (exactClaim) {
      results.push({ spec, excerpt: truncateCleanly(exactClaim, 120) });
    }
  }

  return results;
}

/**
 * GenRank API v2 /categories/{key}/matrix 응답 구조를 정확히 파싱한다.
 * 우선 구조: { surfaces: [{ model_id, name }], rows: [{ name, slug, rank, cells: [{ model_id, trials, mentions }] }] }
 * 보조 구조: by_model / models / scores / values 형태도 호환 지원한다.
 */
export function extractModelVariance(matrixPayload: unknown): GenRankModelVariance[] {
  const rawRoot = asObject(matrixPayload);
  if (!rawRoot) return [];

  // Unwrap nested { data: { surfaces, rows } } if present
  const nestedData = asObject(rawRoot.data);
  const root =
    nestedData && (Array.isArray(nestedData.rows) || Array.isArray(nestedData.surfaces))
      ? nestedData
      : rawRoot;

  // Build model_id -> display name map from surfaces[]
  const surfaceMap = new Map<string, string>();
  const surfaceList: Array<{ modelId: string; name: string }> = [];
  if (Array.isArray(root.surfaces)) {
    for (const s of root.surfaces) {
      const sObj = asObject(s);
      if (!sObj) continue;
      const modelId = asString(sObj.model_id || sObj.id || sObj.key || sObj.surface_id);
      const name = asString(sObj.name || sObj.display_name || sObj.label || modelId);
      if (modelId) {
        surfaceMap.set(modelId, name || modelId);
        surfaceList.push({ modelId, name: name || modelId });
      }
    }
  }

  const rows: unknown[] = Array.isArray(root.rows)
    ? root.rows
    : Array.isArray(root.entities)
      ? root.entities
      : Array.isArray(root.matrix)
        ? root.matrix
        : Array.isArray(root.items)
          ? root.items
          : [];

  const columnNames: string[] = Array.isArray(root.columns)
    ? root.columns.map((c) => (typeof c === 'string' ? c : asString(asObject(c)?.name || asObject(c)?.model_id || asObject(c)?.model || asObject(c)?.key)))
    : Array.isArray(root.models)
      ? root.models.map((c) => (typeof c === 'string' ? c : asString(asObject(c)?.name || asObject(c)?.model_id || asObject(c)?.model || asObject(c)?.key)))
      : surfaceList.map((s) => s.name);

  const variances: GenRankModelVariance[] = [];

  for (const rawRow of rows) {
    const rowObj = asObject(rawRow);
    if (!rowObj) continue;
    const entity = asString(rowObj.name || rowObj.entity || rowObj.entity_name || rowObj.brand);
    if (!entity) continue;
    const rank = asNumber(rowObj.rank || rowObj.position);
    const slug = asString(rowObj.slug || rowObj.entity_slug || rowObj.id);
    const genrankUrl =
      asString(rowObj.url || rowObj.genrank_url) ||
      (slug
        ? `${GENRANK_KO_KR}/e/${encodeURIComponent(slug)}`
        : `${GENRANK_KO_KR}/c/products-baby-strollers`);

    // 1) Primary GenRank v2 shape: rows[].cells[].{ model_id, trials, mentions }
    if (Array.isArray(rowObj.cells) && rowObj.cells.length > 0) {
      const stats: GenRankModelStat[] = [];
      rowObj.cells.forEach((cell, idx) => {
        const cObj = asObject(cell);
        if (!cObj) return;
        const modelId = asString(
          cObj.model_id || cObj.surface_id || cObj.model || surfaceList[idx]?.modelId || `model-${idx + 1}`,
        );
        const name = surfaceMap.get(modelId) || asString(cObj.name || cObj.model_name || columnNames[idx]) || modelId;
        const trials = asNumber(cObj.trials ?? cObj.total ?? cObj.samples ?? cObj.n);
        const mentions = asNumber(cObj.mentions ?? cObj.count ?? cObj.hits);

        if (trials !== undefined && trials > 0 && mentions !== undefined && mentions >= 0) {
          const rate = Math.round((mentions / trials) * 1000) / 10;
          stats.push({ modelId, name, mentions, trials, rate });
        } else {
          const fallbackRate = asNumber(cObj.mention_rate ?? cObj.rate ?? cObj.share ?? cObj.score ?? cObj.value);
          if (fallbackRate !== undefined) {
            stats.push({
              modelId,
              name,
              mentions: mentions ?? fallbackRate,
              trials: trials ?? 100,
              rate: Math.round(fallbackRate * 10) / 10,
            });
          }
        }
      });

      if (stats.length >= 2) {
        const sorted = [...stats].sort((a, b) => {
          if (b.rate !== a.rate) return b.rate - a.rate;
          return b.mentions - a.mentions;
        });
        const top = sorted[0];
        const low = sorted[sorted.length - 1];
        const spread = Math.round((top.rate - low.rate) * 10) / 10;
        if (spread > 0) {
          variances.push({
            entity,
            rank,
            topModel: top.name,
            topValue: top.rate,
            topMentions: top.mentions,
            topTrials: top.trials,
            lowModel: low.name,
            lowValue: low.rate,
            lowMentions: low.mentions,
            lowTrials: low.trials,
            spread,
            unit: '%p',
            models: sorted,
            genrankUrl,
          });
          continue;
        }
      }
    }

    // 2) Legacy compatibility shape: by_model / models / scores / values
    const cells: Array<{ model: string; value: number }> = [];
    const byModel = rowObj.by_model || rowObj.models || rowObj.scores || rowObj.values;

    if (Array.isArray(byModel)) {
      byModel.forEach((cell, idx) => {
        if (typeof cell === 'number' && Number.isFinite(cell)) {
          cells.push({ model: columnNames[idx] || `모델 ${idx + 1}`, value: cell });
        } else {
          const cObj = asObject(cell);
          if (!cObj) return;
          const mId = asString(cObj.model_id || cObj.model || cObj.name || cObj.provider || columnNames[idx]);
          const model = surfaceMap.get(mId) || mId;
          const val = asNumber(cObj.mention_rate ?? cObj.rate ?? cObj.share ?? cObj.score ?? cObj.count ?? cObj.value);
          if (model && val !== undefined) cells.push({ model, value: val });
        }
      });
    } else if (asObject(byModel)) {
      for (const [modelKey, rawVal] of Object.entries(asObject(byModel)!)) {
        const model = surfaceMap.get(modelKey) || modelKey;
        const val = asNumber(rawVal) ?? asNumber(asObject(rawVal)?.mention_rate ?? asObject(rawVal)?.count ?? asObject(rawVal)?.score);
        if (val !== undefined) cells.push({ model, value: val });
      }
    }

    if (cells.length < 2) continue;
    const sorted = [...cells].sort((a, b) => b.value - a.value);
    const top = sorted[0];
    const low = sorted[sorted.length - 1];
    const spread = Math.round((top.value - low.value) * 10) / 10;
    if (spread <= 0) continue;

    const unit: '%' | '%p' | '회' =
      top.value <= 100 && sorted.some((c) => !Number.isInteger(c.value))
        ? '%p'
        : top.value <= 100 && root.metric !== 'count'
          ? '%p'
          : '회';

    variances.push({
      entity,
      rank,
      topModel: top.model,
      topValue: Math.round(top.value * 10) / 10,
      lowModel: low.model,
      lowValue: Math.round(low.value * 10) / 10,
      spread,
      unit,
      genrankUrl,
    });
  }

  return variances
    .sort((a, b) => {
      if (b.spread !== a.spread) return b.spread - a.spread;
      return (a.rank ?? 999) - (b.rank ?? 999);
    })
    .slice(0, 4);
}

/**
 * 실제 GenRank v2 response_text 및 matrix 원문을 규칙 기반으로 분석한다.
 * 임의 수치·가짜 인용을 절대 만들지 않으며, 표본이 0건이면 null/빈 배열을 반환한다.
 */
export function analyzeGenRankResponses(
  samples: GenRankResponseSample[],
  matrixPayloads: unknown[],
  officialSpecs: ProductDimensionEntry[],
  referenceCar: SpacePreset,
  analyzedWeekStart: string | null,
): GenRankInsights {
  const validSamples = samples.filter((s) => s.responseText.trim().length > 0);
  const total = validSamples.length;

  let keywordMatch: GenRankInsights['keyword_match'] = null;
  let noNumericSpec: GenRankInsights['no_numeric_spec'] = null;
  const contradictions: GenRankContradiction[] = [];

  if (total > 0) {
    const kwSamples = validSamples.filter((s) => TRUNK_KEYWORD_RE.test(s.responseText));
    const noSpecSamples = validSamples.filter((s) => !NUMERIC_SPEC_RE.test(s.responseText));

    keywordMatch = {
      count: kwSamples.length,
      total,
      pct: Math.round((kwSamples.length / total) * 1000) / 10,
      sample_slug: kwSamples[0]?.slug || null,
      sample_url: kwSamples[0]?.genrankUrl || null,
    };

    noNumericSpec = {
      count: noSpecSamples.length,
      total,
      pct: Math.round((noSpecSamples.length / total) * 1000) / 10,
      sample_slug: noSpecSamples[0]?.slug || null,
      sample_url: noSpecSamples[0]?.genrankUrl || null,
    };

    const seenPairs = new Set<string>();
    for (const sample of validSamples) {
      if (!COMPACT_CLAIM_RE.test(sample.responseText) && !PRIORITY_EXCERPT_RE.test(sample.responseText)) {
        continue;
      }
      const candidates = findSpecClaimMatches(
        sample.responseText,
        officialSpecs,
        sample.categoryKey,
      );
      for (const { spec, excerpt } of candidates) {
        const fit = evaluateFit(spec.dimensions, referenceCar, { clearanceCm: 3, uprightOnly: false });
        const best = fit.best;
        if (!best) continue;
        if (!best.fitsOpening || fit.verdict === 'no') {
          const key = `${spec.id}:${sample.slug}`;
          if (seenPairs.has(key)) continue;
          seenPairs.add(key);
          contradictions.push({
            brand: spec.brand,
            modelName: spec.modelName,
            specId: spec.id,
            specDims: spec.dimensions,
            carName: referenceCar.name,
            openingMarginCm: best.minOpeningMargin,
            limitingFactor: best.limitingFactor,
            excerpt,
            aiModel: sample.model,
            slug: sample.slug,
            genrankUrl: sample.genrankUrl,
          });
          if (contradictions.length >= 3) break;
        }
      }
      if (contradictions.length >= 3) break;
    }
  }

  const modelVariance: GenRankModelVariance[] = [];
  for (const mp of matrixPayloads) {
    modelVariance.push(...extractModelVariance(mp));
  }
  modelVariance.sort((a, b) => {
    if (b.spread !== a.spread) return b.spread - a.spread;
    return (a.rank ?? 999) - (b.rank ?? 999);
  });

  return {
    sample_count: total,
    analyzed_week_start: analyzedWeekStart,
    keyword_match: keywordMatch,
    no_numeric_spec: noNumericSpec,
    contradictions,
    model_variance: modelVariance.slice(0, 4),
  };
}
