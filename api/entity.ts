import {
  getSingleQueryParam,
  proxyGenRankRequest,
  validatePathSegment,
  type ProxyRequest,
  type ProxyResponse,
} from './_genrank.ts';

export default async function handler(req: ProxyRequest, res: ProxyResponse): Promise<void> {
  const id = getSingleQueryParam(req.query, 'id');
  if (!validatePathSegment(id)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({
      ok: false,
      code: 'invalid_param',
      status: 400,
      message: '유효하지 않은 브랜드 ID입니다.',
      hint: '올바른 GenRank 브랜드 항목을 선택해 주세요.',
    });
    return;
  }

  await proxyGenRankRequest(req, res, `/entities/${encodeURIComponent(id)}`, {});
}
