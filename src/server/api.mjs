import {
  ALLOWED_EVENTS,
  CALENDAR_STATUS,
  CREDIT_COSTS,
  DEFAULT_THEME,
  DOOR_STYLES,
  DOOR_STYLE_KEYS,
  MAX_DISPLAY_NAME,
  MAX_DOORS,
  MAX_DOORS_PER_WRITER,
  MAX_MESSAGE_LENGTH,
  MAX_PHOTO_DATA_BYTES,
  MAX_SENDER_NAME,
  THEMES,
  formatShareCode,
  normalizeShareCode,
} from '../shared/constants.mjs';
import {
  OWNER_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  WRITER_COOKIE_NAME,
  hashWithSalt,
  isSecureRequest,
  parseCookies,
  resolveMember,
  serializeCookie,
  sha256Hex,
  verifyCreditUnlock,
  verifyHashed,
} from './auth.mjs';
import {
  cryptoRandomInt,
  generateRecoveryCode,
  generateShareId,
  isValidShareCode,
  normalizeRecoveryCode,
  randomToken,
  uuid,
} from './id.mjs';
import { checkRateLimit, getClientIp } from './rate-limit.mjs';
import { getLocalDateParts, isDoorUnlocked, isFillWindowOpen, isValidTimeZone } from './unlock.mjs';

function getDb(env, fallbackDb) {
  const db = env?.DB || fallbackDb;
  if (!db) throw new Error('Database binding DB is required');
  return db;
}

const ALLOWED_EVENT_PROPS = new Set([
  'theme',
  'entry_source',
  'share_channel',
  'day',
  'used_idea_drawer',
]);

