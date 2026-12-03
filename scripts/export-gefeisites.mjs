import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../src/pages/render.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export const nativeTemplate = `<!DOCTYPE html>
<html lang="{{ content.language }}">
<head>
{{@head}}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Lora:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">
{{{ content.extraHead }}}
{{{ content.schemaHtml }}}
</head>
<body{{{ content.bodyAttributes }}}>
{{{ content.beforeTool }}}
{{#if tool.key}}<div data-gf-tool="{{ tool.key }}">{{{ tool.html }}}</div>{{/if}}
{{{ content.afterTool }}}
{{@body_end}}
</body>
</html>
`;

function filesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesIn(full) : [full];
  });
}

function matchOne(source, pattern, label) {
  const match = pattern.exec(source);
  assert(match, `Missing ${label}`);
  return match;
}

function unescapeAttr(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function extractPage(source, entry) {
  const htmlLangMatch = source.match(/<html\s+[^>]*lang="([^"]+)"/i);
  const pageLang = htmlLangMatch ? unescapeAttr(htmlLangMatch[1]) : 'en';
  const headMatch = matchOne(source, /<head>([\s\S]*?)<\/head>/i, `head in ${entry.path}`);
  const bodyMatch = matchOne(source, /<body([^>]*)>([\s\S]*?)<\/body>/i, `body in ${entry.path}`);
  const titleMatch = matchOne(headMatch[1], /<title>([\s\S]*?)<\/title>/i, `title in ${entry.path}`);
  const descMatch = matchOne(
    headMatch[1],
    /<meta\s+name="description"\s+content="([^"]*)"\s*\/?>/i,
    `description in ${entry.path}`,
  );
  const ogImageMatch = headMatch[1].match(/<meta\s+property="og:image"\s+content="([^"]*)"\s*\/?>/i);

  const headContent = headMatch[1];
  const extraHeadLines = [];

  for (const match of headContent.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com|rel="alternate"\s+hreflang=/i.test(tag)) {
      extraHeadLines.push(tag);
    }
  }

  for (const match of headContent.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/gi)) {
    const src = match[1];
    if (/^\/advent-runtime\.[a-f0-9]+\.js$/i.test(src)) {
      extraHeadLines.push(match[0]);
    }
  }

  const schemaMatches = [
    ...headContent.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  ];
  let publishedDate = null;
  let authorName = null;
  for (const m of schemaMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (parsed.datePublished) publishedDate = parsed.datePublished;
      if (parsed.author?.name) authorName = parsed.author.name;
    } catch {}
  }
  const schemaHtml = schemaMatches
    .map((m) => `<script type="application/ld+json" data-awf-schema>${m[1].trim()}</script>`)
    .join('\n');

  const bodyAttributes = bodyMatch[1] || '';
  const bodyInner = bodyMatch[2];

  let beforeTool = bodyInner;
  let afterTool = '';
  let tool = null;

  if (entry.toolKey) {
    const startMarker = `<!-- AWF_TOOL_START:${entry.toolKey} -->`;
    const endMarker = `<!-- AWF_TOOL_END:${entry.toolKey} -->`;
    const startIdx = bodyInner.indexOf(startMarker);
    const endIdx = bodyInner.indexOf(endMarker);
    assert(startIdx !== -1 && endIdx !== -1 && endIdx > startIdx, `Missing tool markers for ${entry.path}`);

    beforeTool = bodyInner.slice(0, startIdx);
    const toolHtml = bodyInner.slice(startIdx + startMarker.length, endIdx).trim();
    afterTool = bodyInner.slice(endIdx + endMarker.length);

    assert(Buffer.byteLength(toolHtml, 'utf8') <= 60_000, `${entry.toolKey}: tool HTML exceeds 60,000 bytes`);
    assert(!/<script\b/i.test(toolHtml), `${entry.toolKey}: executable script inside tool HTML`);

    const h1Match = bodyInner.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const toolJs = `(function () {\n  var run = function () {\n    if (typeof globalThis.AdventRuntime === 'function') {\n      globalThis.AdventRuntime(root.querySelector('[data-gf-mode]') || root, '${entry.mode}');\n    }\n  };\n  if (typeof globalThis.AdventRuntime === 'function') run();\n  else document.addEventListener('DOMContentLoaded', run, { once: true });\n})();\n`;

    tool = {
      key: entry.toolKey,
      title: h1Match ? h1Match[1].replace(/<[^>]+>/g, '').trim() : unescapeAttr(titleMatch[1]),
      html: toolHtml,
      js: toolJs,
      css: '',
      libs: [],
    };
  }

  const page = {
    path: entry.path,
    kind: entry.kind,
    title: unescapeAttr(titleMatch[1]),
    description: unescapeAttr(descMatch[1]),
    template: 'advent.html',
    noindex: Boolean(entry.noindex),
    tool: entry.toolKey || '',
    status: 'ready',
    content: {
      language: pageLang,
      image: ogImageMatch ? unescapeAttr(ogImageMatch[1]) : '',
      ...(publishedDate ? { published: publishedDate, modified: publishedDate } : {}),
      ...(authorName ? { author: authorName } : {}),
      extraHead: extraHeadLines.join('\n'),
      schemaHtml,
      bodyAttributes,
      beforeTool,
      afterTool,
      originalPath: entry.path,
    },
  };

  assert(Buffer.byteLength(JSON.stringify(page.content), 'utf8') <= 500_000, `${entry.path}: page content exceeds limit`);
  return { page, tool };
}

