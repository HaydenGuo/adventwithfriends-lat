import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const migrationDir = path.join(root, '.tmp/gefeisites-migration');

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));

const manifest = readJson(path.join(migrationDir, 'manifest.json'));
const runtime = readJson(path.join(migrationDir, 'runtime.json'));
const siteConfig = readJson(path.join(root, 'site.config.json'));

const gefeisitesConfigPath = path.join(root, 'src/config/gefeisites.json');
const gefeisitesConfig = fs.existsSync(gefeisitesConfigPath)
  ? readJson(gefeisitesConfigPath)
  : {};

const output = path.join(root, '.tmp/gefeisites-gateway');
fs.mkdirSync(output, { recursive: true });

const assetsDir = path.join(output, 'assets');
fs.rmSync(assetsDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

const rootResolved = path.resolve(root);
const resources = Array.isArray(manifest.resources)
  ? manifest.resources.filter((r) => runtime.files && runtime.files[r.path])
  : [];

for (const resource of resources) {
  const sourcePath = path.resolve(root, resource.source);
  assert(
    sourcePath.startsWith(rootResolved + path.sep),
    `Resource escaped project boundary: ${resource.source}`,
  );
  const destPath = path.join(assetsDir, resource.path.replace(/^\/+/, ''));
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.copyFileSync(sourcePath, destPath);
}

// Cached CMS pages can still reference a previously published runtime.
const compatibilityDir = path.join(root, 'src/assets/compat');
for (const name of fs.readdirSync(compatibilityDir)) {
  assert(/^advent-runtime\.[a-f0-9]{12}\.js$/.test(name));
  const bytes = fs.readFileSync(path.join(compatibilityDir, name));
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert(name === `advent-runtime.${hash.slice(0, 12)}.js`);
  fs.writeFileSync(path.join(assetsDir, name), bytes);
  runtime.files[`/${name}`] = {
    sha256: hash,
    bytes: bytes.length,
    type: 'text/javascript; charset=utf-8',
  };
}
runtime.version = createHash('sha256').update(JSON.stringify(runtime.files)).digest('hex');

fs.writeFileSync(
  path.join(output, 'worker.mjs'),
  `import worker from '../../src/gefeisites-gateway.mjs';\n` +
    `const runtime = ${JSON.stringify(runtime)};\n` +
    `export default {\n` +
    `  fetch(request, env) {\n` +
    `    return worker.fetch(request, { ...env, RUNTIME: runtime });\n` +
    `  },\n` +
    `};\n`,
);

fs.writeFileSync(path.join(output, 'runtime.json'), JSON.stringify(runtime, null, 2));

const engineHost =
  gefeisitesConfig.engineHost ||
  siteConfig.gefeisites?.engineHost ||
  'gefeisites.lonelyelec.workers.dev';
const previewSiteId =
  gefeisitesConfig.siteId || siteConfig.gefeisites?.siteId || '';
const d1DatabaseId =
  siteConfig.cloudflare?.d1DatabaseId || 'REPLACE_AFTER_D1_CREATE';

for (const staging of [true, false]) {
  const config = {
    name: staging
      ? `${siteConfig.cloudflare.workerName}-staging`
      : siteConfig.cloudflare.workerName,
    account_id: siteConfig.cloudflare.accountId,
    main: './worker.mjs',
    compatibility_date: '2026-11-08',
    workers_dev: true,
    preview_urls: false,
    assets: {
      directory: './assets',
      binding: 'ASSETS',
      run_worker_first: true,
      html_handling: 'none',
      not_found_handling: 'none',
    },
    services: [{ binding: 'ENGINE', service: 'gefeisites' }],
    d1_databases: [
      {
        binding: 'DB',
        database_name: siteConfig.cloudflare.d1DatabaseName,
        database_id: d1DatabaseId,
      },
    ],
    vars: {
      SITE_HOST: siteConfig.domain,
      SOURCE_SHA: manifest.sourceSha || '',
      STAGING: String(staging),
      ENGINE_HOST: engineHost,
      PREVIEW_SITE_ID: previewSiteId,
    },
    ...(staging
      ? {}
      : {
          routes: [
            '/api',
            '/api/*',
            '/advent-runtime.*',
            ...Object.keys(runtime.files).filter((name) => !name.startsWith('/advent-runtime.')),
          ].map((resourcePath) => ({
            pattern: `${siteConfig.domain}${resourcePath}`,
            ...(siteConfig.cloudflare?.zoneId
              ? { zone_id: siteConfig.cloudflare.zoneId }
              : { zone_name: siteConfig.domain }),
          })),
        }),
  };

  fs.writeFileSync(
    path.join(output, staging ? 'wrangler.staging.json' : 'wrangler.production.json'),
    JSON.stringify(config, null, 2),
  );
}

console.log(
  JSON.stringify({
    output,
    sourceSha: manifest.sourceSha || '',
    resources: resources.length,
    engineModified: false,
  }),
);