function jsonResponse(payload, status = 200, setCookies = []) {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  for (const cookie of setCookies) {
    headers.append('set-cookie', cookie);
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

async function readJsonBody(request) {
  try {
    const text = await request.text();
    if (!text || !text.trim()) return {};
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isUniqueConstraintError(err) {
  const msg = String(err?.message || '');
  return /unique|constraint/i.test(msg);
}

function safeDecodeParam(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveNow(env, options) {
  if (typeof options?.now === 'function') {
    return options.now();
  }
  if (options?.now instanceof Date) {
    return options.now;
  }
  if (env?.MOCK_NOW) {
    const parsed = new Date(env.MOCK_NOW);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

async function hasValidOwnerSession(db, calendarId, ownerToken, nowIso) {
  if (!ownerToken) return false;
  const ownerHash = await sha256Hex(ownerToken);
  const session = await db
    .prepare(
      'SELECT id FROM owner_sessions WHERE calendar_id = ? AND session_token_hash = ? AND expires_at > ?',
    )
    .bind(calendarId, ownerHash, nowIso)
    .first();
  return Boolean(session);
}

function formatLocalDate(parts) {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

const PROFANITY_RE = /\b(fuck(?:ing|ed|er|s)?|shit(?:ty|s)?|bitch(?:es)?|asshole|bastard|cunt|dickhead|motherfucker)\b/gi;

function maskProfanity(text) {
  return String(text || '').replace(PROFANITY_RE, (word) => {
    if (word.length <= 2) return '*'.repeat(word.length);
    return word[0] + '*'.repeat(word.length - 2) + word[word.length - 1];
  });
}

function validatePhotoData(raw) {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  if (typeof raw !== 'string') return { ok: false, error: 'INVALID_PHOTO' };
  if (raw.length > MAX_PHOTO_DATA_BYTES) return { ok: false, error: 'PHOTO_TOO_LARGE' };
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return { ok: false, error: 'INVALID_PHOTO' };
  }
  return { ok: true, value: raw };
}

export async function handleApiRequest(request, env, options = {}) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const db = getDb(env);
  const now = resolveNow(env, options);
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const ip = getClientIp(request);
  const secure = isSecureRequest(request);
  let memberLoaded = false;
  let cachedMember = null;
  async function getMember() {
    if (!memberLoaded) {
      memberLoaded = true;
      cachedMember = await resolveMember(request, env, options);
    }
    return cachedMember;
  }

  // POST /api/calendars
  if (pathname === '/api/calendars' && method === 'POST') {
    const rl = await checkRateLimit(db, `create:${ip}`, 10, 3_600_000, nowMs);
    if (!rl.allowed) {
      return jsonResponse({ error: 'TOO_MANY_ATTEMPTS' }, 429);
    }

    const body = await readJsonBody(request);
    if (!body) {
      return jsonResponse({ error: 'INVALID_JSON' }, 400);
    }

    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    if (displayName.length < 1 || displayName.length > MAX_DISPLAY_NAME) {
      return jsonResponse({ error: 'INVALID_DISPLAY_NAME' }, 400);
    }

    const theme =
      body.theme === undefined || body.theme === null || body.theme === ''
        ? DEFAULT_THEME
        : String(body.theme);
    if (!THEMES.includes(theme)) {
      return jsonResponse({ error: 'INVALID_THEME' }, 400);
    }

    const timezone = typeof body.timezone === 'string' ? body.timezone.trim() : '';
    if (!isValidTimeZone(timezone)) {
      return jsonResponse({ error: 'INVALID_TIMEZONE' }, 400);
    }

    let year = getLocalDateParts(timezone, now).year;
    if (body.year !== undefined) {
      if (!Number.isInteger(body.year) || body.year < 2020 || body.year > 2100) {
        return jsonResponse({ error: 'INVALID_YEAR' }, 400);
      }
      year = body.year;
    }

    const templateSlug =
      typeof body.templateSlug === 'string' && body.templateSlug.trim()
        ? body.templateSlug.trim().slice(0, 64)
        : null;

    const member = await getMember();
    const recoveryCode = generateRecoveryCode();
    const recoverySalt = randomToken(16);
    const recoveryHash = await hashWithSalt(normalizeRecoveryCode(recoveryCode), recoverySalt);
    const calendarId = uuid();

    let shareId = '';
    let inserted = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      shareId = generateShareId();
      try {
        await db
          .prepare(
            `INSERT INTO calendars (
               id, share_id, display_name, year, timezone, theme, template_slug,
               status, recovery_hash, recovery_salt, owner_member_id, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            calendarId,
            shareId,
            displayName,
            year,
            timezone,
            theme,
            templateSlug,
            CALENDAR_STATUS.ACTIVE,
            recoveryHash,
            recoverySalt,
            member ? member.id : null,
            nowIso,
          )
          .run();
        inserted = true;
        break;
      } catch (err) {
        if (!isUniqueConstraintError(err)) throw err;
      }
    }

    if (!inserted) {
      return jsonResponse({ error: 'SHARE_ID_GENERATION_FAILED' }, 500);
    }

    const cookies = parseCookies(request);
    const existingOwnerToken = cookies[OWNER_COOKIE_NAME];
    const ownerToken =
      existingOwnerToken && existingOwnerToken.length >= 16
        ? existingOwnerToken
        : randomToken(24);
    const ownerHash = await sha256Hex(ownerToken);
    const expiresAt = new Date(nowMs + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

    await db
      .prepare(
        `INSERT INTO owner_sessions (id, calendar_id, session_token_hash, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(uuid(), calendarId, ownerHash, nowIso, expiresAt)
      .run();

    const ownerCookie = serializeCookie(OWNER_COOKIE_NAME, ownerToken, {
      maxAge: SESSION_MAX_AGE_SECONDS,
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      secure,
    });

    return jsonResponse(
      {
        shareId,
        formattedCode: formatShareCode(shareId),
        shareUrl: `/calendar?t=${shareId}`,
        displayName,
        theme,
        timezone,
        year,
        recoveryCode,
        linkedToAccount: Boolean(member),
      },
      201,
      [ownerCookie],
    );
  }

  // GET /api/my-calendars
  if (pathname === '/api/my-calendars' && method === 'GET') {
    const cookies = parseCookies(request);
    const ownerToken = cookies[OWNER_COOKIE_NAME];
    const member = await getMember();
    if (!ownerToken && !member) {
      return jsonResponse({ calendars: [], synced: false }, 200);
    }

    let results = [];
    if (ownerToken && member) {
      const ownerHash = await sha256Hex(ownerToken);
      const res = await db
        .prepare(
          `SELECT DISTINCT
             c.share_id AS shareId,
             c.display_name AS displayName,
             c.year AS year,
             c.timezone AS timezone,
             c.theme AS theme,
             c.status AS status,
             c.owner_member_id AS ownerMemberId,
             c.created_at AS createdAt,
             (SELECT COUNT(*) FROM door_notes dn WHERE dn.calendar_id = c.id) AS litCount
           FROM calendars c
           LEFT JOIN owner_sessions os
             ON os.calendar_id = c.id
            AND os.session_token_hash = ?
            AND os.expires_at > ?
           WHERE c.status != ?
             AND (os.id IS NOT NULL OR c.owner_member_id = ?)
           ORDER BY c.created_at DESC`,
        )
        .bind(ownerHash, nowIso, CALENDAR_STATUS.DELETED, member.id)
        .all();
      results = res.results;
    } else if (member) {
      const res = await db
        .prepare(
          `SELECT
             c.share_id AS shareId,
             c.display_name AS displayName,
             c.year AS year,
             c.timezone AS timezone,
             c.theme AS theme,
             c.status AS status,
             c.owner_member_id AS ownerMemberId,
             c.created_at AS createdAt,
             (SELECT COUNT(*) FROM door_notes dn WHERE dn.calendar_id = c.id) AS litCount
           FROM calendars c
           WHERE c.owner_member_id = ?
             AND c.status != ?
           ORDER BY c.created_at DESC`,
        )
        .bind(member.id, CALENDAR_STATUS.DELETED)
        .all();
      results = res.results;
    } else {
      const ownerHash = await sha256Hex(ownerToken);
      const res = await db
        .prepare(
          `SELECT
             c.share_id AS shareId,
             c.display_name AS displayName,
             c.year AS year,
             c.timezone AS timezone,
             c.theme AS theme,
             c.status AS status,
             c.owner_member_id AS ownerMemberId,
             c.created_at AS createdAt,
             (SELECT COUNT(*) FROM door_notes dn WHERE dn.calendar_id = c.id) AS litCount
           FROM owner_sessions os
           JOIN calendars c ON c.id = os.calendar_id
           WHERE os.session_token_hash = ?
             AND os.expires_at > ?
             AND c.status != ?
           ORDER BY c.created_at DESC`,
        )
        .bind(ownerHash, nowIso, CALENDAR_STATUS.DELETED)
        .all();
      results = res.results;
    }

    const calendars = results.map((row) => ({
      shareId: row.shareId,
      formattedCode: formatShareCode(row.shareId),
      shareUrl: `/calendar?t=${row.shareId}`,
      displayName: row.displayName,
      year: Number(row.year),
      timezone: row.timezone,
      theme: row.theme,
      status: row.status,
      linkedToAccount: Boolean(member && row.ownerMemberId === member.id),
      createdAt: row.createdAt,
      litCount: Number(row.litCount ?? 0),
    }));

    return jsonResponse(
      {
        calendars,
        synced: Boolean(member),
        member: member ? { name: member.name, email: member.email } : null,
      },
      200,
    );
  }

  // POST /api/account/sync — claim anonymous browser calendars & notes into the signed-in Google account
  if (pathname === '/api/account/sync' && method === 'POST') {
    const member = await getMember();
    if (!member) {
      return jsonResponse({ error: 'AUTH_REQUIRED' }, 401);
    }

    const cookies = parseCookies(request);
    const ownerToken = cookies[OWNER_COOKIE_NAME] || '';
    const writerToken = cookies[WRITER_COOKIE_NAME] || '';
    let claimedCalendars = 0;
    let claimedNotes = 0;

    if (ownerToken) {
      const ownerHash = await sha256Hex(ownerToken);
      const res = await db
        .prepare(
          `UPDATE calendars
           SET owner_member_id = ?
           WHERE owner_member_id IS NULL
             AND status != ?
             AND id IN (
               SELECT calendar_id FROM owner_sessions
               WHERE session_token_hash = ? AND expires_at > ?
             )`,
        )
        .bind(member.id, CALENDAR_STATUS.DELETED, ownerHash, nowIso)
        .run();
      claimedCalendars = Number(res?.meta?.changes ?? 0);
    }

    if (writerToken) {
      const writerHash = await sha256Hex(writerToken);
      const res = await db
        .prepare(
          `UPDATE door_notes
           SET writer_member_id = ?
           WHERE writer_member_id IS NULL
             AND writer_token_hash = ?`,
        )
        .bind(member.id, writerHash)
        .run();
      claimedNotes = Number(res?.meta?.changes ?? 0);
    }

    return jsonResponse({ ok: true, claimedCalendars, claimedNotes }, 200);
  }

  // GET /api/account/summary — calendars owned by and notes written by the signed-in Google member
  if (pathname === '/api/account/summary' && method === 'GET') {
    const member = await getMember();
    if (!member) {
      return jsonResponse({ error: 'AUTH_REQUIRED' }, 401);
    }

    const { results: calRows } = await db
      .prepare(
        `SELECT
           c.share_id AS shareId,
           c.display_name AS displayName,
           c.year AS year,
           c.timezone AS timezone,
           c.theme AS theme,
           c.status AS status,
           c.created_at AS createdAt,
           (SELECT COUNT(*) FROM door_notes dn WHERE dn.calendar_id = c.id) AS litCount
         FROM calendars c
         WHERE c.owner_member_id = ?
           AND c.status != ?
         ORDER BY c.created_at DESC`,
      )
      .bind(member.id, CALENDAR_STATUS.DELETED)
      .all();

    const calendars = calRows.map((row) => ({
      shareId: row.shareId,
      formattedCode: formatShareCode(row.shareId),
      shareUrl: `/calendar?t=${row.shareId}`,
      displayName: row.displayName,
      year: Number(row.year),
      timezone: row.timezone,
      theme: row.theme,
      status: row.status,
      createdAt: row.createdAt,
      litCount: Number(row.litCount ?? 0),
    }));

    const { results: noteRows } = await db
      .prepare(
        `SELECT
           dn.day AS day,
           dn.sender_name AS senderName,
           dn.message AS message,
           dn.created_at AS createdAt,
           c.share_id AS shareId,
           c.display_name AS calendarName,
           c.year AS year,
           c.timezone AS timezone,
           c.theme AS theme,
           c.status AS calendarStatus
         FROM door_notes dn
         JOIN calendars c ON c.id = dn.calendar_id
         WHERE dn.writer_member_id = ?
           AND c.status != ?
         ORDER BY dn.created_at DESC`,
      )
      .bind(member.id, CALENDAR_STATUS.DELETED)
      .all();

    const notes = noteRows.map((row) => {
      const year = Number(row.year);
      const day = Number(row.day);
      const unlocked = isDoorUnlocked(year, day, row.timezone, now);
      const canEdit =
        !unlocked &&
        row.calendarStatus === CALENDAR_STATUS.ACTIVE &&
        isFillWindowOpen(year, row.timezone, now);
      return {
        shareId: row.shareId,
        formattedCode: formatShareCode(row.shareId),
        shareUrl: `/calendar?t=${row.shareId}`,
        calendarName: row.calendarName,
        theme: row.theme,
        year,
        day,
        senderName: row.senderName,
        message: row.message,
        opensOn: `${year}-12-${String(day).padStart(2, '0')}`,
        unlocked,
        canEdit,
        createdAt: row.createdAt,
      };
    });

    return jsonResponse(
      {
        member: {
          name: member.name,
          email: member.email,
        },
        calendars,
        notes,
      },
      200,
    );
  }

  // POST /api/account/logout-cleanup — clear browser-local owner & writer cookies when signing out
  if (pathname === '/api/account/logout-cleanup' && method === 'POST') {
    const clearOwner = serializeCookie(OWNER_COOKIE_NAME, '', {
      maxAge: 0,
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      secure,
    });
    const clearWriter = serializeCookie(WRITER_COOKIE_NAME, '', {
      maxAge: 0,
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      secure,
    });
    return jsonResponse({ ok: true }, 200, [clearOwner, clearWriter]);
  }

  // POST /api/recover
  if (pathname === '/api/recover' && method === 'POST') {
    const rl = await checkRateLimit(db, `recover:${ip}`, 5, 900_000, nowMs);
    if (!rl.allowed) {
      return jsonResponse({ error: 'TOO_MANY_ATTEMPTS' }, 429);
    }

    const body = await readJsonBody(request);
    if (!body) {
      return jsonResponse({ error: 'INVALID_JSON' }, 400);
    }

    const rawShareId = typeof body.shareId === 'string' ? body.shareId.trim() : '';
    const rawRecoveryCode = typeof body.recoveryCode === 'string' ? body.recoveryCode.trim() : '';
    if (!rawShareId || !rawRecoveryCode) {
      return jsonResponse({ error: 'INVALID_CREDENTIALS' }, 401);
    }

    const shareId = normalizeShareCode(rawShareId);
    const normalizedRecovery = normalizeRecoveryCode(rawRecoveryCode);
    if (!isValidShareCode(shareId) || !normalizedRecovery) {
      return jsonResponse({ error: 'INVALID_CREDENTIALS' }, 401);
    }

    const calendar = await db
      .prepare(
        'SELECT id, share_id, status, recovery_hash, recovery_salt FROM calendars WHERE share_id = ?',
      )
      .bind(shareId)
      .first();

    if (!calendar || calendar.status === CALENDAR_STATUS.DELETED) {
      return jsonResponse({ error: 'INVALID_CREDENTIALS' }, 401);
    }

    const valid = await verifyHashed(
      normalizedRecovery,
      calendar.recovery_salt,
      calendar.recovery_hash,
    );
    if (!valid) {
      return jsonResponse({ error: 'INVALID_CREDENTIALS' }, 401);
    }

    const member = await getMember();
    if (member) {
      await db
        .prepare('UPDATE calendars SET owner_member_id = ? WHERE id = ?')
        .bind(member.id, calendar.id)
        .run();
    }

    const cookies = parseCookies(request);
    const existingOwnerToken = cookies[OWNER_COOKIE_NAME];
    const ownerToken =
      existingOwnerToken && existingOwnerToken.length >= 16
        ? existingOwnerToken
        : randomToken(24);
    const ownerHash = await sha256Hex(ownerToken);
    const expiresAt = new Date(nowMs + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

    await db
      .prepare(
        `INSERT INTO owner_sessions (id, calendar_id, session_token_hash, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(calendar_id, session_token_hash) DO UPDATE SET expires_at = excluded.expires_at`,
      )
      .bind(uuid(), calendar.id, ownerHash, nowIso, expiresAt)
      .run();

    const ownerCookie = serializeCookie(OWNER_COOKIE_NAME, ownerToken, {
      maxAge: SESSION_MAX_AGE_SECONDS,
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      secure,
    });

    return jsonResponse(
      { ok: true, shareId: calendar.share_id, linkedToAccount: Boolean(member) },
      200,
      [ownerCookie],
    );
  }

  // POST /api/events
  if (pathname === '/api/events' && method === 'POST') {
    const body = await readJsonBody(request);
    if (!body) {
      return jsonResponse({ error: 'INVALID_JSON' }, 400);
    }

    const eventName = typeof body.event === 'string' ? body.event.trim() : '';
    if (!ALLOWED_EVENTS.includes(eventName)) {
      return jsonResponse({ error: 'INVALID_EVENT' }, 400);
    }

    const cleanProps = {};
    if (body.props && typeof body.props === 'object' && !Array.isArray(body.props)) {
      for (const [key, value] of Object.entries(body.props)) {
        if (!ALLOWED_EVENT_PROPS.has(key)) continue;
        if (
          typeof value === 'string' ||
          (typeof value === 'number' && Number.isFinite(value)) ||
          typeof value === 'boolean'
        ) {
          cleanProps[key] = typeof value === 'string' ? value.slice(0, 100) : value;
        }
      }
    }

    await db
      .prepare(
        'INSERT INTO funnel_events (event_name, props_json, created_at) VALUES (?, ?, ?)',
      )
      .bind(eventName, JSON.stringify(cleanProps), nowIso)
      .run();

    return jsonResponse({ ok: true }, 202);
  }

  // POST /api/calendars/:shareId/golden
  const goldenMatch = pathname.match(/^\/api\/calendars\/([^/]+)\/golden$/);
  if (goldenMatch && method === 'POST') {
    const shareId = normalizeShareCode(safeDecodeParam(goldenMatch[1]));
    if (!isValidShareCode(shareId)) {
      return jsonResponse({ error: 'INVALID_CODE_FORMAT' }, 400);
    }
    const body = await readJsonBody(request);
    if (!body) return jsonResponse({ error: 'INVALID_JSON' }, 400);

    const calendar = await db
      .prepare('SELECT id, share_id, status, is_golden FROM calendars WHERE share_id = ?')
      .bind(shareId)
      .first();
    if (!calendar) return jsonResponse({ error: 'NOT_FOUND' }, 404);
    if (calendar.status === CALENDAR_STATUS.DELETED) {
      return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
    }
    if (Number(calendar.is_golden) === 1) {
      return jsonResponse({ ok: true, isGolden: true, already: true }, 200);
    }

    const creditKey = typeof body.creditKey === 'string' ? body.creditKey.trim() : '';
    const verified = await verifyCreditUnlock(
      request,
      env,
      creditKey,
      CREDIT_COSTS.GOLDEN_CALENDAR,
      options,
    );
    if (!verified) {
      return jsonResponse(
        { error: 'CREDITS_REQUIRED', requiredCredits: CREDIT_COSTS.GOLDEN_CALENDAR },
        402,
      );
    }

    const giftedBy =
      typeof body.giftedBy === 'string' && body.giftedBy.trim()
        ? maskProfanity(body.giftedBy.trim().slice(0, MAX_SENDER_NAME))
        : null;

    await db
      .prepare('UPDATE calendars SET is_golden = 1, golden_gifted_by = ?, updated_at = ? WHERE id = ?')
      .bind(giftedBy, nowIso, calendar.id)
      .run();

    return jsonResponse({ ok: true, isGolden: true, goldenGiftedBy: giftedBy }, 200);
  }

  // POST /api/calendars/:shareId/doors/:day/peek
  const peekMatch = pathname.match(/^\/api\/calendars\/([^/]+)\/doors\/([^/]+)\/peek$/);
  if (peekMatch && method === 'POST') {
    const shareId = normalizeShareCode(safeDecodeParam(peekMatch[1]));
    const dayStr = safeDecodeParam(peekMatch[2]);
    if (!isValidShareCode(shareId)) return jsonResponse({ error: 'INVALID_CODE_FORMAT' }, 400);
    const day = /^\d+$/.test(dayStr) ? Number(dayStr) : NaN;
    if (!Number.isInteger(day) || day < 1 || day > MAX_DOORS) {
      return jsonResponse({ error: 'INVALID_DAY' }, 400);
    }
    const body = await readJsonBody(request);
    if (!body) return jsonResponse({ error: 'INVALID_JSON' }, 400);

    const calendar = await db
      .prepare('SELECT id, year, timezone, status, owner_member_id FROM calendars WHERE share_id = ?')
      .bind(shareId)
      .first();
    if (!calendar) return jsonResponse({ error: 'NOT_FOUND' }, 404);
    if (calendar.status === CALENDAR_STATUS.DELETED) {
      return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
    }

    const cookies = parseCookies(request);
    const ownerToken = cookies[OWNER_COOKIE_NAME];
    const member = await getMember();
    const isOwner =
      (await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso)) ||
      Boolean(member && calendar.owner_member_id && calendar.owner_member_id === member.id);
    if (!isOwner) {
      return jsonResponse({ error: 'OWNER_SESSION_REQUIRED' }, 401);
    }

    const note = await db
      .prepare(
        `SELECT sender_name, is_anonymous, message, door_style, photo_data, silhouette_index, created_at
         FROM door_notes WHERE calendar_id = ? AND day = ?`,
      )
      .bind(calendar.id, day)
      .first();
    if (!note) return jsonResponse({ error: 'NOT_FOUND' }, 404);

    const creditKey = typeof body.creditKey === 'string' ? body.creditKey.trim() : '';
    const verified = await verifyCreditUnlock(
      request,
      env,
      creditKey,
      CREDIT_COSTS.PEEK_TOMORROW,
      options,
    );
    if (!verified) {
      return jsonResponse(
        { error: 'CREDITS_REQUIRED', requiredCredits: CREDIT_COSTS.PEEK_TOMORROW },
        402,
      );
    }

    const { results: sharedRows } = await db
      .prepare(
        `SELECT sender_name, is_anonymous, message, door_style, photo_data, silhouette_index, created_at
         FROM door_shared_notes WHERE calendar_id = ? AND day = ? ORDER BY created_at ASC`,
      )
      .bind(calendar.id, day)
      .all();

    return jsonResponse(
      {
        ok: true,
        day,
        peekSeconds: 15,
        senderName: Number(note.is_anonymous) ? 'Anonymous' : note.sender_name,
        message: note.message,
        doorStyle: note.door_style || 'classic',
        photoData: note.photo_data || null,
        silhouetteIndex: Number(note.silhouette_index),
        createdAt: note.created_at,
        sharedNotes: sharedRows.map((row) => ({
          senderName: Number(row.is_anonymous) ? 'Anonymous' : row.sender_name,
          message: row.message,
          doorStyle: row.door_style || 'gold',
          photoData: row.photo_data || null,
          silhouetteIndex: Number(row.silhouette_index),
          createdAt: row.created_at,
        })),
      },
      200,
    );
  }

  // /api/calendars/:shareId/doors/:day
  const doorMatch = pathname.match(/^\/api\/calendars\/([^/]+)\/doors\/([^/]+)$/);
  if (doorMatch) {
    const shareId = normalizeShareCode(safeDecodeParam(doorMatch[1]));
    const dayStr = safeDecodeParam(doorMatch[2]);

    if (!isValidShareCode(shareId)) {
      return jsonResponse({ error: 'INVALID_CODE_FORMAT' }, 400);
    }

    const day = /^\d+$/.test(dayStr) ? Number(dayStr) : NaN;
    if (!Number.isInteger(day) || day < 1 || day > MAX_DOORS) {
      return jsonResponse({ error: 'INVALID_DAY' }, 400);
    }

    if (method === 'POST') {
      const rl = await checkRateLimit(db, `fill:${ip}`, 10, 60_000, nowMs);
      if (!rl.allowed) {
        return jsonResponse({ error: 'TOO_MANY_ATTEMPTS' }, 429);
      }

      const body = await readJsonBody(request);
      if (!body) {
        return jsonResponse({ error: 'INVALID_JSON' }, 400);
      }

      const isAnonymous = Boolean(body.isAnonymous);
      const rawSenderName = typeof body.senderName === 'string' ? body.senderName.trim() : '';
      const senderName = isAnonymous
        ? 'Anonymous'
        : maskProfanity(rawSenderName);
      if (!isAnonymous && (rawSenderName.length < 1 || rawSenderName.length > MAX_SENDER_NAME)) {
        return jsonResponse({ error: 'INVALID_SENDER_NAME' }, 400);
      }

      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
      if (rawMessage.length < 1 || rawMessage.length > MAX_MESSAGE_LENGTH) {
        return jsonResponse({ error: 'INVALID_MESSAGE' }, 400);
      }
      const message = maskProfanity(rawMessage);

      const doorStyle =
        typeof body.doorStyle === 'string' && DOOR_STYLE_KEYS.includes(body.doorStyle)
          ? body.doorStyle
          : 'classic';
      const photoCheck = validatePhotoData(body.photoData);
      if (!photoCheck.ok) {
        return jsonResponse({ error: photoCheck.error }, 400);
      }
      const photoData = photoCheck.value;
      const styleCost = DOOR_STYLES[doorStyle]?.cost || 0;
      const photoCost = photoData ? CREDIT_COSTS.PHOTO_UPLOAD : 0;
      const requiredCredits = styleCost + photoCost;
      const creditKey = typeof body.creditKey === 'string' ? body.creditKey.trim() : '';

      if (requiredCredits > 0) {
        const verified = await verifyCreditUnlock(
          request,
          env,
          creditKey,
          requiredCredits,
          options,
        );
        if (!verified) {
          return jsonResponse({ error: 'CREDITS_REQUIRED', requiredCredits }, 402);
        }
      }

      const calendar = await db
        .prepare('SELECT id, share_id, year, timezone, status FROM calendars WHERE share_id = ?')
        .bind(shareId)
        .first();

      if (!calendar) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      if (calendar.status === CALENDAR_STATUS.DELETED) {
        return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
      }

      const canAcceptNotes =
        calendar.status === CALENDAR_STATUS.ACTIVE &&
        isFillWindowOpen(calendar.year, calendar.timezone, now);
      if (!canAcceptNotes) {
        return jsonResponse({ error: 'FILLING_CLOSED' }, 403);
      }

      const cookies = parseCookies(request);
      const existingWriterToken = cookies[WRITER_COOKIE_NAME];
      const writerToken =
        existingWriterToken && existingWriterToken.length >= 16
          ? existingWriterToken
          : randomToken(24);
      const writerTokenHash = await sha256Hex(writerToken);
      const member = await getMember();

      const countRow = member
        ? await db
            .prepare(
              'SELECT COUNT(*) AS cnt FROM door_notes WHERE calendar_id = ? AND (writer_token_hash = ? OR writer_member_id = ?)',
            )
            .bind(calendar.id, writerTokenHash, member.id)
            .first()
        : await db
            .prepare(
              'SELECT COUNT(*) AS cnt FROM door_notes WHERE calendar_id = ? AND writer_token_hash = ?',
            )
            .bind(calendar.id, writerTokenHash)
            .first();

      if (Number(countRow?.cnt ?? 0) >= MAX_DOORS_PER_WRITER) {
        return jsonResponse({ error: 'WRITER_LIMIT_REACHED' }, 429);
      }

      const rawIcon = body.silhouetteIndex;
      const silhouetteIndex =
        Number.isInteger(rawIcon) && rawIcon >= 0 && rawIcon < 12
          ? rawIcon
          : cryptoRandomInt(0, 12);

      let shared = false;
      try {
        await db
          .prepare(
            `INSERT INTO door_notes (
               id, calendar_id, day, sender_name, is_anonymous, message,
               door_style, photo_data, writer_token_hash, writer_member_id,
               silhouette_index, credit_unlock_key, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            uuid(),
            calendar.id,
            day,
            senderName,
            isAnonymous ? 1 : 0,
            message,
            doorStyle,
            photoData,
            writerTokenHash,
            member ? member.id : null,
            silhouetteIndex,
            creditKey || null,
            nowIso,
          )
          .run();
      } catch (err) {
        if (!isUniqueConstraintError(err)) throw err;
        // Paid door style allows sharing an already-taken door
        if (doorStyle !== 'classic' && styleCost > 0) {
          await db
            .prepare(
              `INSERT INTO door_shared_notes (
                 id, calendar_id, day, sender_name, is_anonymous, message,
                 door_style, photo_data, writer_token_hash, writer_member_id,
                 silhouette_index, credit_unlock_key, created_at
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(
              uuid(),
              calendar.id,
              day,
              senderName,
              isAnonymous ? 1 : 0,
              message,
              doorStyle,
              photoData,
              writerTokenHash,
              member ? member.id : null,
              silhouetteIndex,
              creditKey || null,
              nowIso,
            )
            .run();
          shared = true;
        } else {
          const { results: takenRows } = await db
            .prepare('SELECT day FROM door_notes WHERE calendar_id = ?')
            .bind(calendar.id)
            .all();
          const takenSet = new Set(takenRows.map((row) => Number(row.day)));
          const emptyDays = [];
          for (let d = 1; d <= MAX_DOORS; d++) {
            if (!takenSet.has(d)) emptyDays.push(d);
          }
          return jsonResponse({ error: 'DOOR_TAKEN', emptyDays, canSharePaid: true }, 409);
        }
      }

      const writerCookie = serializeCookie(WRITER_COOKIE_NAME, writerToken, {
        maxAge: SESSION_MAX_AGE_SECONDS,
        httpOnly: true,
        sameSite: 'Lax',
        path: '/',
        secure,
      });

      return jsonResponse(
        {
          ok: true,
          day,
          shared,
          doorStyle,
          hasPhoto: Boolean(photoData),
          status: 'mine',
          unlockedForOwner: isDoorUnlocked(calendar.year, day, calendar.timezone, now),
        },
        201,
        [writerCookie],
      );
    }

    if (method === 'PATCH') {
      const rl = await checkRateLimit(db, `edit:${ip}`, 20, 60_000, nowMs);
      if (!rl.allowed) {
        return jsonResponse({ error: 'TOO_MANY_ATTEMPTS' }, 429);
      }

      const body = await readJsonBody(request);
      if (!body) {
        return jsonResponse({ error: 'INVALID_JSON' }, 400);
      }

      const isAnonymous = Boolean(body.isAnonymous);
      const rawSenderName = typeof body.senderName === 'string' ? body.senderName.trim() : '';
      const senderName = isAnonymous
        ? 'Anonymous'
        : maskProfanity(rawSenderName);
      if (!isAnonymous && (rawSenderName.length < 1 || rawSenderName.length > MAX_SENDER_NAME)) {
        return jsonResponse({ error: 'INVALID_SENDER_NAME' }, 400);
      }

      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
      if (rawMessage.length < 1 || rawMessage.length > MAX_MESSAGE_LENGTH) {
        return jsonResponse({ error: 'INVALID_MESSAGE' }, 400);
      }
      const message = maskProfanity(rawMessage);

      const doorStyle =
        typeof body.doorStyle === 'string' && DOOR_STYLE_KEYS.includes(body.doorStyle)
          ? body.doorStyle
          : 'classic';
      const photoCheck = validatePhotoData(body.photoData);
      if (!photoCheck.ok) {
        return jsonResponse({ error: photoCheck.error }, 400);
      }
      const photoData = photoCheck.value;
      const styleCost = DOOR_STYLES[doorStyle]?.cost || 0;
      const photoCost = photoData ? CREDIT_COSTS.PHOTO_UPLOAD : 0;
      const requiredCredits = styleCost + photoCost;
      const creditKey = typeof body.creditKey === 'string' ? body.creditKey.trim() : '';

      if (requiredCredits > 0) {
        const verified = await verifyCreditUnlock(
          request,
          env,
          creditKey,
          requiredCredits,
          options,
        );
        if (!verified) {
          return jsonResponse({ error: 'CREDITS_REQUIRED', requiredCredits }, 402);
        }
      }

      const calendar = await db
        .prepare('SELECT id, year, timezone, status FROM calendars WHERE share_id = ?')
        .bind(shareId)
        .first();

      if (!calendar) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      if (calendar.status === CALENDAR_STATUS.DELETED) {
        return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
      }

      const note = await db
        .prepare(
          'SELECT id, writer_token_hash, writer_member_id FROM door_notes WHERE calendar_id = ? AND day = ?',
        )
        .bind(calendar.id, day)
        .first();

      if (!note) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }

      const cookies = parseCookies(request);
      const writerToken = cookies[WRITER_COOKIE_NAME];
      const writerHash = writerToken ? await sha256Hex(writerToken) : '';
      const member = await getMember();

      const isWriter = Boolean(
        (writerHash && note.writer_token_hash && writerHash === note.writer_token_hash) ||
          (member && note.writer_member_id && note.writer_member_id === member.id),
      );
      if (!isWriter) {
        return jsonResponse({ error: 'FORBIDDEN' }, 403);
      }

      if (isDoorUnlocked(Number(calendar.year), day, calendar.timezone, now)) {
        return jsonResponse({ error: 'DOOR_ALREADY_UNLOCKED' }, 403);
      }
      if (
        calendar.status !== CALENDAR_STATUS.ACTIVE ||
        !isFillWindowOpen(Number(calendar.year), calendar.timezone, now)
      ) {
        return jsonResponse({ error: 'FILLING_CLOSED' }, 403);
      }

      const rawIcon = body.silhouetteIndex;
      const hasValidIcon = Number.isInteger(rawIcon) && rawIcon >= 0 && rawIcon < 12;

      if (hasValidIcon) {
        await db
          .prepare('UPDATE door_notes SET sender_name = ?, message = ?, silhouette_index = ? WHERE id = ?')
          .bind(senderName, message, rawIcon, note.id)
          .run();
      } else {
        await db
          .prepare('UPDATE door_notes SET sender_name = ?, message = ? WHERE id = ?')
          .bind(senderName, message, note.id)
          .run();
      }

      return jsonResponse(
        { ok: true, day, senderName, message, ...(hasValidIcon ? { silhouetteIndex: rawIcon } : {}) },
        200,
      );
    }

    if (method === 'DELETE') {
      const calendar = await db
        .prepare('SELECT id, status, owner_member_id FROM calendars WHERE share_id = ?')
        .bind(shareId)
        .first();

      if (!calendar) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      if (calendar.status === CALENDAR_STATUS.DELETED) {
        return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
      }

      const note = await db
        .prepare(
          'SELECT id, writer_token_hash, writer_member_id FROM door_notes WHERE calendar_id = ? AND day = ?',
        )
        .bind(calendar.id, day)
        .first();

      if (!note) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }

      const cookies = parseCookies(request);
      const ownerToken = cookies[OWNER_COOKIE_NAME];
      const writerToken = cookies[WRITER_COOKIE_NAME];
      const member = await getMember();

      const isOwner =
        (await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso)) ||
        Boolean(member && calendar.owner_member_id && calendar.owner_member_id === member.id);
      const writerHash = writerToken ? await sha256Hex(writerToken) : '';
      const isWriter = Boolean(
        (writerHash && note.writer_token_hash && writerHash === note.writer_token_hash) ||
          (member && note.writer_member_id && note.writer_member_id === member.id),
      );

      if (!isOwner && !isWriter) {
        return jsonResponse({ error: 'FORBIDDEN' }, 403);
      }

      await db.prepare('DELETE FROM door_notes WHERE id = ?').bind(note.id).run();
      return jsonResponse({ ok: true }, 200);
    }
  }

  // /api/calendars/:shareId
  const calendarMatch = pathname.match(/^\/api\/calendars\/([^/]+)$/);
  if (calendarMatch) {
    const shareId = normalizeShareCode(safeDecodeParam(calendarMatch[1]));

    if (method === 'GET') {
      const rl = await checkRateLimit(db, `lookup:${ip}`, 30, 60_000, nowMs);
      if (!rl.allowed) {
        return jsonResponse({ error: 'TOO_MANY_ATTEMPTS' }, 429);
      }

      if (!isValidShareCode(shareId)) {
        return jsonResponse({ error: 'INVALID_CODE_FORMAT' }, 400);
      }

      const calendar = await db
        .prepare(
          `SELECT id, share_id, display_name, year, timezone, theme, status,
                  owner_member_id, is_golden, golden_gifted_by
           FROM calendars WHERE share_id = ?`,
        )
        .bind(shareId)
        .first();

      if (!calendar) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      if (calendar.status === CALENDAR_STATUS.DELETED) {
        return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
      }

      const cookies = parseCookies(request);
      const ownerToken = cookies[OWNER_COOKIE_NAME] || '';
      const hadOwnerCookie = Boolean(ownerToken);
      const member = await getMember();
      const linkedToAccount = Boolean(
        member && calendar.owner_member_id && calendar.owner_member_id === member.id,
      );
      const isOwner =
        (await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso)) || linkedToAccount;
      const role = isOwner ? 'owner' : 'visitor';

      const writerToken = cookies[WRITER_COOKIE_NAME] || '';
      const writerHash = writerToken ? await sha256Hex(writerToken) : '';

      const { results: noteRows } = await db
        .prepare(
          `SELECT day, sender_name, is_anonymous, message, door_style, photo_data,
                  writer_token_hash, writer_member_id, silhouette_index, created_at
           FROM door_notes
           WHERE calendar_id = ?
           ORDER BY day ASC`,
        )
        .bind(calendar.id)
        .all();

      const { results: sharedRows } = await db
        .prepare(
          `SELECT day, sender_name, is_anonymous, message, door_style, photo_data,
                  writer_token_hash, writer_member_id, silhouette_index, created_at
           FROM door_shared_notes
           WHERE calendar_id = ?
           ORDER BY created_at ASC`,
        )
        .bind(calendar.id)
        .all();

      const sharedByDay = new Map();
      for (const row of sharedRows) {
        const d = Number(row.day);
        if (!sharedByDay.has(d)) sharedByDay.set(d, []);
        sharedByDay.get(d).push(row);
      }

      const notesByDay = new Map();
      for (const row of noteRows) {
        notesByDay.set(Number(row.day), row);
      }

      const canAcceptNotes =
        calendar.status === CALENDAR_STATUS.ACTIVE &&
        isFillWindowOpen(calendar.year, calendar.timezone, now);

      let litCount = 0;
      let writerDoorCount = 0;
      const doors = [];

      for (let day = 1; day <= MAX_DOORS; day++) {
        const note = notesByDay.get(day);
        if (!note) {
          doors.push({ day, status: 'empty' });
          continue;
        }

        litCount++;
        const unlocked = isDoorUnlocked(calendar.year, day, calendar.timezone, now);
        const isMineWriter = Boolean(
          (writerHash && note.writer_token_hash && note.writer_token_hash === writerHash) ||
            (member && note.writer_member_id && note.writer_member_id === member.id),
        );
        if (isMineWriter) {
          writerDoorCount++;
        }

        const opensOn = `${calendar.year}-12-${String(day).padStart(2, '0')}`;
        const displaySender = Number(note.is_anonymous) ? 'Anonymous' : note.sender_name;
        const doorStyle = note.door_style || 'classic';
        const hasPhoto = Boolean(note.photo_data);
        const dayShared = sharedByDay.get(day) || [];

        if (role === 'owner' && unlocked) {
          doors.push({
            day,
            status: 'unlocked',
            senderName: displaySender,
            isAnonymous: Boolean(note.is_anonymous),
            message: note.message,
            doorStyle,
            hasPhoto,
            photoData: note.photo_data || null,
            silhouetteIndex: Number(note.silhouette_index),
            createdAt: note.created_at,
            isMineWriter,
            sharedNotes: dayShared.map((s) => ({
              senderName: Number(s.is_anonymous) ? 'Anonymous' : s.sender_name,
              message: s.message,
              doorStyle: s.door_style || 'gold',
              hasPhoto: Boolean(s.photo_data),
              photoData: s.photo_data || null,
              silhouetteIndex: Number(s.silhouette_index),
              createdAt: s.created_at,
            })),
          });
        } else if (isMineWriter) {
          doors.push({
            day,
            status: 'mine',
            senderName: displaySender,
            isAnonymous: Boolean(note.is_anonymous),
            message: note.message,
            doorStyle,
            hasPhoto,
            photoData: note.photo_data || null,
            silhouetteIndex: Number(note.silhouette_index),
            createdAt: note.created_at,
            isMineWriter: true,
            opensOn,
            sharedCount: dayShared.length,
          });
        } else {
          doors.push({
            day,
            status: 'locked',
            senderName: displaySender,
            doorStyle,
            hasPhoto,
            silhouetteIndex: Number(note.silhouette_index),
            opensOn,
            sharedCount: dayShared.length,
          });
        }
      }

      const localDate = formatLocalDate(getLocalDateParts(calendar.timezone, now));

      return jsonResponse(
        {
          shareId: calendar.share_id,
          formattedCode: formatShareCode(calendar.share_id),
          displayName: calendar.display_name,
          year: Number(calendar.year),
          timezone: calendar.timezone,
          theme: calendar.theme,
          isGolden: Boolean(calendar.is_golden),
          goldenGiftedBy: calendar.golden_gifted_by || null,
          status: calendar.status,
          role,
          hadOwnerCookie,
          linkedToAccount,
          signedIn: Boolean(member),
          canAcceptNotes,
          litCount,
          writerDoorCount,
          maxDoorsPerWriter: MAX_DOORS_PER_WRITER,
          localDate,
          doors,
        },
        200,
      );
    }

    if (method === 'PATCH') {
      if (!isValidShareCode(shareId)) {
        return jsonResponse({ error: 'INVALID_CODE_FORMAT' }, 400);
      }
      const body = await readJsonBody(request);
      if (!body) return jsonResponse({ error: 'INVALID_JSON' }, 400);

      const calendar = await db
        .prepare('SELECT id, display_name, theme, timezone, status, owner_member_id FROM calendars WHERE share_id = ?')
        .bind(shareId)
        .first();
      if (!calendar) return jsonResponse({ error: 'NOT_FOUND' }, 404);
      if (calendar.status === CALENDAR_STATUS.DELETED) {
        return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
      }

      const cookies = parseCookies(request);
      const ownerToken = cookies[OWNER_COOKIE_NAME];
      const member = await getMember();
      const isOwner =
        (await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso)) ||
        Boolean(member && calendar.owner_member_id && calendar.owner_member_id === member.id);
      if (!isOwner) {
        return jsonResponse({ error: 'OWNER_SESSION_REQUIRED' }, 401);
      }

      let nextName = calendar.display_name;
      if (body.displayName !== undefined) {
        const trimmed = typeof body.displayName === 'string' ? body.displayName.trim() : '';
        if (trimmed.length < 1 || trimmed.length > MAX_DISPLAY_NAME) {
          return jsonResponse({ error: 'INVALID_DISPLAY_NAME' }, 400);
        }
        nextName = trimmed;
      }

      let nextTheme = calendar.theme;
      if (body.theme !== undefined) {
        const candidate = String(body.theme);
        if (!THEMES.includes(candidate)) {
          return jsonResponse({ error: 'INVALID_THEME' }, 400);
        }
        nextTheme = candidate;
      }

      let nextTimezone = calendar.timezone;
      if (body.timezone !== undefined) {
        const tz = typeof body.timezone === 'string' ? body.timezone.trim() : '';
        if (!isValidTimeZone(tz)) {
          return jsonResponse({ error: 'INVALID_TIMEZONE' }, 400);
        }
        nextTimezone = tz;
      }

      await db
        .prepare('UPDATE calendars SET display_name = ?, theme = ?, timezone = ?, updated_at = ? WHERE id = ?')
        .bind(nextName, nextTheme, nextTimezone, nowIso, calendar.id)
        .run();

      return jsonResponse(
        { ok: true, displayName: nextName, theme: nextTheme, timezone: nextTimezone },
        200,
      );
    }

    if (method === 'DELETE') {
      if (!isValidShareCode(shareId)) {
        return jsonResponse({ error: 'INVALID_CODE_FORMAT' }, 400);
      }

      const calendar = await db
        .prepare('SELECT id, status, owner_member_id FROM calendars WHERE share_id = ?')
        .bind(shareId)
        .first();

      if (!calendar) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      if (calendar.status === CALENDAR_STATUS.DELETED) {
        return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
      }

      const cookies = parseCookies(request);
      const ownerToken = cookies[OWNER_COOKIE_NAME];
      const member = await getMember();
      const isOwner =
        (await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso)) ||
        Boolean(member && calendar.owner_member_id && calendar.owner_member_id === member.id);
      if (!isOwner) {
        return jsonResponse({ error: 'OWNER_SESSION_REQUIRED' }, 401);
      }

      // Soft delete (30-day recycle bin retention)
      await db
        .prepare('UPDATE calendars SET status = ?, deleted_at = ?, updated_at = ? WHERE id = ?')
        .bind(CALENDAR_STATUS.DELETED, nowIso, nowIso, calendar.id)
        .run();

      return jsonResponse({ ok: true, recycleBinDays: 30 }, 200);
    }
  }

  return jsonResponse({ error: 'NOT_FOUND' }, 404);
}