function getSourceSha(projectRoot) {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'uncommitted';
  }
}

export function buildAnalyticsHead(siteConfig) {
  const measurementId = siteConfig.analytics?.ga4MeasurementId;
  if (!measurementId) return '';
  assert(/^G-[A-Z0-9]+$/.test(measurementId), 'Invalid GA4 measurement ID');
  const siteOrigin = new URL(siteConfig.origin).origin;

  // History-based pageviews and optional enhanced events are disabled in GA4.
  // send_page_view alone does not disable automatic history-based pageviews.
  return `<script>
(function () {
  if (window.location.origin !== ${JSON.stringify(siteOrigin)}) return;

  function cleanUrl(value) {
    if (!value) return '';
    try {
      var url = new URL(value);
      return url.origin + url.pathname;
    } catch (_) {
      return '';
    }
  }

  var page = {
    page_location: cleanUrl(window.location.href),
    page_referrer: cleanUrl(document.referrer)
  };
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('set', page);
  window.gtag('js', new Date());
  window.gtag('config', ${JSON.stringify(measurementId)}, {
    send_page_view: false,
    page_location: page.page_location,
    page_referrer: page.page_referrer
  });
  window.gtag('event', 'page_view', page);

  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=${measurementId}';
  document.head.appendChild(script);
})();
</script>`;
}

