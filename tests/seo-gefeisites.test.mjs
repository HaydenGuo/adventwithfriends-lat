import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ALL_MESSAGES, MESSAGE_GROUPS } from '../src/data/messages.mjs';
import { BLOG_POSTS } from '../src/data/blog.mjs';
import { LOCALE_BY_CODE, NON_DEFAULT_LOCALES } from '../src/data/locales/index.mjs';
import { PAGES } from '../src/pages/render.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const distDir = path.join(root, 'dist');
const migrationDir = path.join(root, '.tmp', 'gefeisites-migration');
const origin = 'https://adventwithfriends.lat';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

test('production routes preserve APIs and runtime assets while CMS serves pages and auth', () => {
  const gatewayDir = path.join(root, '.tmp/gefeisites-gateway');
  const config = JSON.parse(fs.readFileSync(path.join(gatewayDir, 'wrangler.production.json'), 'utf8'));
  const runtime = JSON.parse(fs.readFileSync(path.join(gatewayDir, 'runtime.json'), 'utf8'));
  assert.deepEqual(config.routes.map((route) => route.pattern), [
    'adventwithfriends.lat/api',
    'adventwithfriends.lat/api/*',
    'adventwithfriends.lat/advent-runtime.*',
    'adventwithfriends.lat/favicon.svg',
    'adventwithfriends.lat/messages.json',
    'adventwithfriends.lat/og-winter-windows.svg',
  ]);
  for (const [name, metadata] of Object.entries(runtime.files)) {
    const bytes = fs.readFileSync(path.join(gatewayDir, 'assets', name.slice(1)));
    assert.equal(sha256(bytes), metadata.sha256);
  }
  assert(runtime.files['/advent-runtime.a16cab3225e1.js'], 'Keep runtime referenced by cached v2 pages');
  assert.equal(config.d1_databases[0].database_id, 'aea373bc-e645-4fa1-a3cd-ca37d1932a9b');
});

function distHtmlPath(pagePath) {
  const clean = pagePath.replace(/^\/+/, '').replace(/\/+$/, '');
  return path.join(distDir, clean ? path.join(clean, 'index.html') : 'index.html');
}

function readDistHtml(pagePath) {
  return fs.readFileSync(distHtmlPath(pagePath), 'utf8');
}

test('messages data provides 4 groups x 6 warm notes <= 180 chars', () => {
  assert.equal(MESSAGE_GROUPS.length, 4);
  assert.deepEqual(
    MESSAGE_GROUPS.map((g) => g.id),
    ['memories', 'inside-jokes', 'gratitude', 'holiday-wishes'],
  );
  assert.equal(ALL_MESSAGES.length, 24);
  for (const item of ALL_MESSAGES) {
    assert(item.text.length > 20 && item.text.length <= 180, `Note out of range: ${item.id} (${item.text.length})`);
  }
});

test('all HTML files exist in dist with valid HTTP-ready structure', () => {
  const localizedCount = NON_DEFAULT_LOCALES.reduce(
    (sum, loc) => sum + 5 + (loc.blogPosts?.length || 0),
    0,
  );
  const expectedPages = 13 + localizedCount;
  assert.equal(PAGES.length, expectedPages);
  for (const page of PAGES) {
    const filePath = distHtmlPath(page.path);
    assert(fs.existsSync(filePath), `Missing built HTML: ${filePath}`);
    const html = fs.readFileSync(filePath, 'utf8');
    const expectedLang = (LOCALE_BY_CODE[page.locale || 'en'] || LOCALE_BY_CODE.en).htmlLang;
    assert(html.startsWith('<!DOCTYPE html>'), `Missing DOCTYPE on ${page.path}`);
    assert(
      html.includes(`<html lang="${expectedLang}">`),
      `Missing <html lang="${expectedLang}"> on ${page.path}`,
    );
    assert(/<title>[^<]+<\/title>/i.test(html), `Missing <title> on ${page.path}`);
    assert(/<meta\s+name="description"\s+content="[^"]+"/i.test(html), `Missing description on ${page.path}`);
    assert(/<h1[^>]*>[\s\S]+?<\/h1>/i.test(html), `Missing <h1> on ${page.path}`);
    assert(!/<meta[^>]+http-equiv="Content-Security-Policy"/i.test(html), `Unexpected CSP meta on ${page.path}`);
  }
});

