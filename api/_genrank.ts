export const GENRANK_BASE_URL = 'https://www.genrank.com/api/v2';
export const CACHE_HEADER = 'public, s-maxage=3600, stale-while-revalidate=86400';

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._~:%-]+$/;
const REQUEST_TIMEOUT_MS = 8500;

export interface ProxyRequest {
  method?: string;
  query: Record<string, string | string[] | undefined>;
}

export interface ProxyResponse {
  setHeader(name: string, value: string): unknown;
  status(code: number): { json(body: unknown): unknown };
}

export interface ProxyErrorPayload {
  ok: false;
  code:
    | 'missing_api_key'
    | 'invalid_param'
    | 'timeout'
    | 'rate_limited'
    | 'unauthorized'
    | 'not_found'
    | 'upstream_error'
    | 'method_not_allowed';
  message: string;
  hint: string;
  status: number;
}

export function getSingleQueryParam(
  query: Record<string, string | string[] | undefined>,
  name: string,
): string {
  const raw = query[name];
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim();
  return '';
}

export function validatePathSegment(value: string, maxLength = 120): boolean {
  if (!value || value.length > maxLength) return false;
  if (value.includes('..') || value.includes('/') || value.includes('\\')) return false;
  return SAFE_SEGMENT_RE.test(value);
}

export function clampLimit(raw: string, fallback = 50, max = 50): string {
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return String(fallback);
  return String(Math.min(parsed, max));
}

export function validateSlugsCsv(raw: string, maxItems = 50): string[] | null {
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.length === 0 || list.length > maxItems) return null;
  for (const slug of list) {
    if (!validatePathSegment(slug, 180)) return null;
  }
  return list;
}

function sendError(res: ProxyResponse, payload: ProxyErrorPayload): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(payload.status).json(payload);
}

export async function proxyGenRankRequest(
  req: ProxyRequest,
  res: ProxyResponse,
  upstreamPath: string,
  searchParams: Record<string, string>,
): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendError(res, {
      ok: false,
      code: 'method_not_allowed',
      status: 405,
      message: '허용되지 않은 요청 방식입니다.',
      hint: 'GET 요청만 지원합니다.',
    });
    return;
  }

  const apiKey = (process.env.GENRANK_API_KEY || '').trim();
  if (!apiKey) {
    sendError(res, {
      ok: false,
      code: 'missing_api_key',
      status: 503,
      message: '현재 실시간 순위 API가 연결되어 있지 않습니다.',
      hint: '잠시 후 다시 시도하거나, 아래 치수 직접 입력 판정기를 바로 사용할 수 있습니다.',
    });
    return;
  }

  const url = new URL(`${GENRANK_BASE_URL}${upstreamPath}`);
  url.searchParams.set('language', 'ko');
  for (const [k, v] of Object.entries(searchParams)) {
    if (v) url.searchParams.set(k, v);
  }

  // Enforce fixed host Allowlist to guarantee no accidental redirect/override
  if (url.origin !== 'https://www.genrank.com') {
    sendError(res, {
      ok: false,
      code: 'upstream_error',
      status: 502,
      message: '허용되지 않은 외부 API 주소입니다.',
      hint: 'GenRank API 경로 설정을 확인해 주세요.',
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstreamRes = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });

    if (!upstreamRes.ok) {
      if (upstreamRes.status === 401 || upstreamRes.status === 403) {
        sendError(res, {
          ok: false,
          code: 'unauthorized',
          status: upstreamRes.status,
          message: 'GenRank API 인증에 실패했습니다.',
          hint: '서버 환경 설정 및 한국어 v2 API 접근 권한을 확인해 주세요.',
        });
        return;
      }
      if (upstreamRes.status === 404) {
        sendError(res, {
          ok: false,
          code: 'not_found',
          status: 404,
          message: '요청한 카테고리 또는 브랜드 데이터를 찾을 수 없습니다.',
          hint: '다른 검색어나 카테고리 키로 다시 조회해 주세요.',
        });
        return;
      }
      if (upstreamRes.status === 429) {
        sendError(res, {
          ok: false,
          code: 'rate_limited',
          status: 429,
          message: 'GenRank API 호출 한도를 잠시 초과했습니다.',
          hint: '잠시 후 다시 시도해 주세요. 정상 응답은 서버에서 1시간 동안 캐시됩니다.',
        });
        return;
      }
      sendError(res, {
        ok: false,
        code: 'upstream_error',
        status: upstreamRes.status >= 500 ? 502 : upstreamRes.status,
        message: `GenRank 서버가 오류 응답(${upstreamRes.status})을 반환했습니다.`,
        hint: '일시적인 장애일 수 있습니다. 잠시 후 다시 시도해 주세요.',
      });
      return;
    }

    const contentType = upstreamRes.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      sendError(res, {
        ok: false,
        code: 'upstream_error',
        status: 502,
        message: 'GenRank 응답 형식이 예상과 다릅니다.',
        hint: 'API 엔드포인트 상태나 키 권한을 확인해 주세요.',
      });
      return;
    }

    const data: unknown = await upstreamRes.json();
    res.setHeader('Cache-Control', CACHE_HEADER);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).json({
      ok: true,
      source: 'GenRank.com',
      language: 'ko',
      fetched_at: new Date().toISOString(),
      data,
    });
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    if (isAbort) {
      sendError(res, {
        ok: false,
        code: 'timeout',
        status: 504,
        message: 'GenRank API 응답이 지연되고 있습니다.',
        hint: '네트워크 상태를 확인하고 잠시 후 다시 시도해 주세요.',
      });
      return;
    }
    sendError(res, {
      ok: false,
      code: 'upstream_error',
      status: 502,
      message: 'GenRank API에 연결하지 못했습니다.',
      hint: '잠시 후 다시 시도하거나, 아래 치수 직접 입력 판정기를 이용해 주세요.',
    });
  } finally {
    clearTimeout(timeout);
  }
}
