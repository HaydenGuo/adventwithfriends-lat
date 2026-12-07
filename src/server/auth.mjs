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

export function normalizeMemberProfile(rawMember) {
  if (!rawMember || typeof rawMember !== 'object') return null;
  const rawId = rawMember.id ?? rawMember.sub ?? rawMember.member_id ?? '';
  const rawEmail = typeof rawMember.email === 'string' ? rawMember.email.trim().toLowerCase() : '';
  const id = rawId ? String(rawId).trim() : rawEmail ? `email:${rawEmail}` : '';
  if (!id) return null;
  const name = typeof rawMember.name === 'string' ? rawMember.name.trim().slice(0, 80) : '';
  const avatar = typeof rawMember.avatar === 'string' ? rawMember.avatar.trim() : '';
  return {
    id,
    name,
    email: rawEmail,
    avatar,
  };
}

/**
 * Resolve the currently signed-in GeFeiSites Google member on the server side
 * via the ENGINE service binding's `/_auth/me` endpoint.
 */
export async function resolveMember(request, env, options = {}) {
  if (typeof options?.resolveMember === 'function') {
    const resolved = await options.resolveMember(request, env);
    return normalizeMemberProfile(resolved);
  }

  const cookieHeader = request?.headers?.get?.('cookie') || '';
  if (!cookieHeader || !env?.ENGINE || typeof env.ENGINE.fetch !== 'function') {
    return null;
  }

  try {
    const reqUrl = new URL(request.url);
    const targetHost = env.SITE_HOST || reqUrl.host;
    const authRes = await env.ENGINE.fetch(
      new Request(`https://${targetHost}/_auth/me`, {
        method: 'GET',
        headers: {
          cookie: cookieHeader,
          accept: 'application/json',
        },
        redirect: 'manual',
      }),
    );
    if (!authRes.ok) return null;
    const data = await authRes.json();
    if (!data || !data.logged_in || !data.member) return null;
    return normalizeMemberProfile(data.member);
  } catch {
    return null;
  }
}

/**
 * Verify that the signed-in GeFeiSites member has spent at least `minAmount`
 * credits on `unlockKey` via `/_auth/credits/unlocked`.
 */
export async function verifyCreditUnlock(request, env, unlockKey, minAmount, options = {}) {
  if (!unlockKey || typeof unlockKey !== 'string') return false;
  if (!Number.isInteger(minAmount) || minAmount <= 0) return true;

  if (typeof options?.verifyCreditUnlock === 'function') {
    return Boolean(await options.verifyCreditUnlock(request, env, unlockKey, minAmount));
  }

  const cookieHeader = request?.headers?.get?.('cookie') || '';
  if (!cookieHeader || !env?.ENGINE || typeof env.ENGINE.fetch !== 'function') {
    return false;
  }

  try {
    const reqUrl = new URL(request.url);
    const targetHost = env.SITE_HOST || reqUrl.host;
    const checkRes = await env.ENGINE.fetch(
      new Request(
        `https://${targetHost}/_auth/credits/unlocked?keys=${encodeURIComponent(unlockKey)}`,
        {
          method: 'GET',
          headers: {
            cookie: cookieHeader,
            accept: 'application/json',
          },
          redirect: 'manual',
        },
      ),
    );
    if (!checkRes.ok) return false;
    const data = await checkRes.json();
    const record = data?.[unlockKey] || data?.unlocked?.[unlockKey];
    if (!record || typeof record !== 'object') return false;
    return Number(record.amount || 0) >= minAmount;
  } catch {
    return false;
  }
}
