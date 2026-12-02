import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MESSAGE_GROUPS } from '../src/data/messages.mjs';
import { renderAllPages } from '../src/pages/render.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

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

  const runtimeBytes = fs.readFileSync(path.join(projectRoot, 'src/assets/advent-runtime.js'));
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
