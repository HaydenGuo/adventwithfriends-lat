import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { handleRequest as handleGatewayRequest } from '../src/gefeisites-gateway.mjs';
import { handleApiRequest } from '../src/server/api.mjs';
import { createSqliteAdapter } from '../src/server/db.mjs';
import { isValidShareCode } from '../src/server/id.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const migrationSql =
  fs.readFileSync(path.join(root, 'migrations', '0001_init.sql'), 'utf8') +
  '\n' +
  fs.readFileSync(path.join(root, 'migrations', '0002_member_accounts.sql'), 'utf8') +
  '\n' +
  fs.readFileSync(path.join(root, 'migrations', '0003_paid_and_viral_features.sql'), 'utf8');

function createTestDb() {
  return createSqliteAdapter(':memory:', migrationSql);
}

function getCookiePair(response, cookieName) {
  const list =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [];
  for (const header of list) {
    const first = header.split(';')[0]?.trim() || '';
    if (first.startsWith(`${cookieName}=`)) {
      return first;
    }
  }
  return '';
}

async function apiCall(
  db,
  {
    method = 'GET',
    route = '/api/my-calendars',
    body,
    cookies = [],
    ip = '203.0.113.10',
    now = new Date('2026-12-01T12:00:00Z'),
    origin = 'https://adventwithfriends.lat',
    member = null,
    envExtra = {},
  } = {},
) {
  const headers = new Headers({
    'cf-connecting-ip': ip,
  });
  if (cookies.length > 0) {
    headers.set('cookie', cookies.filter(Boolean).join('; '));
  }
  let payload;
  if (body !== undefined) {
    headers.set('content-type', 'application/json');
    payload = JSON.stringify(body);
  }
  const req = new Request(`${origin}${route}`, {
    method,
    headers,
    body: payload,
  });
  const opts = { now };
  if (member !== null) {
    opts.resolveMember = () => member;
  }
  const res = await handleApiRequest(req, { DB: db, ...envExtra }, opts);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const data = await res.json();
  return { res, data };
}

test('1. Calendar creation, validation, and /api/my-calendars listing', async () => {
  const db = createTestDb();
  try {
    // Validation errors
    const badName = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: '   ', theme: 'brick', timezone: 'UTC' },
    });
    assert.equal(badName.res.status, 400);
    assert.equal(badName.data.error, 'INVALID_DISPLAY_NAME');

    const badTheme = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Mina', theme: 'neon', timezone: 'UTC' },
    });
    assert.equal(badTheme.res.status, 400);
    assert.equal(badTheme.data.error, 'INVALID_THEME');

    const badTz = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Mina', theme: 'pine', timezone: 'Mars/Olympus' },
    });
    assert.equal(badTz.res.status, 400);
    assert.equal(badTz.data.error, 'INVALID_TIMEZONE');

    // Empty my-calendars without cookie
    const emptyMine = await apiCall(db, { route: '/api/my-calendars' });
    assert.equal(emptyMine.res.status, 200);
    assert.deepEqual(emptyMine.data.calendars, []);

    // Create first calendar
    const c1 = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: {
        displayName: '  Mina & Friends  ',
        theme: 'pine',
        timezone: 'America/New_York',
      },
      now: new Date('2026-11-28T10:00:00Z'),
    });
    assert.equal(c1.res.status, 201);
    assert.equal(isValidShareCode(c1.data.shareId), true);
    assert.equal(c1.data.shareUrl, `/calendar?t=${c1.data.shareId}`);
    assert.equal(c1.data.displayName, 'Mina & Friends');
    assert.equal(c1.data.theme, 'pine');
    assert.equal(c1.data.timezone, 'America/New_York');
    assert.equal(c1.data.year, 2026);
    assert.match(c1.data.recoveryCode, /^[A-Z]+-[A-Z]+-\d{4}$/);

    const ownerCookie = getCookiePair(c1.res, 'awf_owner');
    assert.ok(ownerCookie.startsWith('awf_owner='));

    // Create second calendar reusing same owner cookie
    const c2 = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: {
        displayName: 'Book Club',
        timezone: 'UTC',
      },
      cookies: [ownerCookie],
      now: new Date('2026-11-29T10:00:00Z'),
    });
    assert.equal(c2.res.status, 201);
    assert.equal(c2.data.theme, 'brick'); // default theme

    const mine = await apiCall(db, {
      route: '/api/my-calendars',
      cookies: [ownerCookie],
      now: new Date('2026-12-01T10:00:00Z'),
    });
    assert.equal(mine.res.status, 200);
    assert.equal(mine.data.calendars.length, 2);
    assert.equal(mine.data.calendars[0].shareId, c2.data.shareId);
    assert.equal(mine.data.calendars[1].shareId, c1.data.shareId);
    assert.equal(mine.data.calendars[0].litCount, 0);
  } finally {
    db.close();
  }
});

