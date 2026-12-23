import {
  getSingleQueryParam,
  proxyGenRankRequest,
  validateSlugsCsv,
  type ProxyRequest,
  type ProxyResponse,
} from './_genrank.ts';

export default async function handler(req: ProxyRequest, res: ProxyResponse): Promise<void> {
  const rawSlugs = getSingleQueryParam(req.query, 'slugs');
  const slugs = validateSlugsCsv(rawSlugs, 50);
  if (!slugs) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({
      ok: false,
      code: 'invalid_param',
      status: 400,
      message: '유효하지 않은 질문 slug 목록입니다.',
      hint: '쉼표로 구분된 최대 50개의 유효한 slug를 전달해 주세요.',
    });
    return;
  }

  await proxyGenRankRequest(req, res, '/questions/results', {
    slugs: slugs.join(','),
  });
}
