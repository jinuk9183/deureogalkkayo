/**
 * SSG 프리렌더 스크립트 (vite build 이후 tsx로 실행)
 * 1) dist/index.html 에 실제 서비스 소개·22개 차종·38개 품목·대표 5개 차종 통과율·기내 반입 검증·교체 예시·GenRank 원문 사실을 HTML로 주입
 * 2) dist/car/{id}/index.html (22개) 및 dist/item/{id}/index.html (38개) 정적 SEO 페이지 생성
 * 3) dist/sitemap.xml 및 public/sitemap.xml (총 61개 URL) 생성
 */
import fs from 'node:fs';
import path from 'node:path';
import { describeFitResult, evaluateFit, formatCm, formatDims3D } from '../src/lib/fitEngine.ts';
import {
  computeCabinBaggageChecks,
  computeCarPassRates,
  computeFeaturedSwapExample,
  getGenRankCategoryUrl,
  getNextMeasurementSundayKst,
} from '../src/lib/realFindings.ts';
import { resolveCategoryV2Insights } from '../src/lib/genrankInsightsV2.ts';

const SITE_URL = 'https://deureogalkkayo.vercel.app';
const OG_IMAGE = `${SITE_URL}/og-image.png`;
const GENRANK_URL = 'https://www.genrank.com/ko-kr';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const templatePath = path.join(distDir, 'index.html');

const cars = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/cars.json'), 'utf8'));
const specs = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/official-specs.json'), 'utf8'));
const snapshot = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/genrank-snapshot.json'), 'utf8'));

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function verdictKo(verdict) {
  if (verdict === 'ok') return '여유';
  if (verdict === 'tight') return '빠듯함';
  if (verdict === 'no') return '불가';
  return '치수 미등록';
}

function replaceMetaTag(html, pattern, replacement) {
  if (pattern.test(html)) {
    return html.replace(pattern, replacement);
  }
  return html.replace('</head>', `  ${replacement}\n  </head>`);
}

