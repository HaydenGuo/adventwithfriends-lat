import { handleApiRequest } from './server/api.mjs';

export function siteHeaders(response, env) {
  const out = new Response(response.body, response);
  out.headers.set('x-content-type-options', 'nosniff');
  out.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  if (env.SOURCE_SHA) out.headers.set('x-awf-source', env.SOURCE_SHA);
  if (env.STAGING === 'true') out.headers.set('x-robots-tag', 'noindex, nofollow');
  return out;
}

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  const config = env.RUNTIME || { files: {}, pages: [], resourceRedirects: {} };

  // Keep signed CMS previews on this site's origin, where its runtime assets
  // are served. The CMS still validates the signature for every HTML request.
  const preview = url.pathname.startsWith('/_preview/');
  const previewMatch =
    preview &&
    url.pathname.match(/^\/_preview\/(s_[a-z0-9]+)~\d+\.[a-f0-9]{64}(\/.*)?$/);
  if (preview && (!previewMatch || previewMatch[1] !== env.PREVIEW_SITE_ID)) {
    return new Response('Not found', { status: 404 });
  }

  const resourcePath = preview ? previewMatch[2] || '/' : url.pathname;

  if (!preview && (url.pathname === '/api' || url.pathname.startsWith('/api/'))) {
    const apiResponse = await handleApiRequest(request, env);
    const out = siteHeaders(apiResponse, env);
    out.headers.set('cache-control', 'no-store');
    return out;
  }

  if (env.SITE_HOST && url.pathname.endsWith('/index.html')) {
    const canonical = url.pathname.slice(0, -10) || '/';
    if (config.pages?.includes(canonical)) {
      return Response.redirect('https://' + env.SITE_HOST + canonical + url.search, 301);
    }
  }

  if (env.SITE_HOST && url.hostname === 'www.' + env.SITE_HOST) {
    url.hostname = env.SITE_HOST;
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }

  if (/^\/(?:admin|mcp|api|agent|hooks|pay|_gfc)(?:\/|$)/.test(resourcePath)) {
    return new Response('Not found', { status: 404 });
  }

  const resourceRedirect = config.resourceRedirects?.[resourcePath];
  if (resourceRedirect) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method not allowed', { status: 405 });
    }
    const target = preview
      ? url.pathname.slice(0, -resourcePath.length) + resourceRedirect
      : resourceRedirect;
    return Response.redirect(new URL(target + url.search, url).toString(), 307);
  }

  const file = config.files?.[resourcePath];
  if (file) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method not allowed', { status: 405 });
    }
    const assetHost = env.SITE_HOST || url.host;
    const assetUrl = new URL(resourcePath + url.search, 'https://' + assetHost);
    const asset = await env.ASSETS.fetch(new Request(assetUrl, request));
    if (asset.status !== 200 && asset.status !== 206 && asset.status !== 304) {
      return siteHeaders(asset, env);
    }
    const out = siteHeaders(asset, env);
    out.headers.set('content-type', file.type);
    out.headers.set('cross-origin-resource-policy', 'cross-origin');
    out.headers.set('access-control-allow-origin', '*');
    return out;
  }

  // Forward all other routes to the GeFeiSites Engine Service Binding without
  // stripping JSON-LD or PVUV analytics script.
  const targetHost = preview ? env.ENGINE_HOST : env.SITE_HOST || url.host;
  const originUrl = new URL(url.pathname + url.search, 'https://' + targetHost);
  const headers = new Headers(request.headers);
  headers.delete('host');

  const upstream = await env.ENGINE.fetch(
    new Request(originUrl, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
      redirect: 'manual',
    }),
  );

  const out = siteHeaders(upstream, env);
  if (preview) {
    out.headers.set('x-robots-tag', 'noindex, nofollow');
    out.headers.set('cache-control', 'no-store');
    out.headers.set('referrer-policy', 'no-referrer');
  }
  out.headers.set('x-awf-renderer', 'native-cms');
  return out;
}

export default { fetch: handleRequest };