test('2. Privacy stripping: locked doors never expose message to owner before unlock or random visitor anytime', async () => {
  const db = createTestDb();
  try {
    const created = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Elena', theme: 'frost', timezone: 'UTC' },
      now: new Date('2026-12-01T12:00:00Z'),
    });
    const ownerCookie = getCookiePair(created.res, 'awf_owner');
    const shareId = created.data.shareId;

    // Friend fills door 5
    const fill = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/5`,
      body: { senderName: 'Sam', message: 'Secret birthday tea voucher!' },
      ip: '203.0.113.21',
      now: new Date('2026-12-01T13:00:00Z'),
    });
    assert.equal(fill.res.status, 201);
    assert.equal(fill.data.status, 'mine');
    assert.equal(fill.data.unlockedForOwner, false);
    const writerCookie = getCookiePair(fill.res, 'awf_writer');
    assert.ok(writerCookie.startsWith('awf_writer='));

    // Before Dec 5: Owner sees door 5 as locked with NO message key
    const ownerBefore = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      cookies: [ownerCookie],
      ip: '203.0.113.22',
      now: new Date('2026-12-04T23:59:00Z'),
    });
    assert.equal(ownerBefore.res.status, 200);
    assert.equal(ownerBefore.data.role, 'owner');
    assert.equal(ownerBefore.data.litCount, 1);
    const door5OwnerBefore = ownerBefore.data.doors[4];
    assert.equal(door5OwnerBefore.day, 5);
    assert.equal(door5OwnerBefore.status, 'locked');
    assert.equal(door5OwnerBefore.senderName, 'Sam');
    assert.equal(door5OwnerBefore.opensOn, '2026-12-05');
    assert.equal('message' in door5OwnerBefore, false);

    // Before Dec 5: Writer sees their own note as status='mine' WITH message
    const writerBefore = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      cookies: [writerCookie],
      ip: '203.0.113.23',
      now: new Date('2026-12-02T12:00:00Z'),
    });
    const door5Writer = writerBefore.data.doors[4];
    assert.equal(door5Writer.status, 'mine');
    assert.equal(door5Writer.message, 'Secret birthday tea voucher!');
    assert.equal(door5Writer.isMineWriter, true);

    // On Dec 5: Owner sees door 5 unlocked WITH message
    const ownerAfter = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      cookies: [ownerCookie],
      ip: '203.0.113.24',
      now: new Date('2026-12-05T00:01:00Z'),
    });
    const door5OwnerAfter = ownerAfter.data.doors[4];
    assert.equal(door5OwnerAfter.status, 'unlocked');
    assert.equal(door5OwnerAfter.message, 'Secret birthday tea voucher!');

    // On Dec 5: Random unauthenticated visitor STILL sees locked with NO message key
    const strangerAfter = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      ip: '203.0.113.25',
      now: new Date('2026-12-10T12:00:00Z'),
    });
    assert.equal(strangerAfter.data.role, 'visitor');
    const door5Stranger = strangerAfter.data.doors[4];
    assert.equal(door5Stranger.status, 'locked');
    assert.equal('message' in door5Stranger, false);
  } finally {
    db.close();
  }
});

test('3. Timezone boundaries: Pacific/Kiritimati vs Pacific/Honolulu unlock and late-fill Dec 24/25', async () => {
  const db = createTestDb();
  try {
    const kiritimati = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Kiritimati', timezone: 'Pacific/Kiritimati', year: 2026 },
      ip: '203.0.113.31',
      now: new Date('2026-11-25T00:00:00Z'),
    });
    const kCookie = getCookiePair(kiritimati.res, 'awf_owner');
    const kId = kiritimati.data.shareId;

    const honolulu = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Honolulu', timezone: 'Pacific/Honolulu', year: 2026 },
      ip: '203.0.113.32',
      now: new Date('2026-11-25T00:00:00Z'),
    });
    const hCookie = getCookiePair(honolulu.res, 'awf_owner');
    const hId = honolulu.data.shareId;

    // Fill day 1 in both
    await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${kId}/doors/1`,
      body: { senderName: 'A', message: 'Kiritimati Day 1' },
      ip: '203.0.113.33',
      now: new Date('2026-11-25T01:00:00Z'),
    });
    await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${hId}/doors/1`,
      body: { senderName: 'B', message: 'Honolulu Day 1' },
      ip: '203.0.113.34',
      now: new Date('2026-11-25T01:00:00Z'),
    });

    // At 2026-11-30T10:30:00Z:
    // Kiritimati (UTC+14) is 2026-12-01 00:30 -> Day 1 unlocked
    // Honolulu (UTC-10) is 2026-11-30 00:30 -> Day 1 still locked
    const boundaryDec1 = new Date('2026-11-30T10:30:00Z');
    const kView = await apiCall(db, {
      route: `/api/calendars/${kId}`,
      cookies: [kCookie],
      ip: '203.0.113.35',
      now: boundaryDec1,
    });
    assert.equal(kView.data.localDate, '2026-12-01');
    assert.equal(kView.data.doors[0].status, 'unlocked');
    assert.equal(kView.data.doors[0].message, 'Kiritimati Day 1');

    const hView = await apiCall(db, {
      route: `/api/calendars/${hId}`,
      cookies: [hCookie],
      ip: '203.0.113.36',
      now: boundaryDec1,
    });
    assert.equal(hView.data.localDate, '2026-11-30');
    assert.equal(hView.data.doors[0].status, 'locked');
    assert.equal('message' in hView.data.doors[0], false);

    // At 2026-12-25T00:30:00Z:
    // Honolulu (UTC-10) is 2026-12-24 14:30 -> late fill STILL OPEN
    // Kiritimati (UTC+14) is 2026-12-25 14:30 -> fill window CLOSED
    const boundaryDec25 = new Date('2026-12-25T00:30:00Z');
    const hFillLate = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${hId}/doors/24`,
      body: { senderName: 'Late Friend', message: 'Made it on Dec 24 local!' },
      ip: '203.0.113.37',
      now: boundaryDec25,
    });
    assert.equal(hFillLate.res.status, 201);

    const kFillLate = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${kId}/doors/24`,
      body: { senderName: 'Too Late', message: 'Past Dec 24 local' },
      ip: '203.0.113.38',
      now: boundaryDec25,
    });
    assert.equal(kFillLate.res.status, 403);
    assert.equal(kFillLate.data.error, 'FILLING_CLOSED');
  } finally {
    db.close();
  }
});

test('4. 409 door collision returns emptyDays excluding taken doors', async () => {
  const db = createTestDb();
  try {
    const created = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Collision Test', timezone: 'UTC' },
    });
    const shareId = created.data.shareId;

    const first = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/7`,
      body: { senderName: 'Alice', message: 'First on 7' },
      ip: '203.0.113.41',
    });
    assert.equal(first.res.status, 201);

    const second = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/7`,
      body: { senderName: 'Bob', message: 'Trying 7 too' },
      ip: '203.0.113.42',
    });
    assert.equal(second.res.status, 409);
    assert.equal(second.data.error, 'DOOR_TAKEN');
    assert.equal(second.data.emptyDays.length, 23);
    assert.equal(second.data.emptyDays.includes(7), false);
    assert.equal(second.data.emptyDays.includes(1), true);
    assert.equal(second.data.emptyDays.includes(24), true);
  } finally {
    db.close();
  }
});

test('5. Enforces 3-door limit per writer cookie while allowing other writers', async () => {
  const db = createTestDb();
  try {
    const created = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Writer Limit', timezone: 'UTC' },
    });
    const shareId = created.data.shareId;

    let writerCookie = '';
    for (const day of [1, 2, 3]) {
      const res = await apiCall(db, {
        method: 'POST',
        route: `/api/calendars/${shareId}/doors/${day}`,
        body: { senderName: 'Prolific Friend', message: `Note ${day}` },
        cookies: writerCookie ? [writerCookie] : [],
        ip: '203.0.113.51',
      });
      assert.equal(res.res.status, 201);
      if (!writerCookie) writerCookie = getCookiePair(res.res, 'awf_writer');
    }

    // 4th door by same writer fails with 429
    const fourth = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/4`,
      body: { senderName: 'Prolific Friend', message: 'Note 4' },
      cookies: [writerCookie],
      ip: '203.0.113.51',
    });
    assert.equal(fourth.res.status, 429);
    assert.equal(fourth.data.error, 'WRITER_LIMIT_REACHED');

    // Different writer can fill door 4
    const otherWriter = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/4`,
      body: { senderName: 'Second Friend', message: 'Other writer note 4' },
      ip: '203.0.113.52',
    });
    assert.equal(otherWriter.res.status, 201);
  } finally {
    db.close();
  }
});

test('6. /api/recover restores owner session, handles expired cookie hint, and enforces 429 rate limit', async () => {
  const db = createTestDb();
  try {
    const created = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Recoverable', timezone: 'UTC' },
    });
    const shareId = created.data.shareId;
    const formattedCode = created.data.formattedCode;
    const recoveryCode = created.data.recoveryCode;

    // Expired/stale owner cookie triggers hadOwnerCookie: true, role: 'visitor'
    const staleView = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      cookies: ['awf_owner=stale_invalid_token_123456'],
      ip: '203.0.113.60',
    });
    assert.equal(staleView.res.status, 200);
    assert.equal(staleView.data.role, 'visitor');
    assert.equal(staleView.data.hadOwnerCookie, true);

    // Recover using lowercase spaced code and formatted share code
    const relaxedRecovery = recoveryCode.toLowerCase().replace(/-/g, ' ');
    const recovered = await apiCall(db, {
      method: 'POST',
      route: '/api/recover',
      body: { shareId: formattedCode.toLowerCase(), recoveryCode: relaxedRecovery },
      ip: '203.0.113.61',
    });
    assert.equal(recovered.res.status, 200);
    assert.equal(recovered.data.ok, true);
    assert.equal(recovered.data.shareId, shareId);
    const recoveredCookie = getCookiePair(recovered.res, 'awf_owner');
    assert.ok(recoveredCookie.startsWith('awf_owner='));

    // Restored session now grants owner role
    const restoredView = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      cookies: [recoveredCookie],
      ip: '203.0.113.61',
    });
    assert.equal(restoredView.data.role, 'owner');

    // Invalid attempts + rate limit (5 per 15 min)
    for (let i = 0; i < 5; i++) {
      const bad = await apiCall(db, {
        method: 'POST',
        route: '/api/recover',
        body: { shareId, recoveryCode: 'WRONG-CODE-0000' },
        ip: '203.0.113.62',
      });
      assert.equal(bad.res.status, 401);
      assert.equal(bad.data.error, 'INVALID_CREDENTIALS');
    }

    const rateLimited = await apiCall(db, {
      method: 'POST',
      route: '/api/recover',
      body: { shareId, recoveryCode },
      ip: '203.0.113.62',
    });
    assert.equal(rateLimited.res.status, 429);
    assert.equal(rateLimited.data.error, 'TOO_MANY_ATTEMPTS');
  } finally {
    db.close();
  }
});

test('7. Delete door note (writer & owner permissions) and delete calendar -> 410', async () => {
  const db = createTestDb();
  try {
    const created = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Delete Flow', timezone: 'UTC' },
    });
    const ownerCookie = getCookiePair(created.res, 'awf_owner');
    const shareId = created.data.shareId;

    const fill1 = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/2`,
      body: { senderName: 'Writer A', message: 'Note on 2' },
      ip: '203.0.113.71',
    });
    const writerACookie = getCookiePair(fill1.res, 'awf_writer');

    await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/3`,
      body: { senderName: 'Writer B', message: 'Note on 3' },
      ip: '203.0.113.72',
    });

    // Stranger cannot delete door 2
    const strangerDel = await apiCall(db, {
      method: 'DELETE',
      route: `/api/calendars/${shareId}/doors/2`,
      ip: '203.0.113.73',
    });
    assert.equal(strangerDel.res.status, 403);
    assert.equal(strangerDel.data.error, 'FORBIDDEN');

    // Writer A deletes own door 2
    const writerDel = await apiCall(db, {
      method: 'DELETE',
      route: `/api/calendars/${shareId}/doors/2`,
      cookies: [writerACookie],
      ip: '203.0.113.71',
    });
    assert.equal(writerDel.res.status, 200);
    assert.equal(writerDel.data.ok, true);

    // Owner deletes door 3
    const ownerDelNote = await apiCall(db, {
      method: 'DELETE',
      route: `/api/calendars/${shareId}/doors/3`,
      cookies: [ownerCookie],
      ip: '203.0.113.70',
    });
    assert.equal(ownerDelNote.res.status, 200);

    // Stranger cannot delete calendar
    const strangerDelCal = await apiCall(db, {
      method: 'DELETE',
      route: `/api/calendars/${shareId}`,
      ip: '203.0.113.74',
    });
    assert.equal(strangerDelCal.res.status, 401);
    assert.equal(strangerDelCal.data.error, 'OWNER_SESSION_REQUIRED');

    // Owner deletes calendar
    const ownerDelCal = await apiCall(db, {
      method: 'DELETE',
      route: `/api/calendars/${shareId}`,
      cookies: [ownerCookie],
      ip: '203.0.113.70',
    });
    assert.equal(ownerDelCal.res.status, 200);
    assert.equal(ownerDelCal.data.ok, true);

    // Subsequent GET returns 410 CALENDAR_DELETED
    const afterDelete = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      cookies: [ownerCookie],
      ip: '203.0.113.70',
    });
    assert.equal(afterDelete.res.status, 410);
    assert.equal(afterDelete.data.error, 'CALENDAR_DELETED');

    // Deleted calendar is excluded from /api/my-calendars
    const mine = await apiCall(db, {
      route: '/api/my-calendars',
      cookies: [ownerCookie],
    });
    assert.equal(mine.data.calendars.length, 0);
  } finally {
    db.close();
  }
});

test('8. /api/events strips sensitive fields and rejects unknown event names', async () => {
  const db = createTestDb();
  try {
    const badEvent = await apiCall(db, {
      method: 'POST',
      route: '/api/events',
      body: { event: 'arbitrary_event', props: { theme: 'brick' } },
    });
    assert.equal(badEvent.res.status, 400);
    assert.equal(badEvent.data.error, 'INVALID_EVENT');

    const goodEvent = await apiCall(db, {
      method: 'POST',
      route: '/api/events',
      body: {
        event: 'door_filled',
        props: {
          theme: 'pine',
          entry_source: 'hero',
          share_channel: 'copy_link',
          day: 12,
          used_idea_drawer: true,
          message: 'SHOULD BE STRIPPED',
          senderName: 'SHOULD BE STRIPPED',
          recoveryCode: 'SHOULD BE STRIPPED',
          nestedObject: { bad: 1 },
        },
      },
    });
    assert.equal(goodEvent.res.status, 202);
    assert.equal(goodEvent.data.ok, true);

    const row = await db
      .prepare('SELECT event_name, props_json FROM funnel_events ORDER BY id DESC LIMIT 1')
      .first();
    assert.equal(row.event_name, 'door_filled');
    const savedProps = JSON.parse(row.props_json);
    assert.deepEqual(savedProps, {
      theme: 'pine',
      entry_source: 'hero',
      share_channel: 'copy_link',
      day: 12,
      used_idea_drawer: true,
    });
  } finally {
    db.close();
  }
});

test('9. Gateway routes /api/*, blocks internal CMS paths, and forwards pages with headers', async () => {
  const db = createTestDb();
  try {
    const fakeEnv = {
      DB: db,
      SITE_HOST: 'adventwithfriends.lat',
      ENGINE_HOST: 'gefeisites.lonelyelec.workers.dev',
      PREVIEW_SITE_ID: 's_test123',
      SOURCE_SHA: 'deadbeef',
      STAGING: 'false',
      RUNTIME: {
        pages: ['/', '/calendar', '/help'],
        files: {
          '/assets/app.js': { type: 'application/javascript; charset=utf-8' },
        },
        resourceRedirects: {},
      },
      ASSETS: {
        async fetch() {
          return new Response('console.log("ok");', { status: 200 });
        },
      },
      ENGINE: {
        async fetch(req) {
          return new Response(`engine:${new URL(req.url).pathname}`, {
            status: 200,
            headers: { 'content-type': 'text/html; charset=utf-8' },
          });
        },
      },
    };

    // Blocked internal CMS paths
    for (const blocked of ['/admin', '/mcp', '/agent', '/hooks', '/pay', '/_gfc']) {
      const res = await handleGatewayRequest(
        new Request(`https://adventwithfriends.lat${blocked}`),
        fakeEnv,
      );
      assert.equal(res.status, 404, `Expected 404 for ${blocked}`);
    }

    // /api/* routed to handleApiRequest
    const apiRes = await handleGatewayRequest(
      new Request('https://adventwithfriends.lat/api/my-calendars'),
      fakeEnv,
    );
    assert.equal(apiRes.status, 200);
    assert.equal(apiRes.headers.get('cache-control'), 'no-store');
    assert.equal(apiRes.headers.get('x-content-type-options'), 'nosniff');

    // Static asset served from ASSETS with CORP + ACAO
    const assetRes = await handleGatewayRequest(
      new Request('https://adventwithfriends.lat/assets/app.js'),
      fakeEnv,
    );
    assert.equal(assetRes.status, 200);
    assert.equal(assetRes.headers.get('cross-origin-resource-policy'), 'cross-origin');
    assert.equal(assetRes.headers.get('access-control-allow-origin'), '*');

    // Preview forwarded to ENGINE with noindex + no-store
    const previewRes = await handleGatewayRequest(
      new Request(
        `https://adventwithfriends.lat/_preview/s_test123~123456.${'a'.repeat(64)}/help`,
      ),
      fakeEnv,
    );
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal(previewRes.headers.get('cache-control'), 'no-store');

    // Regular page forwarded to ENGINE
    const pageRes = await handleGatewayRequest(
      new Request('https://adventwithfriends.lat/calendar?t=ABC'),
      fakeEnv,
    );
    assert.equal(pageRes.status, 200);
    assert.equal(pageRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(
      pageRes.headers.get('referrer-policy'),
      'strict-origin-when-cross-origin',
    );
    assert.equal(await pageRes.text(), 'engine:/calendar');
  } finally {
    db.close();
  }
});

