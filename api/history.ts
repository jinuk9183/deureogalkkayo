import {
  clampLimit,
  getSingleQueryParam,
  proxyGenRankRequest,
  validatePathSegment,
  type ProxyRequest,
  type ProxyResponse,
} from './_genrank.ts';

function clampWeeks(raw: string): string {
  if (!raw) return '12';
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return '12';
  return String(Math.min(parsed, 52));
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

  const weeks = clampWeeks(getSingleQueryParam(req.query, 'weeks'));
  const top = clampLimit(getSingleQueryParam(req.query, 'top'), 50, 50);

  await proxyGenRankRequest(req, res, `/categories/${encodeURIComponent(key)}/history`, {
    weeks,
    top,
  });
}
