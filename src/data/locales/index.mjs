import { DE_LOCALE } from './de.mjs';
import { ES_LOCALE } from './es.mjs';
import { FR_LOCALE } from './fr.mjs';
import { IT_LOCALE } from './it.mjs';

export const DEFAULT_LOCALE_CODE = 'en';

export const LOCALE_LIST = [
  {
    code: 'en',
    htmlLang: 'en',
    hreflang: ['en', 'en-US', 'en-CA', 'en-GB'],
    prefix: '',
    shortLabel: 'EN',
    nativeName: 'English',
    regionLabel: 'US / UK / CA',
    defaultTimezone: 'America/New_York',
  },
  IT_LOCALE,
  FR_LOCALE,
  DE_LOCALE,
  ES_LOCALE,
];

export const NON_DEFAULT_LOCALES = LOCALE_LIST.filter((loc) => loc.code !== DEFAULT_LOCALE_CODE);

export const LOCALE_BY_CODE = Object.fromEntries(LOCALE_LIST.map((loc) => [loc.code, loc]));

export function hasLocalePage(loc, enPath = '/') {
  if (!loc || loc.code === DEFAULT_LOCALE_CODE) return true;
  const clean = enPath === '/' ? '/' : `/${String(enPath).replace(/^\/+|\/+$/g, '')}`;
  if (clean === '/' || clean === '/advent-calendar-messages') return true;
  if (clean === '/blog' || clean.startsWith('/blog/')) {
    return Array.isArray(loc.blogPosts) && loc.blogPosts.length > 0;
  }
  if (clean === '/privacy-policy' || clean === '/terms') {
    return Boolean(loc.legal);
  }
  return false;
}

export function localePath(code, enPath = '/') {
  const clean = enPath === '/' ? '/' : `/${String(enPath).replace(/^\/+|\/+$/g, '')}`;
  if (code === DEFAULT_LOCALE_CODE) return clean;
  const loc = LOCALE_BY_CODE[code];
  if (loc && !hasLocalePage(loc, clean)) return clean;
  return clean === '/' ? `/${code}` : `/${code}${clean}`;
}

export function localeHomePath(code) {
  return localePath(code, '/');
}

export function localeMessagesPath(code) {
  return localePath(code, '/advent-calendar-messages');
}

export function buildHreflangLinks(origin, target) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const enPath =
    target === 'home' ? '/' : target === 'messages' ? '/advent-calendar-messages' : target;
  const links = [];

  for (const loc of LOCALE_LIST) {
    if (!hasLocalePage(loc, enPath)) continue;
    const p = localePath(loc.code, enPath);
    const href = p === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${p}`;
    for (const hl of loc.hreflang) {
      links.push({ hreflang: hl, href });
    }
  }

  const defaultPath = localePath(DEFAULT_LOCALE_CODE, enPath);
  const defaultHref = defaultPath === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${defaultPath}`;
  links.push({ hreflang: 'x-default', href: defaultHref });
  return links;
}
