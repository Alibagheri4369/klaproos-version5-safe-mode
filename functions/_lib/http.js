/* Shared HTTP helpers for Cloudflare Pages Functions (Web-standard Request/Response). */

export function noStore(response) {
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  return response;
}

export function json(data, init = {}) {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return new Response(JSON.stringify(data), { status: init.status || 200, headers });
}

export function errorJson(message, status = 400, extra = {}) {
  return json({ success: false, error: message, ...extra }, { status });
}

export function parseCookies(request) {
  const header = request.headers.get('cookie') || '';
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function isHttpsRequest(request) {
  const proto = String(request.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

export function getClientIp(request) {
  const fwd = String(request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  return (fwd || request.headers.get('cf-connecting-ip') || 'unknown').slice(0, 80);
}

export async function readJsonBody(request) {
  const ct = String(request.headers.get('content-type') || '').toLowerCase();
  try {
    if (ct.includes('application/json')) {
      return await request.json();
    }
    if (ct.includes('application/x-www-form-urlencoded')) {
      const text = await request.text();
      const out = {};
      for (const [k, v] of new URLSearchParams(text)) out[k] = v;
      return out;
    }
    const text = await request.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return {};
    }
  } catch {
    return {};
  }
}

export function cleanStr(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}
