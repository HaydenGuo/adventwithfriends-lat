import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const phases = ['theme', 'tools', 'pages', 'redirects', 'settings', 'check'];
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

export function loadMigration(projectRoot = root) {
  const bundle = path.join(projectRoot, '.tmp/gefeisites-migration');
  const manifest = readJson(path.join(bundle, 'manifest.json'));
  const pages = readJson(path.join(bundle, 'pages.json'));
  const tools = readJson(path.join(bundle, 'tools.json'));
  const redirects = readJson(path.join(bundle, 'redirects.json'));
  const settings = readJson(path.join(bundle, 'settings.json'));
  const runtime = readJson(path.join(bundle, 'runtime.json'));
  const theme = Object.fromEntries(
    ['advent.html', 'style.css', 'script.js'].map((name) => [
      name,
      fs.readFileSync(path.join(bundle, 'theme', name), 'utf8'),
    ]),
  );

  assert.equal(
    sha256(JSON.stringify({ pages, tools, theme, redirects, resources: manifest.resources, settings, runtime })),
    manifest.payloadSha256,
    'Migration payload changed; run npm run export:gefeisites again',
  );

  const resources = manifest.resources.filter((r) => runtime.files[r.path]);
  for (const resource of resources) {
    const source = path.resolve(projectRoot, resource.source);
    assert(source.startsWith(path.resolve(projectRoot) + path.sep), 'Resource escaped project boundary');
    const bytes = fs.readFileSync(source);
    assert.equal(bytes.length, resource.bytes, `Resource size changed: ${resource.path}`);
    assert.equal(sha256(bytes), resource.sha256, `Resource hash changed: ${resource.path}`);
  }

  return { projectRoot, manifest, pages, tools, redirects, settings, theme, resources, runtime };
}

export function migrationPlan(bundle, phase = 'all') {
  assert(phase === 'all' || phases.includes(phase), `Unknown import phase: ${phase}`);
  return {
    mode: 'PLAN_ONLY',
    engine: bundle.manifest.engine,
    domain: bundle.manifest.domain,
    sourceSha: bundle.manifest.sourceSha,
    payloadSha256: bundle.manifest.payloadSha256,
    phases: phase === 'all' ? phases : [phase],
    runtimeFiles: bundle.resources.length,
    runtimeBytes: bundle.resources.reduce((total, r) => total + r.bytes, 0),
    pages: bundle.pages.length,
    tools: bundle.tools.length,
    redirects: bundle.redirects.length,
    createsSite: false,
    publishes: false,
    changesDomainBinding: false,
  };
}

/** Only imports into an existing, explicitly identified draft. Never creates, publishes, or binds a domain. */
export async function importMigration(bundle, { siteId, targetDomain, phase = 'all', rpc, receipt = () => {} }) {
  const plan = migrationPlan(bundle, phase);
  await rpc('get_guide', {});
  const current = await rpc('get_site', { site: siteId });
  assert.equal(current.site.id, siteId, 'Unexpected site identity');
  assert.equal(current.site.domain, targetDomain, 'Unexpected site domain');
  assert(!current.site.live_version, 'Import target must be an unpublished draft; do not overwrite a live site');

  const verify = (actual, expected, label) =>
    assert(isDeepStrictEqual(actual, expected), `Readback mismatch: ${label}`);

  for (const step of plan.phases) {
    if (step === 'theme') {
      for (const [name, content] of Object.entries(bundle.theme)) {
        await rpc('theme_put', { site: siteId, path: name, content });
        verify(await rpc('theme_get', { site: siteId, path: name }), content, name);
        receipt({ phase: step, path: name, sha256: sha256(content) });
      }
    }

    if (step === 'tools') {
      for (const tool of bundle.tools) {
        await rpc('site_tool_put', { site: siteId, ...tool });
        const actual = await rpc('site_tool_get', { site: siteId, key: tool.key });
        verify(
          Object.fromEntries(Object.keys(tool).map((key) => [key, actual[key]])),
          tool,
          tool.key,
        );
        receipt({ phase: step, key: tool.key });
      }
    }

    if (step === 'pages') {
      for (const page of bundle.pages) {
        await rpc('page_upsert', { site: siteId, ...page });
        const actual = await rpc('page_get', { site: siteId, path: page.path });
        for (const [key, value] of Object.entries(page).filter(([k]) => k !== 'path')) {
          verify(actual[key], value, `${page.path}:${key}`);
        }
        assert.equal(actual.path, page.path === '/' ? '/' : page.path.replace(/\/+$/, ''));
        receipt({ phase: step, path: page.path });
      }
    }

    if (step === 'redirects') {
      await rpc('redirect_put', {
        site: siteId,
        redirects: bundle.redirects.map(({ from, to }) => ({ from, to })),
      });
      const result = await rpc('redirect_check', {
        site: siteId,
        urls: [...bundle.pages.map((p) => p.path), ...bundle.redirects.map((r) => r.from)],
      });
      assert.equal(result.summary.missing || 0, 0, 'Some URLs have no destination');
      receipt({ phase: step, summary: result.summary });
    }

    if (step === 'settings') {
      await rpc('update_site', { site: siteId, settings: bundle.settings });
      const result = await rpc('get_site', { site: siteId });
      assert.equal(result.site.domain, targetDomain, 'Domain changed during import');
      for (const [key, value] of Object.entries(bundle.settings)) {
        verify(result.site.settings[key], value, `settings:${key}`);
      }
      receipt({ phase: step, runtimeVersion: bundle.runtime?.version });
    }

    if (step === 'check') {
      const result = await rpc('check', { site: siteId });
      assert.equal(result.ok, true, 'Engine check did not pass');
      receipt({ phase: step, errors: result.errors, warnings: result.warnings });
    }
  }

  return {
    status: 'DRAFT_IMPORTED_NOT_PUBLISHED',
    siteId,
    domain: targetDomain,
    phases: plan.phases,
    publishes: false,
  };
}

