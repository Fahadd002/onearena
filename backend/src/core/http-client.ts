import { URLSearchParams } from 'node:url';

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

type HttpMethod = 'GET' | 'POST';

interface HttpCallOptions {
  url: string;
  method?: HttpMethod;
  params?: Record<string, unknown>;
  timeoutMs?: number;
}

const FILTER_UNDEFINED = (entries: [string, unknown][]) =>
  entries.filter(([, v]) => v !== undefined && v !== null && v !== '');

export async function httpCall<T>({
  url,
  method = 'POST',
  params = {},
  timeoutMs = 30_000,
}: HttpCallOptions): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let finalUrl = url;
  const init: RequestInit = {
    method,
    signal: controller.signal,
    headers: { Accept: 'application/json' },
  };

  if (method === 'GET') {
    const qs = new URLSearchParams(
      FILTER_UNDEFINED(Object.entries(params)).map(([k, v]) => [k, String(v)]),
    );
    finalUrl = `${url}${url.includes('?') ? '&' : '?'}${qs.toString()}`;
  } else {
    const body = new URLSearchParams();
    for (const [k, v] of FILTER_UNDEFINED(Object.entries(params))) {
      body.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    init.body = body;
    init.headers = {
      ...init.headers,
      'Content-Type': 'application/x-www-form-urlencoded',
    };
  }

  try {
    const res = await fetch(finalUrl, init);
    const text = await res.text();

    if (!res.ok) {
      throw new HttpError(`SSLCommerz HTTP ${res.status}`, res.status, text);
    }

    try {
      return JSON.parse(text) as T;
    } catch {
      throw new HttpError('SSLCommerz returned non-JSON response', res.status, text);
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if ((err as Error).name === 'AbortError') {
      throw new HttpError(`SSLCommerz request timed out after ${timeoutMs}ms. Check your network connection to SSLCommerz endpoint: ${url}`);
    }
    
    const errorMsg = (err as Error).message;
    console.error(`[SSLCommerz Network Diagnostic] Error calling ${url}:`, {
      error: errorMsg,
      url,
      timeout: timeoutMs,
      nodeVersion: process.version,
    });
    
    throw new HttpError(
      `SSLCommerz network error: ${errorMsg}. Network connectivity issue. Check firewall/proxy settings or verify SSLCommerz endpoint availability at ${url}`,
      undefined,
      err,
    );
  } finally {
    clearTimeout(timer);
  }
}