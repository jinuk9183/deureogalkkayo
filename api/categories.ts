import {
  getSingleQueryParam,
  proxyGenRankRequest,
  type ProxyRequest,
  type ProxyResponse,
} from './_genrank.ts';

export default async function handler(req: ProxyRequest, res: ProxyResponse): Promise<void> {
  const q = getSingleQueryParam(req.query, 'q').slice(0, 100);
  await proxyGenRankRequest(req, res, '/categories', q ? { q } : {});
}
