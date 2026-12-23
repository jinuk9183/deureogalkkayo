import { evaluateFit } from './fitEngine.ts';
import type {
  GenRankContradiction,
  GenRankInsights,
  GenRankModelVariance,
  GenRankResponseSample,
  ProductDimensionEntry,
  SpacePreset,
} from '../types/fit.ts';

const GENRANK_KO_KR = 'https://www.genrank.com/ko-kr';
const TRUNK_KEYWORD_RE = /트렁크|접이|폴딩|크기|컴팩트|콤팩트|소형|부피|수납|기내반입/;
const NUMERIC_SPEC_RE = /\d{1,4}(?:\.\d+)?\s*(?:cm|mm|kg|ℓ|L|리터)/i;
const COMPACT_CLAIM_RE = /차에\s*쏙|트렁크에?\s*쏙|컴팩트|콤팩트|소형|경차에도|세단에도|작게\s*접/;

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

export function buildQuestionUrl(slug: string, fallback = `${GENRANK_KO_KR}/c/products-baby-strollers`): string {
  const clean = slug.trim();
  if (!clean) return fallback;
  return `${GENRANK_KO_KR}/q/${encodeURIComponent(clean)}`;
}

export function extractResponseSamples(payload: unknown): GenRankResponseSample[] {
  const samples: GenRankResponseSample[] = [];
  const root = asObject(payload);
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

    // Direct response_text on result item
    const directText = asString(obj.response_text || obj.responseText || obj.answer || obj.content);
    if (directText) {
      samples.push({
        slug,
        question,
        model: asString(obj.model || obj.provider || obj.engine || obj.llm) || 'AI 모델',
        responseText: directText,
        weekStart,
        genrankUrl,
      });
    }

    // Nested responses array per question
    const nested = obj.responses || obj.answers || obj.model_responses || obj.results;
    if (Array.isArray(nested)) {
      for (const r of nested) {
        const rObj = asObject(r);
        if (!rObj) continue;
        const text = asString(rObj.response_text || rObj.responseText || rObj.answer || rObj.content || rObj.text);
        if (!text) continue;
        samples.push({
          slug: asString(rObj.slug || slug),
          question: asString(rObj.question || question),
          model: asString(rObj.model || rObj.provider || rObj.engine || rObj.llm) || 'AI 모델',
          responseText: text,
          weekStart: asString(rObj.week_start || rObj.weekStart) || weekStart,
          genrankUrl: buildQuestionUrl(asString(rObj.slug || slug)),
        });
      }
    }
  }

  return samples;
}

function extractMatchingExcerpt(text: string): string {
  const sentences = text
    .replace(/\r?\n+/g, ' ')
    .split(/(?<=[.!?다요])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const hit = sentences.find((s) => COMPACT_CLAIM_RE.test(s) || TRUNK_KEYWORD_RE.test(s)) || sentences[0] || text;
  const cleaned = hit.replace(/\s+/g, ' ').trim();
  return cleaned.length > 120 ? `${cleaned.slice(0, 118)}…` : cleaned;
}

function matchSpecInText(text: string, specs: ProductDimensionEntry[]): ProductDimensionEntry | null {
  const lower = text.toLowerCase();
  for (const spec of specs) {
    if (spec.matchable === false) continue;
    if (!spec.modelPatterns || spec.modelPatterns.length === 0) continue;
    if (spec.excludePatterns?.some((ex) => lower.includes(ex.toLowerCase()))) continue;
    const hasModel = spec.modelPatterns.some((mp) => lower.includes(mp.toLowerCase()));
    if (!hasModel) continue;
    const brandTokens = spec.brandTokens?.length ? spec.brandTokens : [spec.brand];
    const hasBrand = brandTokens.some((bt) => lower.includes(bt.toLowerCase()));
    if (hasBrand || hasModel) {
      return spec;
    }
  }
  return null;
}

export function extractModelVariance(matrixPayload: unknown): GenRankModelVariance[] {
  const root = asObject(matrixPayload);
  if (!root) return [];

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
    ? root.columns.map((c) => (typeof c === 'string' ? c : asString(asObject(c)?.name || asObject(c)?.model || asObject(c)?.key)))
    : Array.isArray(root.models)
      ? root.models.map((c) => (typeof c === 'string' ? c : asString(asObject(c)?.name || asObject(c)?.model || asObject(c)?.key)))
      : [];

  const variances: GenRankModelVariance[] = [];

  for (const rawRow of rows) {
    const rowObj = asObject(rawRow);
    if (!rowObj) continue;
    const entity = asString(rowObj.entity || rowObj.name || rowObj.entity_name || rowObj.brand);
    if (!entity) continue;
    const slug = asString(rowObj.slug || rowObj.entity_slug || rowObj.id);
    const genrankUrl = asString(rowObj.url || rowObj.genrank_url) || (slug ? `${GENRANK_KO_KR}/e/${encodeURIComponent(slug)}` : `${GENRANK_KO_KR}/c/products-baby-strollers`);

    const cells: Array<{ model: string; value: number }> = [];
    const byModel = rowObj.by_model || rowObj.models || rowObj.scores || rowObj.values;

    if (Array.isArray(byModel)) {
      byModel.forEach((cell, idx) => {
        if (typeof cell === 'number' && Number.isFinite(cell)) {
          const model = columnNames[idx] || `모델 ${idx + 1}`;
          cells.push({ model, value: cell });
        } else {
          const cObj = asObject(cell);
          if (!cObj) return;
          const model = asString(cObj.model || cObj.name || cObj.provider || columnNames[idx]);
          const val = asNumber(cObj.mention_rate ?? cObj.rate ?? cObj.share ?? cObj.score ?? cObj.count ?? cObj.value);
          if (model && val !== undefined) cells.push({ model, value: val });
        }
      });
    } else if (asObject(byModel)) {
      for (const [model, rawVal] of Object.entries(asObject(byModel)!)) {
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

    const unit: '%' | '회' = top.value <= 100 && sorted.some((c) => !Number.isInteger(c.value)) ? '%' : top.value <= 100 && root.metric !== 'count' ? '%' : '회';

    variances.push({
      entity,
      topModel: top.model,
      topValue: Math.round(top.value * 10) / 10,
      lowModel: low.model,
      lowValue: Math.round(low.value * 10) / 10,
      spread,
      unit,
      genrankUrl,
    });
  }

  return variances.sort((a, b) => b.spread - a.spread).slice(0, 4);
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
      if (!COMPACT_CLAIM_RE.test(sample.responseText)) continue;
      const spec = matchSpecInText(sample.responseText, officialSpecs);
      if (!spec) continue;
      const fit = evaluateFit(spec.dimensions, referenceCar, { clearanceCm: 3, uprightOnly: false });
      const best = fit.best;
      if (!best) continue;
      // Record real contradiction when opening fails or upright/best verdict fails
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
          excerpt: extractMatchingExcerpt(sample.responseText),
          aiModel: sample.model,
          slug: sample.slug,
          genrankUrl: sample.genrankUrl,
        });
      }
      if (contradictions.length >= 3) break;
    }
  }

  const modelVariance: GenRankModelVariance[] = [];
  for (const mp of matrixPayloads) {
    modelVariance.push(...extractModelVariance(mp));
  }
  modelVariance.sort((a, b) => b.spread - a.spread);

  return {
    sample_count: total,
    analyzed_week_start: analyzedWeekStart,
    keyword_match: keywordMatch,
    no_numeric_spec: noNumericSpec,
    contradictions,
    model_variance: modelVariance.slice(0, 4),
  };
}
