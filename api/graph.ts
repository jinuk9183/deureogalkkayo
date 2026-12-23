import {
  clampLimit,
  getSingleQueryParam,
  proxyGenRankRequest,
  validatePathSegment,
  type ProxyRequest,
  type ProxyResponse,
} from './_genrank.ts';

function clampInt(raw: string, fallback: number, min: number, max: number): string {
  if (!raw) return String(fallback);
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < min) return String(fallback);
  return String(Math.min(parsed, max));
}

export default async function handler(req: ProxyRequest, res: ProxyResponse): Promise<void> {
  const key = getSingleQueryParam(req.query, 'key');
  if (!validatePathSegment(key)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({
      ok: false,
      code: 'invalid_param',
      status: 400,
      message: '유효하지 않은 카테고리 키입니다.',
      hint: '올바른 GenRank 카테고리 키를 선택해 주세요.',
    });
    return;
  }

  const nodes = clampLimit(getSingleQueryParam(req.query, 'nodes'), 50, 50);
  const minAnswers = clampInt(getSingleQueryParam(req.query, 'min_answers'), 2, 1, 10);
  const domains = clampInt(getSingleQueryParam(req.query, 'domains'), 10, 1, 20);

  await proxyGenRankRequest(req, res, `/categories/${encodeURIComponent(key)}/graph`, {
    nodes,
    min_answers: minAnswers,
    domains,
  });
}
