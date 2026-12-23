import {
  proxyGenRankRequest,
  type ProxyRequest,
  type ProxyResponse,
} from './_genrank.ts';

export default async function handler(req: ProxyRequest, res: ProxyResponse): Promise<void> {
  await proxyGenRankRequest(req, res, '/runs', {});
}