function injectPage(template, { title, description, canonicalPath, bodyHtml, jsonLd }) {
  const canonical = `${SITE_URL}${canonicalPath}`;
  let out = template;
  out = replaceMetaTag(out, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  out = replaceMetaTag(
    out,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(description)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:image" content="${escapeHtml(OG_IMAGE)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:image" content="${escapeHtml(OG_IMAGE)}" />`,
  );
  out = replaceMetaTag(
    out,
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
  );
  out = out.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
  return out;
}

const template = fs.readFileSync(templatePath, 'utf8');
const avante = cars.find((c) => c.id === 'avante-cn7') || cars[0];
const nextSchedule = getNextMeasurementSundayKst();
const weekText = snapshot.week_start
  ? `측정 주 ${snapshot.week_start} · 다음 측정 주 ${nextSchedule.dateStr} (D-${nextSchedule.daysLeft}) · 출처: GenRank.com`
  : `측정 주 확인 대기 · 다음 측정 주 ${nextSchedule.dateStr} (D-${nextSchedule.daysLeft}) · 출처: GenRank.com`;

const passRates = computeCarPassRates(cars, specs, 3);
const cabinSummary = computeCabinBaggageChecks(specs);
const swapExample = computeFeaturedSwapExample(cars, specs, 'avante-cn7', 'stroller-dragonfly', 'stroller-butterfly2', 3);

// 1) Home page prerendered HTML
const avanteRowsHtml = specs
  .map((spec) => {
    const fit = evaluateFit(spec.dimensions, avante, { clearanceCm: 3, uprightOnly: spec.defaultUprightOnly });
    const margin = fit.best ? formatCm(fit.best.minMargin, true) : '-';
    const catUrl = getGenRankCategoryUrl(spec.categoryKey || 'products-baby-strollers');
    return `<tr><td><a href="/item/${escapeHtml(spec.id)}">${escapeHtml(spec.brand)} ${escapeHtml(spec.modelName)}</a></td><td>${escapeHtml(formatDims3D(spec.dimensions))}</td><td>${escapeHtml(verdictKo(fit.verdict))}</td><td><span style="white-space:nowrap">${escapeHtml(margin)}</span></td><td><a href="${escapeHtml(catUrl)}">GenRank</a></td></tr>`;
  })
  .join('');

const passRateRowsHtml = passRates
  .map(
    (row) =>
      `<tr><td><a href="/car/${escapeHtml(row.carId)}">${escapeHtml(row.carName)}</a> (${escapeHtml(row.group)})</td>` +
      `<td>${escapeHtml(row.passed)}/${escapeHtml(row.total)} (${escapeHtml(row.passPct.toFixed(1))}%)</td>` +
      `<td>여유 ${escapeHtml(row.okCount)} · 빠듯함 ${escapeHtml(row.tightCount)} · 불가 ${escapeHtml(row.failCount)}</td>` +
      `<td><a href="${escapeHtml(row.genrankUrl)}">GenRank 순위</a></td></tr>`,
  )
  .join('');

const cabinRowsHtml = cabinSummary.items
  .filter((item) => item.isPortableOrCompact || item.exceeds)
  .map(
    (item) =>
      `<tr><td><a href="/item/${escapeHtml(item.specId)}">${escapeHtml(item.brand)} ${escapeHtml(item.modelName)}</a></td>` +
      `<td>${escapeHtml(item.sortedDims.join('×'))} cm</td>` +
      `<td>${item.exceeds ? escapeHtml(item.overLabels.join(', ')) : '기준 충족'}</td>` +
      `<td>${item.sourceUrl ? `<a href="${escapeHtml(item.sourceUrl)}">공식 출처</a>` : escapeHtml(item.source)} · <a href="${escapeHtml(item.genrankUrl)}">GenRank</a></td></tr>`,
  )
  .join('');

const swapExampleHtml = swapExample
  ? `<p><strong>대체 모델 교체 예시 (${escapeHtml(swapExample.carName)}):</strong> ` +
    `<a href="/item/${escapeHtml(swapExample.fromId)}">${escapeHtml(swapExample.fromLabel)}</a> ` +
    `${escapeHtml(verdictKo(swapExample.fromVerdict))} <span style="white-space:nowrap">${escapeHtml(swapExample.fromMarginCm !== null ? formatCm(swapExample.fromMarginCm, true) : '-')}</span> → ` +
    `<a href="/item/${escapeHtml(swapExample.toId)}">${escapeHtml(swapExample.toLabel)}</a> ` +
    `${escapeHtml(verdictKo(swapExample.toVerdict))} <span style="white-space:nowrap">${escapeHtml(swapExample.toMarginCm !== null ? formatCm(swapExample.toMarginCm, true) : '-')}</span></p>`
  : '';

function buildInsightsHtml(insights, categories, fallbackWeekStart) {
  const parts = [];
  const resolved = resolveCategoryV2Insights(
    insights,
    categories,
    'products-baby-strollers',
    fallbackWeekStart,
  );
  const { citations, history, graph } = resolved;

  // (A) /citations
  if (citations && (citations.totalCitations > 0 || citations.domains?.length > 0)) {
    const typeText = Array.isArray(citations.types) && citations.types.length > 0
      ? citations.types.slice(0, 6).map((t) => `${escapeHtml(t.label)} ${escapeHtml(t.pct)}%`).join(' · ')
      : '';
    const domainItems = Array.isArray(citations.domains) && citations.domains.length > 0
      ? `<ul>${citations.domains.slice(0, 5).map((d) => {
          const url = d.urls?.[0]?.url;
          const label = url
            ? `<a href="${escapeHtml(url)}">${escapeHtml(d.domain)}</a>`
            : escapeHtml(d.domain);
          return `<li>${label} (${escapeHtml(d.count)}회${d.pct !== undefined ? ` · ${escapeHtml(d.pct)}%` : ''})</li>`;
        }).join('')}</ul>`
      : '';
    parts.push(
      `<article><h3>A · 출처 인용 해부 (/citations)</h3>` +
        `<p>포털·블로그·커뮤니티 ${escapeHtml(citations.blogCommunityPct)}% vs 공식·레퍼런스 ${escapeHtml(citations.officialRefPct)}%` +
        (citations.totalCitations > 0 ? ` · 집계 응답 ${escapeHtml(citations.totalCitations)}건` : '') +
        (typeText ? ` (${typeText})` : '') + `</p>` +
        domainItems +
        `<p><a href="${escapeHtml(citations.genrankUrl || `${GENRANK_URL}/sources`)}">genrank.com/ko-kr/sources</a></p>` +
        `</article>`,
    );
  }

  // (B) /history
  if (history && Array.isArray(history.entities) && history.entities.length > 0) {
    const fmtDelta = (e, positive) => {
      if (typeof e.weeklyDelta === 'number' && e.weeklyDelta !== 0) {
        return positive ? `▲${escapeHtml(e.weeklyDelta)}` : `▼${escapeHtml(Math.abs(e.weeklyDelta))}`;
      }
      if (typeof e.scoreDelta === 'number' && e.scoreDelta !== 0) {
        return positive ? `▲+${escapeHtml(e.scoreDelta)}` : `▼${escapeHtml(e.scoreDelta)}`;
      }
      return '-';
    };
    const risersText = Array.isArray(history.risers) && history.risers.length > 0
      ? history.risers.slice(0, 3).map((e) => `${escapeHtml(e.name)} ${fmtDelta(e, true)}`).join(' · ')
      : '변동 없음';
    const fallersText = Array.isArray(history.fallers) && history.fallers.length > 0
      ? history.fallers.slice(0, 3).map((e) => `${escapeHtml(e.name)} ${fmtDelta(e, false)}`).join(' · ')
      : '변동 없음';
    parts.push(
      `<article><h3>B · 주간 순위 변동 (/history)</h3>` +
        `<p>최근 ${escapeHtml(history.weeks?.length || 0)}주 기준 — 지난주 급상승: ${risersText} / 급락: ${fallersText}</p>` +
        `<p><a href="${escapeHtml(history.genrankUrl || `${GENRANK_URL}/c/products-baby-strollers`)}">순위 추이 출처 (GenRank.com)</a></p>` +
        `</article>`,
    );
  }

  // (C) /graph
  if (graph && Array.isArray(graph.edges) && graph.edges.length > 0) {
    const edgeList = graph.edges.slice(0, 4).map((e) => `<li>${escapeHtml(e.sourceName)} ↔ ${escapeHtml(e.targetName)} (${escapeHtml(e.answers)}건)</li>`).join('');
    parts.push(
      `<article><h3>C · AI 동반 추천 통과 대안 (/graph)</h3><ul>${edgeList}</ul>` +
        `<p><a href="${escapeHtml(graph.genrankUrl || `${GENRANK_URL}/c/products-baby-strollers`)}">연관 그래프 출처 (GenRank.com)</a></p>` +
        `</article>`,
    );
  }

  if (insights?.sample_count > 0 && insights.keyword_match) {
    const noSpecPct = insights.no_numeric_spec?.pct ?? 0;
    const noSpecCount = insights.no_numeric_spec?.count ?? 0;
    const kwUrl = insights.keyword_match.sample_url;
    parts.push(
      `<article><h3>01 · 키워드 및 수치 누락</h3>` +
        `<p>분석 원문 ${escapeHtml(insights.sample_count)}건 중 트렁크·접이·컴팩트 키워드 포함 ${escapeHtml(insights.keyword_match.pct)}% (${escapeHtml(insights.keyword_match.count)}/${escapeHtml(insights.keyword_match.total)}건), ` +
        `실제 cm·mm·kg 수치 없이 추천 ${escapeHtml(noSpecPct)}% (${escapeHtml(noSpecCount)}/${escapeHtml(insights.keyword_match.total)}건).</p>` +
        (kwUrl ? `<p><a href="${escapeHtml(kwUrl)}">질문 원문 보기 (GenRank.com)</a></p>` : '') +
        `</article>`,
    );
  }

  if (Array.isArray(insights?.contradictions) && insights.contradictions.length > 0) {
    const c = insights.contradictions[0];
    parts.push(
      `<article><h3>02 · 공식 치수 대조 사례</h3>` +
        `<p><strong>${escapeHtml(c.brand)} ${escapeHtml(c.modelName)}</strong> — ${escapeHtml(c.carName)} 기준 ${escapeHtml(c.limitingFactor)} <span style="white-space:nowrap">${escapeHtml(formatCm(c.openingMarginCm, true))}</span> (공식: ${escapeHtml(formatDims3D(c.specDims))})</p>` +
        `<blockquote>"${escapeHtml(c.excerpt)}" — ${escapeHtml(c.aiModel)}</blockquote>` +
        (c.genrankUrl ? `<p><a href="${escapeHtml(c.genrankUrl)}">응답 원문 보기 (GenRank.com)</a></p>` : '') +
        `</article>`,
    );
  }

  if (Array.isArray(insights?.model_variance) && insights.model_variance.length > 0) {
    const rows = insights.model_variance.slice(0, 2).map((mv) => {
      const detail = Array.isArray(mv.models) && mv.models.length > 0
        ? mv.models.slice(0, 4).map((m) => `${escapeHtml(m.name)} ${escapeHtml(m.mentions)}/${escapeHtml(m.trials)}`).join(' · ')
        : `최다 ${escapeHtml(mv.topModel)} ${escapeHtml(mv.topValue)}${escapeHtml(mv.unit)} · 최소 ${escapeHtml(mv.lowModel)} ${escapeHtml(mv.lowValue)}${escapeHtml(mv.unit)}`;
      return `<li><strong>${mv.rank ? `#${escapeHtml(mv.rank)} ` : ''}${escapeHtml(mv.entity)}</strong> (격차 ${escapeHtml(mv.spread)}${escapeHtml(mv.unit)}): ${detail}</li>`;
    }).join('');
    const mvUrl = insights.model_variance[0]?.genrankUrl;
    parts.push(
      `<article><h3>03 · AI 모델별 언급 편차</h3><ul>${rows}</ul>` +
        (mvUrl ? `<p><a href="${escapeHtml(mvUrl)}">순위 매트릭스 출처 (GenRank.com)</a></p>` : '') +
        `</article>`,
    );
  }

  if (parts.length === 0) {
    return `<p>일요일 자동 갱신 대기 · GitHub Actions 수동 실행 시 5개 API 실데이터 표시</p>`;
  }
  return parts.join('\n');
}

const insightSummaryHtml = buildInsightsHtml(
  snapshot.insights,
  snapshot.categories,
  snapshot.week_start,
);

const homeBody = `
<main style="max-width:960px;margin:0 auto;padding:24px;font-family:sans-serif;color:#1A1A18;background:#F4F2EC;">
  <header><h1>들어갈까요? — 내 차 트렁크 유모차·카시트·캠핑용품 실측 판정</h1>
  <p>유모차·카시트·캠핑용품 결제 전날 밤, 내 차 트렁크에 실제로 들어가는지 확인하세요. ${escapeHtml(weekText)}</p></header>
  <section><h2>실측 데이터 발견 — 공식 제원 ${specs.filter((s) => s.status === 'official').length}종 교차 검증</h2>
  ${swapExampleHtml}
  <h3>대표 5개 차종 공식 제원 통과율 비교</h3>
  <table><thead><tr><th>차종</th><th>통과율</th><th>세부 판정</th><th>출처</th></tr></thead><tbody>${passRateRowsHtml}</tbody></table>
  <h3>기내 반입 기준(55×40×20 cm) 초과 검증 — 공식 유모차 ${cabinSummary.totalStrollers}종 중 ${cabinSummary.exceedStrollers}종 초과 (휴대·절충형 ${cabinSummary.portableExceedCount}/${cabinSummary.portableCount}종)</h3>
  <table><thead><tr><th>모델</th><th>정렬 치수(긴 변→짧은 변)</th><th>기준 초과분</th><th>출처</th></tr></thead><tbody>${cabinRowsHtml}</tbody></table>
  </section>
  <section><h2>GenRank 원문에서 찾은 사실</h2>${insightSummaryHtml}
  <p><a href="${GENRANK_URL}/c/products-baby-strollers">GenRank 유모차 순위</a> · <a href="${GENRANK_URL}/c/products-sports-camping">GenRank 캠핑용품 순위</a></p></section>
  <section><h2>아반떼 CN7 기준 주요 품목 적재 판정표 (참고치)</h2>
  <table><thead><tr><th>제품</th><th>치수</th><th>판정</th><th>최소 여유</th><th>순위 출처</th></tr></thead><tbody>${avanteRowsHtml}</tbody></table></section>
  <section><h2>지원 차종 22종</h2><ul>${cars.map((c) => `<li><a href="/car/${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.group)}) — 내부 ${escapeHtml(c.interior.width)}×${escapeHtml(c.interior.depth)}×${escapeHtml(c.interior.height)} cm</a></li>`).join('')}</ul></section>
  <section><h2>공식·참고 제원 ${specs.length}종 (공식 ${specs.filter((s) => s.status === 'official').length} · 참고 ${specs.filter((s) => s.status !== 'official').length})</h2><ul>${specs.map((s) => `<li><a href="/item/${escapeHtml(s.id)}">${escapeHtml(s.brand)} ${escapeHtml(s.modelName)} — ${escapeHtml(formatDims3D(s.dimensions))}</a></li>`).join('')}</ul></section>
  <footer><p><a href="/car/avante-cn7">아반떼 CN7</a> · <a href="/car/tesla-modely">테슬라 모델 Y</a> · <a href="/car/kia-ray">기아 레이</a> · <a href="/item/stroller-yoyo3">스토케 요요3</a> · <a href="/item/stroller-dragonfly">부가부 드래곤플라이</a> · <a href="/sitemap.xml">sitemap.xml</a></p></footer>
</main>`;

fs.writeFileSync(
  templatePath,
  injectPage(template, {
    title: '들어갈까요? — 내 차 트렁크 유모차·카시트·캠핑용품 실측 판정',
    description: '유모차·카시트·캠핑용품 결제 전날 밤, 아반떼 CN7 등 22개 차종 트렁크에 실제로 들어가는지 GenRank 순위와 제조사 공식 치수로 확인하세요.',
    canonicalPath: '/',
    bodyHtml: homeBody,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: '들어갈까요?',
      url: `${SITE_URL}/`,
      applicationCategory: 'UtilitiesApplication',
      inLanguage: 'ko',
      description: '유모차·카시트·캠핑용품·골프백의 차량 트렁크 적재 가능 여부를 6방향 회전으로 판정하는 웹 서비스.',
    },
  }),
  'utf8',
);

const sitemapUrls = [`${SITE_URL}/`];

// 2) Car pages: /car/{id}/index.html
for (const car of cars) {
  const relPath = `/car/${car.id}`;
  sitemapUrls.push(`${SITE_URL}${relPath}`);
  const outDir = path.join(distDir, 'car', car.id);
  fs.mkdirSync(outDir, { recursive: true });

  const rowsHtml = specs
    .map((spec) => {
      const fit = evaluateFit(spec.dimensions, car, { clearanceCm: 3, uprightOnly: spec.defaultUprightOnly });
      return `<tr><td><a href="/item/${escapeHtml(spec.id)}">${escapeHtml(spec.brand)} ${escapeHtml(spec.modelName)}</a></td><td>${escapeHtml(formatDims3D(spec.dimensions))}</td><td>${escapeHtml(verdictKo(fit.verdict))}</td><td>${escapeHtml(describeFitResult(fit))}</td></tr>`;
    })
    .join('');

  const bodyHtml = `
<main style="max-width:960px;margin:0 auto;padding:24px;font-family:sans-serif;color:#1A1A18;background:#F4F2EC;">
  <p><a href="/">← 들어갈까요? 전체 보기</a></p>
  <h1>${escapeHtml(car.name)} 트렁크 유모차·캠핑용품 적재 판정</h1>
  <p>${escapeHtml(car.group)} · 내부 참고치 ${escapeHtml(car.interior.width)}×${escapeHtml(car.interior.depth)}×${escapeHtml(car.interior.height)} cm / 입구 ${escapeHtml(car.opening.width)}×${escapeHtml(car.opening.height)} cm</p>
  <p>${escapeHtml(weekText)} · 출처: ${escapeHtml(car.source)}</p>
  <table><thead><tr><th>제품</th><th>치수</th><th>판정</th><th>요약</th></tr></thead><tbody>${rowsHtml}</tbody></table>
  <p><a href="${GENRANK_URL}/c/products-baby-strollers">GenRank 유모차 순위 보기</a> · <a href="${GENRANK_URL}/c/products-sports-camping">GenRank 캠핑용품 순위 보기</a></p>
</main>`;

  fs.writeFileSync(
    path.join(outDir, 'index.html'),
    injectPage(template, {
      title: `${car.name} 트렁크 유모차·캠핑용품 들어갈까요? | 들어갈까요?`,
      description: `${car.name}(내부 ${car.interior.width}×${car.interior.depth}×${car.interior.height}cm, 입구 ${car.opening.width}×${car.opening.height}cm) 트렁크에 유모차·카시트·캠핑용품·캐리어 ${specs.length}종이 들어가는지 판정한 결과입니다.`,
      canonicalPath: relPath,
      bodyHtml,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: `${car.name} 트렁크 적재 판정`,
        url: `${SITE_URL}${relPath}`,
        inLanguage: 'ko',
        description: `${car.name} 트렁크 기준 유모차·카시트·캠핑용품·캐리어 ${specs.length}종 실측·참고 판정표`,
      },
    }),
    'utf8',
  );
}

// 3) Item pages: /item/{id}/index.html
for (const spec of specs) {
  const relPath = `/item/${spec.id}`;
  sitemapUrls.push(`${SITE_URL}${relPath}`);
  const outDir = path.join(distDir, 'item', spec.id);
  fs.mkdirSync(outDir, { recursive: true });

  const carRowsHtml = cars
    .map((car) => {
      const fit = evaluateFit(spec.dimensions, car, { clearanceCm: 3, uprightOnly: spec.defaultUprightOnly });
      return `<tr><td><a href="/car/${escapeHtml(car.id)}">${escapeHtml(car.name)}</a></td><td>${escapeHtml(car.group)}</td><td>${escapeHtml(verdictKo(fit.verdict))}</td><td>${escapeHtml(describeFitResult(fit))}</td></tr>`;
    })
    .join('');

  const itemTitle = `${spec.brand} ${spec.modelName}`;
  const catUrl = spec.categoryKey
    ? `${GENRANK_URL}/c/${encodeURIComponent(spec.categoryKey)}`
    : `${GENRANK_URL}/c/products-baby-strollers`;

  const bodyHtml = `
<main style="max-width:960px;margin:0 auto;padding:24px;font-family:sans-serif;color:#1A1A18;background:#F4F2EC;">
  <p><a href="/">← 들어갈까요? 전체 보기</a></p>
  <h1>${escapeHtml(itemTitle)} — 22개 차종 트렁크 적재 판정</h1>
  <p>제원: ${escapeHtml(formatDims3D(spec.dimensions))} · ${escapeHtml(spec.measureNote)} · 출처: ${escapeHtml(spec.source)}</p>
  <p>${escapeHtml(weekText)} · <a href="${escapeHtml(catUrl)}">GenRank 관련 카테고리 보기</a></p>
  <table><thead><tr><th>차종</th><th>차급</th><th>판정</th><th>요약</th></tr></thead><tbody>${carRowsHtml}</tbody></table>
</main>`;

  fs.writeFileSync(
    path.join(outDir, 'index.html'),
    injectPage(template, {
      title: `${itemTitle} 트렁크 들어갈까요? (22개 차종 비교) | 들어갈까요?`,
      description: `${itemTitle}(${formatDims3D(spec.dimensions)})이 아반떼 CN7, 쏘렌토, 카니발 등 22개 차종 트렁크에 들어가는지 6방향 회전으로 판정했습니다.`,
      canonicalPath: relPath,
      bodyHtml,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: `${itemTitle} 트렁크 적재 판정`,
        url: `${SITE_URL}${relPath}`,
        inLanguage: 'ko',
        description: `${itemTitle} 22개 차종 트렁크 호환성 비교표`,
      },
    }),
    'utf8',
  );
}

// 4) Sitemap XML (dist + public)
const today = new Date().toISOString().slice(0, 10);
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map((u) => `  <url><loc>${escapeHtml(u)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
fs.writeFileSync(path.join(rootDir, 'public/sitemap.xml'), sitemapXml, 'utf8');

// Verify every sitemap route exists as a prerendered static HTML file
for (const fullUrl of sitemapUrls) {
  const rel = fullUrl.replace(SITE_URL, '').replace(/^\/+|\/+$/g, '');
  const expectedFile = rel
    ? path.join(distDir, rel, 'index.html')
    : path.join(distDir, 'index.html');
  if (!fs.existsSync(expectedFile)) {
    throw new Error(`Prerender verification failed: missing ${expectedFile}`);
  }
}

console.log(`Prerender complete: 1 home + ${cars.length} car pages + ${specs.length} item pages = ${sitemapUrls.length} verified sitemap URLs.`);
