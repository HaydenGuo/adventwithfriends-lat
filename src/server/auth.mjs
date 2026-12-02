export const OWNER_COOKIE_NAME = 'awf_owner';
export const WRITER_COOKIE_NAME = 'awf_writer';
export const SESSION_MAX_AGE_SECONDS = 7776000; // 90 days

const encoder = new TextEncoder();

export async function sha256Hex(value) {
  const data = encoder.encode(String(value));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function hashWithSalt(value, salt) {
  return sha256Hex(`${salt}:${String(value)}`);
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = encoder.encode(a);
  const bb = encoder.encode(b);
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

export async function verifyHashed(value, salt, expectedHash) {
  if (typeof expectedHash !== 'string' || !expectedHash) return false;
  const computed = await hashWithSalt(value, salt);
  return constantTimeEqual(computed, expectedHash);
}

export function parseCookies(request) {
  const header = request?.headers?.get?.('cookie');
  if (!header) return {};
  const result = {};
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const name = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!name) continue;
    try {
      result[name] = decodeURIComponent(rawValue);
    } catch {
      result[name] = rawValue;
    }
  }
  return result;
}

export function serializeCookie(
  name,
  value,
  { maxAge, httpOnly = true, sameSite = 'Lax', path = '/', secure = false } = {},
) {
  const segments = [`${name}=${encodeURIComponent(String(value))}`];
  if (path) segments.push(`Path=${path}`);
  if (maxAge !== undefined) segments.push(`Max-Age=${Math.floor(maxAge)}`);
  if (httpOnly) segments.push('HttpOnly');
  if (sameSite) segments.push(`SameSite=${sameSite}`);
  if (secure) segments.push('Secure');
  return segments.join('; ');
}

export function isSecureRequest(request) {
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}