export function exportMigration(projectRoot = root) {
  const distDir = path.join(projectRoot, 'dist');
  const targetDir = path.join(projectRoot, '.tmp', 'gefeisites-migration');
  const siteConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'site.config.json'), 'utf8'));

  const pages = [];
  const tools = [];

  for (const entry of PAGES) {
    const clean = entry.path.replace(/^\/+/, '').replace(/\/+$/, '');
    const relHtml = clean ? path.join(clean, 'index.html') : 'index.html';
    const htmlSource = fs.readFileSync(path.join(distDir, relHtml), 'utf8');
    const { page, tool } = extractPage(htmlSource, entry);
    pages.push(page);
    if (tool) tools.push(tool);
  }

  const expectedTools = PAGES.filter((entry) => Boolean(entry.toolKey)).length;
  assert.equal(new Set(pages.map((p) => p.path)).size, pages.length, 'Duplicate page path in export');
  assert.equal(tools.length, expectedTools, `Expected exactly ${expectedTools} tools`);

  const theme = {
    'advent.html': nativeTemplate,
    'style.css': fs.readFileSync(path.join(distDir, 'style.css'), 'utf8'),
    'script.js': fs.readFileSync(path.join(distDir, 'script.js'), 'utf8'),
  };

  assert(Buffer.byteLength(theme['style.css'], 'utf8') <= 300_000, 'Theme style.css exceeds 300,000 bytes');
  assert(Buffer.byteLength(theme['script.js'], 'utf8') <= 100_000, 'Theme script.js exceeds 100,000 bytes');

  const nativeTypes = new Set(['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'svg', 'ico', 'woff2']);
  const runtimeMime = {
    js: 'text/javascript; charset=utf-8',
    mjs: 'text/javascript; charset=utf-8',
    css: 'text/css; charset=utf-8',
    json: 'application/json; charset=utf-8',
    svg: 'image/svg+xml',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    ico: 'image/x-icon',
    woff2: 'font/woff2',
    txt: 'text/plain; charset=utf-8',
    xml: 'application/xml; charset=utf-8',
  };

  const resources = filesIn(distDir)
    .filter((file) => !file.endsWith('.html'))
    .map((file) => {
      const name = path.relative(distDir, file).replace(/\\/g, '/');
      const bytes = fs.readFileSync(file);
      const ext = name.split('.').pop().toLowerCase();
      return {
        path: `/${name}`,
        bytes: bytes.length,
        sha256: sha256(bytes),
        nativeAssetEligible: nativeTypes.has(ext) && bytes.length <= 5_000_000,
        source: `dist/${name}`,
      };
    });

  const runtimeFiles = Object.fromEntries(
    resources
      .filter((r) => !['/robots.txt', '/sitemap.xml', '/style.css', '/script.js'].includes(r.path))
      .map((r) => {
        const ext = r.path.split('.').pop().toLowerCase();
        const type = runtimeMime[ext];
        assert(type, `Unclassified runtime MIME type: ${r.path}`);
        assert(r.bytes <= 25_000_000, `Runtime file exceeds 25MB limit: ${r.path}`);
        return [r.path, { sha256: r.sha256, bytes: r.bytes, type }];
      }),
  );

  const redirects = [{ from: '/help', to: '/blog/how-our-online-advent-calendar-works' }];
  const settings = {
    trailing_slash: false,
    pvuv_inject: true,
    comments: 'off',
    owner_name: siteConfig.brandName,
    viewport_fit: 'cover',
    rss: true,
    head_html: buildAnalyticsHead(siteConfig),
  };
  const brand = {
    icon_svg: fs.readFileSync(path.join(projectRoot, 'src/assets/favicon.svg'), 'utf8'),
    share_svg: fs.readFileSync(path.join(projectRoot, 'src/assets/og-winter-windows.svg'), 'utf8'),
  };

  const runtime = {
    version: sha256(JSON.stringify(runtimeFiles)),
    files: runtimeFiles,
    pages: pages.map((p) => p.path),
  };

  const payloadSha256 = sha256(
    JSON.stringify({ pages, tools, theme, redirects, resources, settings, runtime }),
  );

  const manifest = {
    schema: 1,
    engine: siteConfig.gefeisites?.engineOrigin || 'https://gefeisites.lonelyelec.workers.dev',
    domain: siteConfig.domain,
    sourceSha: getSourceSha(projectRoot),
    payloadSha256,
    counts: {
      pages: pages.length,
      tools: tools.length,
      resources: resources.length,
      redirects: redirects.length,
    },
    readiness: 'PREPARED_NOT_IMPORTED',
    resources,
  };

  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(targetDir, 'theme'), { recursive: true });

  for (const [name, data] of Object.entries({
    'pages.json': pages,
    'tools.json': tools,
    'redirects.json': redirects,
    'settings.json': settings,
    'brand.json': brand,
    'runtime.json': runtime,
    'manifest.json': manifest,
  })) {
    fs.writeFileSync(path.join(targetDir, name), JSON.stringify(data, null, 2) + '\n');
  }

  for (const [name, content] of Object.entries(theme)) {
    fs.writeFileSync(path.join(targetDir, 'theme', name), content);
  }

  return {
    output: targetDir,
    readiness: manifest.readiness,
    payloadSha256: manifest.payloadSha256,
    ...manifest.counts,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const summary = exportMigration();
  console.log(JSON.stringify(summary, null, 2));
}