test('10. Google account post-login lifecycle: sync, cross-device owner/writer, edit before unlock, recovery link, logout cleanup', async () => {
  const db = createTestDb();
  const alice = { id: 'g_alice_001', name: 'Alice Chen', email: 'alice@example.com' };
  const bob = { id: 'g_bob_002', name: 'Bob Wu', email: 'bob@example.com' };
  try {
    // Unauthenticated sync & summary reject with 401
    const unauthSync = await apiCall(db, { method: 'POST', route: '/api/account/sync' });
    assert.equal(unauthSync.res.status, 401);
    const unauthSummary = await apiCall(db, { route: '/api/account/summary' });
    assert.equal(unauthSummary.res.status, 401);

    // 1) Alice creates a calendar anonymously first
    const anonCal = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Alice', theme: 'pine', timezone: 'UTC', year: 2026 },
      now: new Date('2026-12-01T10:00:00Z'),
    });
    assert.equal(anonCal.res.status, 201);
    assert.equal(anonCal.data.linkedToAccount, false);
    const aliceOwnerCookie = getCookiePair(anonCal.res, 'awf_owner');
    const shareId = anonCal.data.shareId;

    // 2) Bob creates another calendar (which Alice will write a note in anonymously)
    const bobCal = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Bob', theme: 'frost', timezone: 'UTC', year: 2026 },
      ip: '203.0.113.81',
      member: bob,
      now: new Date('2026-12-01T10:05:00Z'),
    });
    assert.equal(bobCal.res.status, 201);
    assert.equal(bobCal.data.linkedToAccount, true);
    const bobShareId = bobCal.data.shareId;

    // Alice writes a note on Bob's door 10 anonymously before signing in
    const anonNote = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${bobShareId}/doors/10`,
      body: { senderName: 'Alice', message: 'Original draft note before login!' },
      ip: '203.0.113.82',
      now: new Date('2026-12-01T11:00:00Z'),
    });
    assert.equal(anonNote.res.status, 201);
    const aliceWriterCookie = getCookiePair(anonNote.res, 'awf_writer');

    // 3) Alice signs in with Google and calls POST /api/account/sync
    const syncRes = await apiCall(db, {
      method: 'POST',
      route: '/api/account/sync',
      cookies: [aliceOwnerCookie, aliceWriterCookie],
      member: alice,
      now: new Date('2026-12-01T12:00:00Z'),
    });
    assert.equal(syncRes.res.status, 200);
    assert.equal(syncRes.data.claimedCalendars, 1);
    assert.equal(syncRes.data.claimedNotes, 1);

    // Calling sync again is idempotent (0 new claims)
    const syncAgain = await apiCall(db, {
      method: 'POST',
      route: '/api/account/sync',
      cookies: [aliceOwnerCookie, aliceWriterCookie],
      member: alice,
      now: new Date('2026-12-01T12:01:00Z'),
    });
    assert.equal(syncAgain.data.claimedCalendars, 0);
    assert.equal(syncAgain.data.claimedNotes, 0);

    // 4) Cross-device access: Alice on a brand-new device (NO awf_owner / awf_writer cookies)
    const crossDeviceCal = await apiCall(db, {
      route: `/api/calendars/${shareId}`,
      member: alice,
      ip: '203.0.113.83',
      now: new Date('2026-12-02T12:00:00Z'),
    });
    assert.equal(crossDeviceCal.res.status, 200);
    assert.equal(crossDeviceCal.data.role, 'owner');
    assert.equal(crossDeviceCal.data.linkedToAccount, true);

    const crossDeviceMyCals = await apiCall(db, {
      route: '/api/my-calendars',
      member: alice,
      now: new Date('2026-12-02T12:00:00Z'),
    });
    assert.equal(crossDeviceMyCals.res.status, 200);
    assert.equal(crossDeviceMyCals.data.synced, true);
    assert.equal(crossDeviceMyCals.data.calendars.length, 1);
    assert.equal(crossDeviceMyCals.data.calendars[0].shareId, shareId);

    // 5) Account summary lists Alice's house and Alice's note on Bob's house
    const summary = await apiCall(db, {
      route: '/api/account/summary',
      member: alice,
      now: new Date('2026-12-02T12:00:00Z'),
    });
    assert.equal(summary.res.status, 200);
    assert.equal(summary.data.calendars.length, 1);
    assert.equal(summary.data.notes.length, 1);
    assert.equal(summary.data.notes[0].shareId, bobShareId);
    assert.equal(summary.data.notes[0].day, 10);
    assert.equal(summary.data.notes[0].canEdit, true);

    // 6) Alice edits her sealed note from another device (no writer cookie needed)
    const editOk = await apiCall(db, {
      method: 'PATCH',
      route: `/api/calendars/${bobShareId}/doors/10`,
      body: { senderName: 'Alice C.', message: 'Updated warmer note before Dec 10!' },
      member: alice,
      ip: '203.0.113.84',
      now: new Date('2026-12-05T12:00:00Z'),
    });
    assert.equal(editOk.res.status, 200);
    assert.equal(editOk.data.message, 'Updated warmer note before Dec 10!');

    // Bob cannot edit Alice's note
    const editForbidden = await apiCall(db, {
      method: 'PATCH',
      route: `/api/calendars/${bobShareId}/doors/10`,
      body: { senderName: 'Bob', message: 'Hijack attempt' },
      member: bob,
      ip: '203.0.113.85',
      now: new Date('2026-12-05T12:00:00Z'),
    });
    assert.equal(editForbidden.res.status, 403);

    // Once Dec 10 arrives, Alice can no longer edit the unlocked note
    const editAfterUnlock = await apiCall(db, {
      method: 'PATCH',
      route: `/api/calendars/${bobShareId}/doors/10`,
      body: { senderName: 'Alice C.', message: 'Too late edit' },
      member: alice,
      ip: '203.0.113.86',
      now: new Date('2026-12-10T01:00:00Z'),
    });
    assert.equal(editAfterUnlock.res.status, 403);
    assert.equal(editAfterUnlock.data.error, 'DOOR_ALREADY_UNLOCKED');

    // 7) Recovering another anonymous calendar while signed in links it to Alice's account
    const extraAnon = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Old Device House', theme: 'brick', timezone: 'UTC', year: 2026 },
      ip: '203.0.113.87',
      now: new Date('2026-12-01T09:00:00Z'),
    });
    const recoverLink = await apiCall(db, {
      method: 'POST',
      route: '/api/recover',
      body: {
        shareId: extraAnon.data.shareId,
        recoveryCode: extraAnon.data.recoveryCode,
      },
      member: alice,
      ip: '203.0.113.88',
      now: new Date('2026-12-02T12:00:00Z'),
    });
    assert.equal(recoverLink.res.status, 200);
    assert.equal(recoverLink.data.linkedToAccount, true);

    const summaryAfterRecover = await apiCall(db, {
      route: '/api/account/summary',
      member: alice,
      now: new Date('2026-12-02T12:05:00Z'),
    });
    assert.equal(summaryAfterRecover.data.calendars.length, 2);

    // 8) Server-side ENGINE /_auth/me verification works when cookie is forwarded
    const engineVerified = await apiCall(db, {
      route: '/api/my-calendars',
      cookies: ['gf_session=valid_token'],
      envExtra: {
        SITE_HOST: 'adventwithfriends.lat',
        ENGINE: {
          async fetch(req) {
            assert.equal(new URL(req.url).pathname, '/_auth/me');
            assert.equal(req.headers.get('cookie'), 'gf_session=valid_token');
            return new Response(
              JSON.stringify({ logged_in: true, member: alice }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          },
        },
      },
    });
    assert.equal(engineVerified.res.status, 200);
    assert.equal(engineVerified.data.synced, true);
    assert.equal(engineVerified.data.calendars.length, 2);

    // 9) Logout cleanup clears awf_owner and awf_writer cookies
    const logoutRes = await apiCall(db, {
      method: 'POST',
      route: '/api/account/logout-cleanup',
      cookies: [aliceOwnerCookie, aliceWriterCookie],
    });
    assert.equal(logoutRes.res.status, 200);
    const setCookies = logoutRes.res.headers.getSetCookie();
    assert.ok(setCookies.some((c) => c.startsWith('awf_owner=;') && c.includes('Max-Age=0')));
    assert.ok(setCookies.some((c) => c.startsWith('awf_writer=;') && c.includes('Max-Age=0')));
  } finally {
    db.close();
  }
});

test('11. Phase 1 & 2: edit house, 6 themes, anonymous, profanity, paid photo/styles, shared door, golden & peek', async () => {
  const db = createTestDb();
  const samplePhoto = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';
  const engineMock = {
    SITE_HOST: 'adventwithfriends.lat',
    ENGINE: {
      async fetch(req) {
        const u = new URL(req.url);
        if (u.pathname === '/_auth/me') {
          return new Response(
            JSON.stringify({ logged_in: true, member: { id: 'm_pro', name: 'Pro User', email: 'pro@example.com' } }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        if (u.pathname === '/_auth/credits/unlocked') {
          const keys = (u.searchParams.get('keys') || '').split(',').filter(Boolean);
          const out = {};
          for (const k of keys) {
            if (k.startsWith('valid:')) out[k] = { amount: 25, at: Date.now() };
          }
          return new Response(JSON.stringify(out), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        return new Response('{}', { status: 404 });
      },
    },
  };

  try {
    // 1) Create with new theme 'aurora'
    const created = await apiCall(db, {
      method: 'POST',
      route: '/api/calendars',
      body: { displayName: 'Elena', theme: 'aurora', timezone: 'UTC' },
    });
    assert.equal(created.res.status, 201);
    const shareId = created.data.shareId;
    const ownerCookie = getCookiePair(created.res, 'awf_owner');

    // 2) Edit calendar post-creation
    const edited = await apiCall(db, {
      method: 'PATCH',
      route: `/api/calendars/${shareId}`,
      cookies: [ownerCookie],
      body: { displayName: 'Elena Star', theme: 'royal', timezone: 'America/New_York' },
    });
    assert.equal(edited.res.status, 200);
    assert.equal(edited.data.theme, 'royal');
    assert.equal(edited.data.displayName, 'Elena Star');

    // 3) Paid photo + style rejected with 402 when no creditKey
    const unpaid = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/5`,
      body: { senderName: 'Bob', message: 'What a shit day turned great!', doorStyle: 'gold', photoData: samplePhoto },
    });
    assert.equal(unpaid.res.status, 402);
    assert.equal(unpaid.data.requiredCredits, 10);

    // 4) Paid photo + style + anonymous + profanity mask succeeds with valid creditKey
    const paid = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/5`,
      cookies: ['gf_session=ok'],
      envExtra: engineMock,
      body: {
        isAnonymous: true,
        message: 'What a shit day turned great!',
        doorStyle: 'gold',
        photoData: samplePhoto,
        creditKey: 'valid:door5',
      },
    });
    assert.equal(paid.res.status, 201);
    assert.equal(paid.data.hasPhoto, true);

    // 5) Second friend shares same door #5 using paid style
    const shared = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/5`,
      cookies: ['gf_session=ok'],
      envExtra: engineMock,
      body: {
        senderName: 'Clara',
        message: 'Joining door 5 too!',
        doorStyle: 'aurora',
        creditKey: 'valid:door5_shared',
      },
    });
    assert.equal(shared.res.status, 201);
    assert.equal(shared.data.shared, true);

    // 6) Owner peeks locked door #5 on Dec 2 (3 credits)
    const peek = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/doors/5/peek`,
      cookies: [ownerCookie, 'gf_session=ok'],
      now: new Date('2026-12-02T12:00:00Z'),
      envExtra: engineMock,
      body: { creditKey: 'valid:peek5' },
    });
    assert.equal(peek.res.status, 200);
    assert.equal(peek.data.senderName, 'Anonymous');
    assert.equal(peek.data.message, 'What a s**t day turned great!');
    assert.equal(peek.data.photoData, samplePhoto);
    assert.equal(peek.data.sharedNotes.length, 1);

    // 7) Upgrade to Golden Calendar (15 credits)
    const golden = await apiCall(db, {
      method: 'POST',
      route: `/api/calendars/${shareId}/golden`,
      cookies: ['gf_session=ok'],
      envExtra: engineMock,
      body: { creditKey: 'valid:golden', giftedBy: 'Clara' },
    });
    assert.equal(golden.res.status, 200);
    assert.equal(golden.data.isGolden, true);

    // 8) Verify GET returns isGolden and unlocked photo/sharedNotes on Dec 6
    const fetched = await apiCall(db, {
      method: 'GET',
      route: `/api/calendars/${shareId}`,
      cookies: [ownerCookie],
      now: new Date('2026-12-06T12:00:00Z'),
    });
    assert.equal(fetched.res.status, 200);
    assert.equal(fetched.data.isGolden, true);
    const door5 = fetched.data.doors.find((d) => d.day === 5);
    assert.equal(door5.status, 'unlocked');
    assert.equal(door5.photoData, samplePhoto);
    assert.equal(door5.sharedNotes.length, 1);
  } finally {
    db.close();
  }
});