export function verifyPushedSource(bundle, branch, repository) {
  if (!branch || !repository) return;
  const git = (args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const origin = git(['remote', 'get-url', 'origin']);
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:)([^\s]+?)(?:\.git)?$/.exec(origin);
  assert(match && match[1].toLowerCase() === repository.toLowerCase(), 'Unexpected GitHub origin');
  git(['check-ref-format', `refs/heads/${branch}`]);
  assert.equal(git(['status', '--porcelain', '--untracked-files=all']), '', 'Commit and push intended source before importing');
  assert.equal(git(['rev-parse', 'HEAD']), bundle.manifest.sourceSha, 'Export is not from current HEAD');
  const remote = git(['ls-remote', '--exit-code', '--heads', 'origin', `refs/heads/${branch}`]).split(/\s+/);
  assert.equal(remote.length, 2, 'Remote branch is ambiguous');
  assert.equal(remote[0], bundle.manifest.sourceSha, 'Push and verify GitHub before writing to Cloudflare');
  assert.equal(remote[1], `refs/heads/${branch}`);
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name) => {
    const i = args.indexOf(name);
    return i < 0 ? undefined : args[i + 1];
  };
  const bundle = loadMigration();
  const phase = option('--phase') || 'all';
  const plan = migrationPlan(bundle, phase);

  if (!args.includes('--apply')) {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }

  const siteId = option('--site');
  const targetDomain = option('--target-domain');
  assert(siteId, '--site is required with --apply');
  assert.equal(targetDomain, 'adventwithfriends.lat', '--target-domain must be adventwithfriends.lat');

  const branch = option('--branch');
  const repository = option('--repository');
  if (branch || repository) {
    assert(branch && repository, 'Both --branch and --repository must be provided together');
    verifyPushedSource(bundle, branch, repository);
  }

  const token = process.env.GEFEISITES_MCP_TOKEN;
  assert(token, 'GEFEISITES_MCP_TOKEN is required; do not put it in command arguments or files');

  let rpcId = 0;
  const rpc = async (name, input) => {
    const res = await fetch(new URL('/mcp', bundle.manifest.engine), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: ++rpcId,
        method: 'tools/call',
        params: { name, arguments: input },
      }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) throw new Error(`${name} failed: HTTP ${res.status}; inspect the backend before retrying`);
    const body = await res.json();
    if (body.error || body.result?.isError) {
      throw new Error(`${name} was rejected; inspect the backend before retrying`);
    }
    const value = body.result?.content?.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    assert.equal(typeof value, 'string', `${name}: unexpected response`);
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  };

  const receipts = {
    sourceSha: bundle.manifest.sourceSha,
    payloadSha256: bundle.manifest.payloadSha256,
    siteId,
    domain: targetDomain,
    entries: [],
  };
  const receiptFile = path.join(
    root,
    '.tmp/gefeisites-migration',
    `import-${sha256(siteId).slice(0, 12)}-${Date.now()}.json`,
  );

  const result = await importMigration(bundle, {
    siteId,
    targetDomain,
    phase,
    rpc,
    receipt: (entry) => {
      receipts.entries.push({ at: new Date().toISOString(), ...entry });
      fs.writeFileSync(receiptFile, JSON.stringify(receipts, null, 2) + '\n');
      console.log(JSON.stringify({ phase: entry.phase, path: entry.path || entry.key || '', status: 'VERIFIED' }));
    },
  });

  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