test('home page matches exact Title, H1, and Meta Description', () => {
  const html = readDistHtml('/');
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '').trim();
  const desc = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1];

  assert.equal(title, 'Free Online Advent Calendar for Friends');
  assert.equal(h1, 'Make an Advent Calendar Your Friends Fill');
  assert.equal(
    desc,
    'Create a free online Advent calendar, share one link, and let friends leave surprise notes behind 24 doors.',
  );
  assert(html.includes('data-gf-mode="home"'));
});

test('public pages have self-referencing canonical and 1:1 sitemap.xml match', () => {
  const publicPages = PAGES.filter((p) => !p.noindex);
  const localizedCount = NON_DEFAULT_LOCALES.reduce(
    (sum, loc) => sum + 5 + (loc.blogPosts?.length || 0),
    0,
  );
  const expectedPublic = 10 + localizedCount;
  assert.equal(publicPages.length, expectedPublic);

  const sitemap = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, expectedPublic);

  const expectedUrls = publicPages.map((p) => (p.path === '/' ? `${origin}/` : `${origin}${p.path}`));
  assert.deepEqual(new Set(locs), new Set(expectedUrls));

  for (const page of publicPages) {
    const html = readDistHtml(page.path);
    const expectedCanonical = page.path === '/' ? `${origin}/` : `${origin}${page.path}`;
    const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
    assert.equal(canonical, expectedCanonical, `Canonical mismatch on ${page.path}`);
    assert(!/name="robots"[^>]*noindex/i.test(html), `Unexpected noindex on public page ${page.path}`);
  }
});

