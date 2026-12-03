import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MESSAGE_GROUPS } from '../src/data/messages.mjs';
import { NON_DEFAULT_LOCALES } from '../src/data/locales/index.mjs';
import { renderAllPages } from '../src/pages/render.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

function buildRuntimeLocalesBundle() {
  const map = {};
  for (const loc of NON_DEFAULT_LOCALES) {
    map[loc.code] = {
      code: loc.code,
      defaultTimezone: loc.defaultTimezone,
      themes: loc.themes,
      home: {
        eyebrow: loc.home.eyebrow,
        h1: loc.home.h1,
        lead: loc.home.lead,
        nameLabel: loc.home.nameLabel,
        namePlaceholder: loc.home.namePlaceholder,
        facadeLabel: loc.home.facadeLabel,
        timezoneLabel: loc.home.timezoneLabel,
        createBtn: loc.home.createBtn,
        haveCode: loc.home.haveCode,
        recoverLink: loc.home.recoverLink,
        dayLabelPrefix: loc.home.dayLabelPrefix,
        sampleNames: loc.home.sampleNames,
      },
      runtime: loc.runtime,
      messages: loc.messagesPage.groups.map((g) => ({
        id: g.id,
        title: g.title,
        messages: g.messages,
      })),
    };
  }
  return `globalThis.__AWF_LOCALES__ = ${JSON.stringify(map)};\n`;
}

function readText(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function readBytes(relPath) {
  return fs.readFileSync(path.join(root, relPath));
}

function writeOut(distDir, relPath, content) {
  const full = path.join(distDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

export function buildSite(projectRoot = root) {
  const siteConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'site.config.json'), 'utf8'));
  const distDir = path.join(projectRoot, 'dist');

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const runtimeSource = buildRuntimeLocalesBundle() + fs.readFileSync(path.join(projectRoot, 'src/assets/advent-runtime.js'), 'utf8');
  const runtimeBytes = Buffer.from(runtimeSource, 'utf8');
  const runtimeHash = createHash('sha256').update(runtimeBytes).digest('hex').slice(0, 12);
  const runtimeFilename = `advent-runtime.${runtimeHash}.js`;

  writeOut(distDir, runtimeFilename, runtimeBytes);
  writeOut(distDir, 'style.css', fs.readFileSync(path.join(projectRoot, 'src/assets/style.css')));
  writeOut(distDir, 'script.js', fs.readFileSync(path.join(projectRoot, 'src/assets/script.js')));
  writeOut(distDir, 'favicon.svg', fs.readFileSync(path.join(projectRoot, 'src/assets/favicon.svg')));
  writeOut(
    distDir,
    'og-winter-windows.svg',
    fs.readFileSync(path.join(projectRoot, 'src/assets/og-winter-windows.svg')),
  );
  writeOut(distDir, 'messages.json', JSON.stringify({ categories: MESSAGE_GROUPS }, null, 2) + '\n');

  const { pages, sitemapXml, robotsTxt } = renderAllPages({
    siteConfig,
    runtimeFilename,
    cssFilename: 'style.css',
    scriptFilename: 'script.js',
  });

  writeOut(distDir, 'robots.txt', robotsTxt);
  writeOut(distDir, 'sitemap.xml', sitemapXml);

  for (const page of pages) {
    const clean = page.path.replace(/^\/+/, '').replace(/\/+$/, '');
    const outPath = clean ? path.join(clean, 'index.html') : 'index.html';
    writeOut(distDir, outPath, page.html);
  }

  return {
    pages: pages.length,
    runtimeFilename,
    distDir,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const summary = buildSite();
  console.log(JSON.stringify(summary, null, 2));
}
