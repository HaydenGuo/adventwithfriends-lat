import {
  ALLOWED_EVENTS,
  CALENDAR_STATUS,
  DEFAULT_THEME,
  MAX_DISPLAY_NAME,
  MAX_DOORS,
  MAX_DOORS_PER_WRITER,
  MAX_MESSAGE_LENGTH,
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
  serializeCookie,
  sha256Hex,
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
               status, recovery_hash, recovery_salt, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      },
      201,
      [ownerCookie],
    );
  }

  // GET /api/my-calendars
  if (pathname === '/api/my-calendars' && method === 'GET') {
    const cookies = parseCookies(request);
    const ownerToken = cookies[OWNER_COOKIE_NAME];
    if (!ownerToken) {
      return jsonResponse({ calendars: [] }, 200);
    }
    const ownerHash = await sha256Hex(ownerToken);
    const { results } = await db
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
         FROM owner_sessions os
         JOIN calendars c ON c.id = os.calendar_id
         WHERE os.session_token_hash = ?
           AND os.expires_at > ?
           AND c.status != ?
         ORDER BY c.created_at DESC`,
      )
      .bind(ownerHash, nowIso, CALENDAR_STATUS.DELETED)
      .all();

    const calendars = results.map((row) => ({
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

    return jsonResponse({ calendars }, 200);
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

    return jsonResponse({ ok: true, shareId: calendar.share_id }, 200, [ownerCookie]);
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

      const senderName = typeof body.senderName === 'string' ? body.senderName.trim() : '';
      if (senderName.length < 1 || senderName.length > MAX_SENDER_NAME) {
        return jsonResponse({ error: 'INVALID_SENDER_NAME' }, 400);
      }

      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (message.length < 1 || message.length > MAX_MESSAGE_LENGTH) {
        return jsonResponse({ error: 'INVALID_MESSAGE' }, 400);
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

      const countRow = await db
        .prepare(
          'SELECT COUNT(*) AS cnt FROM door_notes WHERE calendar_id = ? AND writer_token_hash = ?',
        )
        .bind(calendar.id, writerTokenHash)
        .first();

      if (Number(countRow?.cnt ?? 0) >= MAX_DOORS_PER_WRITER) {
        return jsonResponse({ error: 'WRITER_LIMIT_REACHED' }, 429);
      }

      const silhouetteIndex = cryptoRandomInt(0, 6);

      try {
        await db
          .prepare(
            `INSERT INTO door_notes (
               id, calendar_id, day, sender_name, message,
               writer_token_hash, silhouette_index, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            uuid(),
            calendar.id,
            day,
            senderName,
            message,
            writerTokenHash,
            silhouetteIndex,
            nowIso,
          )
          .run();
      } catch (err) {
        if (!isUniqueConstraintError(err)) throw err;
        const { results: takenRows } = await db
          .prepare('SELECT day FROM door_notes WHERE calendar_id = ?')
          .bind(calendar.id)
          .all();
        const takenSet = new Set(takenRows.map((row) => Number(row.day)));
        const emptyDays = [];
        for (let d = 1; d <= MAX_DOORS; d++) {
          if (!takenSet.has(d)) emptyDays.push(d);
        }
        return jsonResponse({ error: 'DOOR_TAKEN', emptyDays }, 409);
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
          status: 'mine',
          unlockedForOwner: isDoorUnlocked(calendar.year, day, calendar.timezone, now),
        },
        201,
        [writerCookie],
      );
    }

    if (method === 'DELETE') {
      const calendar = await db
        .prepare('SELECT id, status FROM calendars WHERE share_id = ?')
        .bind(shareId)
        .first();

      if (!calendar) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      if (calendar.status === CALENDAR_STATUS.DELETED) {
        return jsonResponse({ error: 'CALENDAR_DELETED' }, 410);
      }

      const note = await db
        .prepare('SELECT id, writer_token_hash FROM door_notes WHERE calendar_id = ? AND day = ?')
        .bind(calendar.id, day)
        .first();

      if (!note) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }

      const cookies = parseCookies(request);
      const ownerToken = cookies[OWNER_COOKIE_NAME];
      const writerToken = cookies[WRITER_COOKIE_NAME];

      const isOwner = await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso);
      const writerHash = writerToken ? await sha256Hex(writerToken) : '';
      const isWriter = Boolean(
        writerHash && note.writer_token_hash && writerHash === note.writer_token_hash,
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
          'SELECT id, share_id, display_name, year, timezone, theme, status FROM calendars WHERE share_id = ?',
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
      const isOwner = await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso);
      const role = isOwner ? 'owner' : 'visitor';

      const writerToken = cookies[WRITER_COOKIE_NAME] || '';
      const writerHash = writerToken ? await sha256Hex(writerToken) : '';

      const { results: noteRows } = await db
        .prepare(
          `SELECT day, sender_name, message, writer_token_hash, silhouette_index, created_at
           FROM door_notes
           WHERE calendar_id = ?
           ORDER BY day ASC`,
        )
        .bind(calendar.id)
        .all();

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
          writerHash && note.writer_token_hash && note.writer_token_hash === writerHash,
        );
        if (isMineWriter) {
          writerDoorCount++;
        }

        const opensOn = `${calendar.year}-12-${String(day).padStart(2, '0')}`;

        if (role === 'owner' && unlocked) {
          doors.push({
            day,
            status: 'unlocked',
            senderName: note.sender_name,
            message: note.message,
            silhouetteIndex: Number(note.silhouette_index),
            createdAt: note.created_at,
            isMineWriter,
          });
        } else if (isMineWriter) {
          doors.push({
            day,
            status: 'mine',
            senderName: note.sender_name,
            message: note.message,
            silhouetteIndex: Number(note.silhouette_index),
            createdAt: note.created_at,
            isMineWriter: true,
            opensOn,
          });
        } else {
          doors.push({
            day,
            status: 'locked',
            senderName: note.sender_name,
            silhouetteIndex: Number(note.silhouette_index),
            opensOn,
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
          status: calendar.status,
          role,
          hadOwnerCookie,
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

    if (method === 'DELETE') {
      if (!isValidShareCode(shareId)) {
        return jsonResponse({ error: 'INVALID_CODE_FORMAT' }, 400);
      }

      const calendar = await db
        .prepare('SELECT id, status FROM calendars WHERE share_id = ?')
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
      const isOwner = await hasValidOwnerSession(db, calendar.id, ownerToken, nowIso);
      if (!isOwner) {
        return jsonResponse({ error: 'OWNER_SESSION_REQUIRED' }, 401);
      }

      await db.batch([
        db
          .prepare('UPDATE calendars SET status = ? WHERE id = ?')
          .bind(CALENDAR_STATUS.DELETED, calendar.id),
        db.prepare('DELETE FROM door_notes WHERE calendar_id = ?').bind(calendar.id),
      ]);

      return jsonResponse({ ok: true }, 200);
    }
  }

  return jsonResponse({ error: 'NOT_FOUND' }, 404);
}
