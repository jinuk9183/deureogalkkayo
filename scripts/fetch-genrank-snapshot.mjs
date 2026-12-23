import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeGenRankResponses, extractResponseSamples } from '../src/lib/genrankAnalyzer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const GENRANK_BASE = 'https://www.genrank.com/api/v2';
const SNAPSHOT_PATH = path.join(ROOT, 'data', 'genrank-snapshot.json');
const CARS_PATH = path.join(ROOT, 'data', 'cars.json');
const SPECS_PATH = path.join(ROOT, 'data', 'official-specs.json');

const TARGET_CATEGORIES = [
  { key: 'products-baby-strollers', name: '유모차' },
  { key: 'products-sports-camping', name: '캠핑용품' },
];

async function fetchJson(endpoint, apiKey) {
  const url = new URL(`${GENRANK_BASE}${endpoint}`);
  url.searchParams.set('language', 'ko');
  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (!res.ok) {
    throw new Error(`GenRank ${endpoint} failed with HTTP ${res.status}`);
  }
  return res.json();
}

function getLatestWeekStart(runsPayload) {
  const list = Array.isArray(runsPayload)
    ? runsPayload
    : Array.isArray(runsPayload?.runs)
      ? runsPayload.runs
      : Array.isArray(runsPayload?.items)
        ? runsPayload.items
        : [];
  let latest = runsPayload?.latest_week_start || runsPayload?.week_start || null;
  for (const r of list) {
    const status = String(r?.status || '').toLowerCase();
    if (status && status !== 'completed' && status !== 'done' && status !== 'succeeded') continue;
    const wk = r?.week_start || r?.weekStart;
    if (wk && (!latest || String(wk) > String(latest))) latest = String(wk);
  }
  return latest;
}

function extractSlugs(questionsPayload) {
  const list = Array.isArray(questionsPayload)
    ? questionsPayload
    : Array.isArray(questionsPayload?.questions)
      ? questionsPayload.questions
      : Array.isArray(questionsPayload?.items)
        ? questionsPayload.items
        : [];
  return list
    .map((q) => (typeof q?.slug === 'string' ? q.slug.trim() : ''))
    .filter(Boolean);
}

async function main() {
  const force = process.argv.includes('--force');
  const ifKeyMode = process.argv.includes('--if-key');
  const apiKey = (process.env.GENRANK_API_KEY || '').trim();

  if (!apiKey) {
    console.log('[fetch-genrank-snapshot] API 키가 설정되어 있지 않아 기존 스냅샷을 유지합니다.');
    return;
  }

  try {
    const existing = fs.existsSync(SNAPSHOT_PATH)
      ? JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'))
      : null;

    const runsPayload = await fetchJson('/runs', apiKey);
    const latestWeek = getLatestWeekStart(runsPayload);
    const hasMatrixInsights =
      Array.isArray(existing?.insights?.model_variance) &&
      existing.insights.model_variance.length > 0;

    if (
      !force &&
      existing?.status === 'live' &&
      existing?.week_start &&
      latestWeek &&
      existing.week_start === latestWeek &&
      hasMatrixInsights
    ) {
      console.log(`[fetch-genrank-snapshot] 이미 최신 측정 주(${latestWeek}) 스냅샷입니다.`);
      return;
    }

    const cars = JSON.parse(fs.readFileSync(CARS_PATH, 'utf8'));
    const specs = JSON.parse(fs.readFileSync(SPECS_PATH, 'utf8'));
    const avante = cars.find((c) => c.id === 'avante-cn7') || cars[0];

    const categoriesOut = {};
    const allSamples = [];
    const matrixPayloads = [];

    for (const cat of TARGET_CATEGORIES) {
      const [rankingsRes, questionsRes, matrixRes] = await Promise.all([
        fetchJson(`/categories/${encodeURIComponent(cat.key)}/rankings?limit=50`, apiKey),
        fetchJson(`/categories/${encodeURIComponent(cat.key)}/questions?limit=50`, apiKey),
        fetchJson(`/categories/${encodeURIComponent(cat.key)}/matrix?limit=50`, apiKey).catch(() => null),
      ]);

      const slugs = extractSlugs(questionsRes);
      const catSamples = [];
      for (let i = 0; i < slugs.length; i += 50) {
        const batch = slugs.slice(i, i + 50);
        const qRes = await fetchJson(`/questions/results?slugs=${encodeURIComponent(batch.join(','))}`, apiKey).catch(() => null);
        if (qRes) {
          catSamples.push(...extractResponseSamples(qRes, cat.key));
        }
      }

      allSamples.push(...catSamples);
      if (matrixRes) matrixPayloads.push(matrixRes);

      const rankingItems = Array.isArray(rankingsRes)
        ? rankingsRes
        : Array.isArray(rankingsRes?.rankings)
          ? rankingsRes.rankings
          : Array.isArray(rankingsRes?.items)
            ? rankingsRes.items
            : [];
      const questionItems = Array.isArray(questionsRes)
        ? questionsRes
        : Array.isArray(questionsRes?.questions)
          ? questionsRes.questions
          : Array.isArray(questionsRes?.items)
            ? questionsRes.items
            : [];

      categoriesOut[cat.key] = {
        key: cat.key,
        name: cat.name,
        week_start: rankingsRes?.week_start || latestWeek || null,
        category_url: `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cat.key)}`,
        rankings: rankingItems.map((obj, idx) => ({
          id: String(obj.entity_id || obj.id || obj.slug || `row-${idx + 1}`),
          slug: obj.slug || undefined,
          rank: Number(obj.rank || obj.position || idx + 1),
          name: String(obj.name || obj.entity_name || obj.brand || ''),
          score: typeof obj.score === 'number' ? obj.score : undefined,
          mentionShare: typeof obj.mention_rate === 'number' ? obj.mention_rate : undefined,
          weekStart: obj.week_start || rankingsRes?.week_start || latestWeek || undefined,
          genrankUrl: obj.url || (obj.slug ? `https://www.genrank.com/ko-kr/e/${encodeURIComponent(obj.slug)}` : `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cat.key)}`),
        })),
        questions: questionItems.map((obj, idx) => ({
          id: String(obj.id || obj.slug || `q-${idx + 1}`),
          slug: obj.slug || undefined,
          text: String(obj.text || obj.question || obj.prompt || ''),
          topic: obj.topic || undefined,
          genrankUrl: obj.url || (obj.slug ? `https://www.genrank.com/ko-kr/q/${encodeURIComponent(obj.slug)}` : `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cat.key)}`),
        })),
        matrix: matrixRes || null,
      };
    }

    const insights = analyzeGenRankResponses(allSamples, matrixPayloads, specs, avante, latestWeek);

    const snapshot = {
      schema_version: 2,
      source: 'GenRank.com',
      language: 'ko',
      status: 'live',
      week_start: latestWeek || new Date().toISOString().slice(0, 10),
      fetched_at: new Date().toISOString(),
      categories: categoriesOut,
      insights,
    };

    fs.writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
    console.log(
      `[fetch-genrank-snapshot] 스냅샷 갱신 완료 (week_start=${snapshot.week_start}, 표본=${insights.sample_count}건, 대조=${insights.contradictions.length}건, 편차=${insights.model_variance.length}건)`,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (ifKeyMode) {
      console.warn(`[fetch-genrank-snapshot] 빌드 중 갱신 실패(기존 스냅샷 유지): ${message}`);
      return;
    }
    throw err;
  }
}

main().catch((err) => {
  console.error('[fetch-genrank-snapshot] 실패:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
