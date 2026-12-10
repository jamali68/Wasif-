import { assertServerRuntime, getAllowedOrigins } from './config';

const MAX_BODY_BYTES = 8192;

export function isOriginAllowed(origin: string | null): string | null {
  assertServerRuntime();
  if (!origin) return null;

  const allowlist = getAllowedOrigins();
  if (allowlist.includes(origin)) {
    return origin;
  }

  try {
    const parsed = new URL(origin);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'wasifgame.netlify.app' ||
        parsed.hostname.endsWith('--wasifgame.netlify.app') ||
        parsed.hostname.endsWith('.run.app'))
    ) {
      return origin;
    }
  } catch {
    return null;
  }

  return null;
}

export function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowedOrigin = isOriginAllowed(origin);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };

  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }

  return headers;
}

export function jsonResponse(
  status: number,
  body: unknown,
  origin: string | null
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildCorsHeaders(origin),
  });
}

export function handlePreflight(request: Request): Response {
  const origin = request.headers.get('origin');
  const allowedOrigin = isOriginAllowed(origin);
  if (origin && !allowedOrigin) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(origin),
  });
}

export async function readBoundedJsonBody(
  request: Request
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (!Number.isFinite(declared) || declared > MAX_BODY_BYTES) {
      return { ok: false, status: 413, error: 'Payload too large.' };
    }
  }

  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
      return { ok: false, status: 413, error: 'Payload too large.' };
    }
    if (!rawText.trim()) {
      return { ok: false, status: 400, error: 'Empty request body.' };
    }
    const parsed: unknown = JSON.parse(rawText);
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON body.' };
  }
}