test('3 functional pages have noindex, nofollow, are excluded from sitemap, and not blocked in robots.txt', () => {
  const privatePages = PAGES.filter((p) => p.noindex);
  assert.deepEqual(
    privatePages.map((p) => p.path),
    ['/calendar', '/code', '/recover'],
  );

  const sitemap = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
  const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');

  assert(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
  assert(!/Disallow:\s*\/(calendar|code|recover)/i.test(robots), 'robots.txt must not Disallow functional noindex pages');

  for (const page of privatePages) {
    const html = readDistHtml(page.path);
    assert(
      /<meta\s+name="robots"\s+content="noindex,\s*nofollow"\s*\/?>/i.test(html),
      `Missing noindex, nofollow on ${page.path}`,
    );
    assert(!/<link\s+rel="canonical"/i.test(html), `noindex page ${page.path} should not emit canonical`);
    assert(!sitemap.includes(`${origin}${page.path}`), `sitemap.xml must exclude ${page.path}`);
  }

  const calendarHtml = readDistHtml('/calendar');
  assert(calendarHtml.includes('id="awf-messages-data"'), 'Missing embedded awf-messages-data on /calendar');
  assert(calendarHtml.includes("Help Light Up a Friend&#39;s Advent Calendar") || calendarHtml.includes("Help Light Up a Friend's Advent Calendar"));
  const embeddedMatch = calendarHtml.match(/<script\s+type="application\/json"\s+id="awf-messages-data">([\s\S]*?)<\/script>/i);
  assert(embeddedMatch, 'Could not parse embedded awf-messages-data JSON');
  const embeddedJson = JSON.parse(embeddedMatch[1]);
  assert.equal(embeddedJson.categories.length, 4);
  assert.equal(embeddedJson.categories.reduce((sum, g) => sum + g.messages.length, 0), 24);

  const distMessages = JSON.parse(fs.readFileSync(path.join(distDir, 'messages.json'), 'utf8'));
  assert.equal(distMessages.categories.length, 4);
});

test('all blog articles include valid Article JSON-LD', () => {
  assert.equal(BLOG_POSTS.length, 5);
  for (const post of BLOG_POSTS) {
    const html = readDistHtml(`/blog/${post.slug}`);
    const match = html.match(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i);
    assert(match, `Missing JSON-LD on /blog/${post.slug}`);
    const data = JSON.parse(match[1]);
    assert.equal(data['@type'], 'Article');
    assert.equal(data.headline, post.title);
    assert.equal(data.description, post.description);
    assert.equal(data.datePublished, post.publishedAt);
  }
});

test('Blog consolidates Help with stable anchors and a permanent redirect', () => {
  const guidePath = '/blog/how-our-online-advent-calendar-works';
  const guide = readDistHtml(guidePath);
  const anchors = ['create-your-calendar', 'find-share-link', 'open-with-code', 'unlock-and-late-fill-rules', 'recover-owner-access', 'troubleshooting'];
  for (const anchor of anchors) {
    assert(guide.includes(`id="${anchor}"`), `Missing guide anchor: ${anchor}`);
    assert(guide.includes(`href="#${anchor}"`), `Missing guide contents link: ${anchor}`);
  }
  assert(guide.includes('<h1>How to Use Advent With Friends</h1>'));
  assert(readDistHtml('/blog').includes('<h1>Blog</h1>'));
  assert(readDistHtml('/code').includes(`${guidePath}#open-with-code`));
  assert(readDistHtml('/recover').includes(`${guidePath}#recover-owner-access`));
  for (const page of PAGES) {
    const html = readDistHtml(page.path);
    const nav = html.match(/<nav id="awf-site-nav"[\s\S]*?<\/nav>/)?.[0];
    const expectedBlogHref = (page.locale || 'en') === 'en' ? '/blog' : `/${page.locale}/blog`;
    assert(nav?.includes(`href="${expectedBlogHref}"`), `Missing Blog navigation link (${expectedBlogHref}): ${page.path}`);
    if ((page.locale || 'en') === 'en') {
      assert(nav?.includes('>Blog</a>'), `Missing Blog navigation: ${page.path}`);
    }
    assert(!/href="\/help(?:["#?])/.test(html), `Old Help link remains: ${page.path}`);
    assert(!nav.includes('>Guides</a>') && !nav.includes('>Help</a>'));
  }
  const redirects = JSON.parse(fs.readFileSync(path.join(migrationDir, 'redirects.json'), 'utf8'));
  assert.deepEqual(redirects, [{ from: '/help', to: guidePath }]);
  assert(!PAGES.some(page => page.path === '/help'));
  assert(!fs.existsSync(distHtmlPath('/help')));
});

test('zero forbidden internal links or legacy/payment strings across all dist HTML', () => {
  const forbiddenLinks = [/href="\/demo\b/i, /href="\/templates\b/i, /href="\/guides\b/i, /href="\/for-/i, /href="\/advent-calendar-prompts\b/i, /href="\/my-calendars\b/i, /\/advent-calendar-messages\?t=/i];
  const forbiddenStrings = ['snowflake', 'paypal', 'stripe', 'refund', 'ginger', 'candy', 'adventwithfriends.com', 'deco-my-tree', 'deco my tree'];

  for (const page of PAGES) {
    const html = readDistHtml(page.path);
    for (const pattern of forbiddenLinks) {
      assert(!pattern.test(html), `Forbidden link ${pattern} found on ${page.path}`);
    }
    const lower = html.toLowerCase();
    for (const term of forbiddenStrings) {
      assert(!lower.includes(term), `Forbidden term "${term}" found on ${page.path}`);
    }
  }
});

test('gefeisites migration export verifies payloadSha256, limits, tools, settings, and noindex flags', () => {
  const readJson = (name) => JSON.parse(fs.readFileSync(path.join(migrationDir, name), 'utf8'));
  const manifest = readJson('manifest.json');
  const pages = readJson('pages.json');
  const tools = readJson('tools.json');
  const redirects = readJson('redirects.json');
  const settings = readJson('settings.json');
  const runtime = readJson('runtime.json');
  const theme = Object.fromEntries(
    ['advent.html', 'style.css', 'script.js'].map((name) => [
      name,
      fs.readFileSync(path.join(migrationDir, 'theme', name), 'utf8'),
    ]),
  );

  assert.equal(
    sha256(JSON.stringify({ pages, tools, theme, redirects, resources: manifest.resources, settings, runtime })),
    manifest.payloadSha256,
  );
  const localizedCount = NON_DEFAULT_LOCALES.reduce(
    (sum, loc) => sum + 5 + (loc.blogPosts?.length || 0),
    0,
  );
  const expectedPagesCount = 13 + localizedCount;
  const expectedToolKeys = [
    'awf-home',
    ...NON_DEFAULT_LOCALES.map((loc) => `awf-home-${loc.code}`),
    'awf-calendar',
    'awf-code',
    'awf-recover',
  ];
  assert.equal(manifest.domain, 'adventwithfriends.lat');
  assert.equal(pages.length, expectedPagesCount);
  assert.equal(tools.length, expectedToolKeys.length);
  assert.deepEqual(
    tools.map((t) => t.key),
    expectedToolKeys,
  );

  assert(Buffer.byteLength(theme['style.css'], 'utf8') <= 300_000);
  assert(Buffer.byteLength(theme['script.js'], 'utf8') <= 100_000);

  for (const tool of tools) {
    assert(Buffer.byteLength(tool.html, 'utf8') <= 60_000, `${tool.key} exceeds 60,000 bytes`);
    assert(!/<script\b/i.test(tool.html), `${tool.key} HTML contains <script>`);
    assert(tool.js.includes('globalThis.AdventRuntime('), `${tool.key} JS must call globalThis.AdventRuntime`);
  }

  for (const page of pages) {
    const shouldNoindex = ['/calendar', '/code', '/recover'].includes(page.path);
    assert.equal(page.noindex, shouldNoindex, `Incorrect noindex flag in pages.json for ${page.path}`);
    assert(!JSON.stringify(page.content).includes('{{@'), `Unrendered template directive in page content for ${page.path}`);
  }

  assert.equal(settings.trailing_slash, false);
  assert.equal(settings.pvuv_inject, true);
  assert.equal(settings.comments, 'off');
  assert.equal(settings.owner_name, 'Advent With Friends');
  assert.equal(settings.viewport_fit, 'cover');
  assert.equal(settings.rss, true);
});

test('localized pages have reciprocal hreflang links and 24 culturally localized notes <= 200 chars', () => {
  const exportedPages = JSON.parse(fs.readFileSync(path.join(migrationDir, 'pages.json'), 'utf8'));
  const homeGroup = ['/', ...NON_DEFAULT_LOCALES.map((loc) => `/${loc.code}`)];
  const msgGroup = ['/advent-calendar-messages', ...NON_DEFAULT_LOCALES.map((loc) => `/${loc.code}/advent-calendar-messages`)];

  for (const group of [homeGroup, msgGroup]) {
    for (const p of group) {
      const html = readDistHtml(p);
      assert(html.includes('hreflang="x-default"'), `Missing x-default hreflang on ${p}`);
      assert(html.includes('hreflang="en"'), `Missing en hreflang on ${p}`);
      for (const loc of NON_DEFAULT_LOCALES) {
        const expectedHref = p.includes('advent-calendar-messages')
          ? `${origin}/${loc.code}/advent-calendar-messages`
          : `${origin}/${loc.code}`;
        assert(
          html.includes(`hreflang="${loc.htmlLang}" href="${expectedHref}"`),
          `Missing reciprocal ${loc.htmlLang} hreflang on ${p}`,
        );
      }
      const exported = exportedPages.find((item) => item.path === p);
      assert(exported, `Missing exported page ${p}`);
      assert(exported.content.extraHead.includes('hreflang="x-default"'), `Missing exported hreflang on ${p}`);
    }
  }

  for (const loc of NON_DEFAULT_LOCALES) {
    assert.equal(loc.messagesPage.groups.length, 4, `${loc.code}: expected 4 message groups`);
    const allNotes = loc.messagesPage.groups.flatMap((g) => g.messages);
    assert.equal(allNotes.length, 24, `${loc.code}: expected 24 localized messages`);
    for (const note of allNotes) {
      assert(note.length > 20 && note.length <= 200, `${loc.code}: note length out of range (${note.length}): ${note}`);
    }
  }
});
