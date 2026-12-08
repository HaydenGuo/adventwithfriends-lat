import { BLOG_POSTS } from '../data/blog.mjs';
import { MESSAGE_GROUPS } from '../data/messages.mjs';
import {
  DEFAULT_LOCALE_CODE,
  LOCALE_BY_CODE,
  LOCALE_LIST,
  NON_DEFAULT_LOCALES,
  buildHreflangLinks,
  hasLocalePage,
  localeHomePath,
  localeMessagesPath,
  localePath,
} from '../data/locales/index.mjs';
import { SHARE_ID_ALPHABET, SHARE_ID_LENGTH } from '../shared/constants.mjs';

export const PAGES = [
  { path: '/', enPath: '/', kind: 'page', noindex: false, toolKey: 'awf-home', mode: 'home', locale: 'en', pageType: 'home' },
  { path: '/pricing', enPath: '/pricing', kind: 'page', noindex: false, toolKey: '', mode: '', locale: 'en', pageType: 'pricing' },
  { path: '/account', enPath: '/account', kind: 'page', noindex: true, toolKey: '', mode: '', locale: 'en', pageType: 'account' },
  { path: '/refund', enPath: '/refund', kind: 'legal', noindex: false, toolKey: '', mode: '', locale: 'en', pageType: 'refund' },
  { path: '/advent-calendar-messages', enPath: '/advent-calendar-messages', kind: 'page', noindex: false, toolKey: '', mode: '', locale: 'en', pageType: 'messages' },
  { path: '/blog', enPath: '/blog', kind: 'blog', noindex: false, toolKey: '', mode: '', locale: 'en', pageType: 'blog' },
  ...BLOG_POSTS.map((post) => ({
    path: `/blog/${post.slug}`,
    enPath: `/blog/${post.slug}`,
    kind: 'post',
    noindex: false,
    toolKey: '',
    mode: '',
    locale: 'en',
    pageType: 'post',
    postSlug: post.slug,
  })),
  { path: '/privacy-policy', enPath: '/privacy-policy', kind: 'legal', noindex: false, toolKey: '', mode: '', locale: 'en', pageType: 'privacy' },
  { path: '/terms', enPath: '/terms', kind: 'legal', noindex: false, toolKey: '', mode: '', locale: 'en', pageType: 'terms' },
  ...NON_DEFAULT_LOCALES.flatMap((loc) => [
    {
      path: localeHomePath(loc.code),
      enPath: '/',
      kind: 'page',
      noindex: false,
      toolKey: `awf-home-${loc.code}`,
      mode: 'home',
      locale: loc.code,
      pageType: 'home',
    },
    {
      path: localeMessagesPath(loc.code),
      enPath: '/advent-calendar-messages',
      kind: 'page',
      noindex: false,
      toolKey: '',
      mode: '',
      locale: loc.code,
      pageType: 'messages',
    },
    ...(loc.blogPosts && loc.blogPosts.length > 0
      ? [
          {
            path: localePath(loc.code, '/blog'),
            enPath: '/blog',
            kind: 'blog',
            noindex: false,
            toolKey: '',
            mode: '',
            locale: loc.code,
            pageType: 'blog',
          },
          ...loc.blogPosts.map((post) => ({
            path: localePath(loc.code, `/blog/${post.slug}`),
            enPath: `/blog/${post.slug}`,
            kind: 'post',
            noindex: false,
            toolKey: '',
            mode: '',
            locale: loc.code,
            pageType: 'post',
            postSlug: post.slug,
          })),
        ]
      : []),
    ...(loc.legal
      ? [
          {
            path: localePath(loc.code, '/privacy-policy'),
            enPath: '/privacy-policy',
            kind: 'legal',
            noindex: false,
            toolKey: '',
            mode: '',
            locale: loc.code,
            pageType: 'privacy',
          },
          {
            path: localePath(loc.code, '/terms'),
            enPath: '/terms',
            kind: 'legal',
            noindex: false,
            toolKey: '',
            mode: '',
            locale: loc.code,
            pageType: 'terms',
          },
        ]
      : []),
  ]),
  { path: '/calendar', kind: 'tool', noindex: true, toolKey: 'awf-calendar', mode: 'calendar', locale: 'en' },
  { path: '/code', kind: 'tool', noindex: true, toolKey: 'awf-code', mode: 'code', locale: 'en' },
  { path: '/recover', kind: 'tool', noindex: true, toolKey: 'awf-recover', mode: 'recover', locale: 'en' },
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/-->/g, '--\\>');
}

function canonicalUrl(origin, pagePath) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return pagePath === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${pagePath}`;
}

function winterHouseHeroSvg(loc = null) {
  const lights = Array.from({ length: 22 }, () => '<span class="awf-fairy-light"></span>').join('');
  const sampleNames = loc
    ? loc.home.sampleNames
    : { 1: 'Maya', 3: 'Sam', 4: 'Lin', 7: 'Theo', 11: 'Nora', 14: 'Jules', 19: 'Kai', 24: 'Bea' };
  const dayPrefix = loc ? loc.home.dayLabelPrefix : 'Dec';
  const houseAria = loc ? loc.home.housePreviewAria : 'Brick Dusk winter house preview with 24 windows';
  const houseTitle = loc ? loc.home.housePreviewTitle : 'Your Winter House (Preview)';
  const litPill = loc ? loc.home.litPill : '8 / 24 windows lit';
  const windows = Array.from({ length: 24 }, (_, idx) => {
    const day = idx + 1;
    const sender = sampleNames[day];
    if (sender) {
      return `<div class="awf-window awf-window--unlocked" aria-hidden="true"><div class="awf-window-frame"><span class="awf-window-day">${day}</span><span class="awf-window-picture"></span></div><span class="awf-window-label">${escapeHtml(sender)}</span></div>`;
    }
    const dayText = dayPrefix.endsWith('/') || dayPrefix.endsWith('月') ? `${dayPrefix}${day}` : `${dayPrefix} ${day}`;
    return `<div class="awf-window awf-window--empty" aria-hidden="true"><div class="awf-window-frame"><span class="awf-window-day">${day}</span></div><span class="awf-window-label">${escapeHtml(dayText)}</span></div>`;
  }).join('');
  return `<div class="awf-house" aria-label="${escapeHtml(houseAria)}">
  <div class="awf-roof">
    <svg class="awf-roof-svg" viewBox="0 0 760 54" preserveAspectRatio="none" aria-hidden="true">
      <rect x="610" y="6" width="36" height="28" rx="2" fill="var(--awf-roof)"/>
      <rect x="605" y="3" width="46" height="6" rx="2" fill="var(--awf-trim)"/>
      <polygon points="380,4 756,52 4,52" fill="var(--awf-roof)"/>
      <polyline points="4,52 380,4 756,52" fill="none" stroke="var(--awf-snow)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="380" cy="31" r="10" fill="var(--awf-amber)" opacity="0.88"/>
      <circle cx="380" cy="31" r="10" fill="none" stroke="var(--awf-trim)" stroke-width="2"/>
    </svg>
    <div class="awf-garland" aria-hidden="true">${lights}</div>
  </div>
  <div class="awf-facade">
    <div class="awf-facade-plaque">
      <h2 class="awf-house-title">${escapeHtml(houseTitle)}</h2>
      <span class="awf-lit-pill">${escapeHtml(litPill)}</span>
    </div>
    <div class="awf-windows-grid">${windows}</div>
  </div>
</div>`;
}

function renderLanguageSwitcher(localeCode, enPath = '') {
  const active = LOCALE_BY_CODE[localeCode] || LOCALE_BY_CODE[DEFAULT_LOCALE_CODE];
  const ariaLabel = active.nav ? active.nav.langAria : 'Choose language';
  const items = LOCALE_LIST.map((loc) => {
    const href = enPath && hasLocalePage(loc, enPath) ? localePath(loc.code, enPath) : localeHomePath(loc.code);
    const isCurrent = loc.code === active.code;
    return `<a href="${href}" class="awf-lang-option${isCurrent ? ' is-current' : ''}" data-awf-set-lang="${escapeHtml(loc.code)}" hreflang="${escapeHtml(loc.htmlLang)}"${isCurrent ? ' aria-current="true"' : ''}><span class="awf-lang-code">${escapeHtml(loc.shortLabel)}</span><span class="awf-lang-name">${escapeHtml(loc.nativeName)}</span></a>`;
  }).join('\n          ');

  return `<div class="awf-lang-picker" data-awf-lang-picker>
        <button type="button" class="awf-lang-btn" aria-expanded="false" aria-haspopup="menu" aria-label="${escapeHtml(ariaLabel)}">
          <span class="awf-lang-globe" aria-hidden="true">&#127760;</span>
          <span>${escapeHtml(active.shortLabel)}</span>
        </button>
        <div class="awf-lang-menu" role="menu" hidden>
          ${items}
        </div>
      </div>`;
}

function renderHeader(currentPath, localeCode = DEFAULT_LOCALE_CODE, enPath = '') {
  const loc = localeCode !== DEFAULT_LOCALE_CODE ? LOCALE_BY_CODE[localeCode] : null;
  const homeHref = localeHomePath(localeCode);
  const messagesHref = localeMessagesPath(localeCode);
  const hasLocBlog = Boolean(loc && loc.blogPosts && loc.blogPosts.length > 0);
  const blogHref = hasLocBlog ? localePath(localeCode, '/blog') : '/blog';
  const codeHref = localeCode !== DEFAULT_LOCALE_CODE ? `/code?lang=${encodeURIComponent(localeCode)}` : '/code';
  const nav = [
    { href: homeHref, label: loc ? loc.nav.create : 'Create a Calendar', isCta: true },
    { href: codeHref, label: loc ? loc.nav.enterCode : 'Enter Code' },
    { href: messagesHref, label: loc ? loc.nav.messages : 'Messages' },
    { href: blogHref, label: loc ? loc.nav.blog : 'Blog' },
    { href: '/pricing', label: 'Pricing' },
  ];
  const links = nav
    .map((item) => {
      const active = currentPath === item.href || (item.href === blogHref && currentPath.startsWith(`${blogHref}/`));
      const classes = [item.isCta ? 'nav-cta' : '', active ? 'is-active' : ''].filter(Boolean).join(' ');
      return `<a href="${item.href}"${classes ? ` class="${classes}"` : ''}${active ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`;
    })
    .join('\n          ');

  return `<header class="site-header">
    <div class="site-header-inner">
      <a class="site-brand" href="${homeHref}">
        <span class="awf-brand-mark" aria-hidden="true"><span class="awf-brand-pane"></span></span>
        <span>Advent With Friends</span>
      </a>
      <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="awf-site-nav" aria-label="Toggle navigation">${escapeHtml(loc ? loc.nav.menu : 'Menu')}</button>
      <nav id="awf-site-nav" class="site-nav" aria-label="Main navigation">
        ${links}
      </nav>
      ${renderLanguageSwitcher(localeCode, enPath)}
      <button type="button" class="awf-credits-cta" data-gf-login data-gf-if-guest aria-label="Sign in to claim free credits">&#10052; Sign in for 3 Free Credits</button>
      <a href="/account" class="awf-login-btn" data-gf-if-member hidden aria-label="Your Account and credits"><span data-awf-login-label>Account</span><span class="awf-account-credits-badge">&#10052; <span data-gf-credits>0</span></span></a>
      <button type="button" class="awf-login-btn" data-gf-logout data-gf-if-member hidden>Log out</button>
    </div>
  </header>`;
}

function renderFooter(siteConfig, localeCode = DEFAULT_LOCALE_CODE, enPath = '') {
  const loc = localeCode !== DEFAULT_LOCALE_CODE ? LOCALE_BY_CODE[localeCode] : null;
  const homeHref = localeHomePath(localeCode);
  const messagesHref = localeMessagesPath(localeCode);
  const hasLocBlog = Boolean(loc && loc.blogPosts && loc.blogPosts.length > 0);
  const blogHref = hasLocBlog ? localePath(localeCode, '/blog') : '/blog';
  const helpHref = hasLocBlog
    ? localePath(localeCode, '/blog/how-our-online-advent-calendar-works')
    : '/blog/how-our-online-advent-calendar-works';
  const privacyHref = loc && loc.legal ? localePath(localeCode, '/privacy-policy') : '/privacy-policy';
  const termsHref = loc && loc.legal ? localePath(localeCode, '/terms') : '/terms';
  const langLinks = LOCALE_LIST.map((item) => {
    const href = enPath ? localePath(item.code, enPath) : localeHomePath(item.code);
    const active = item.code === localeCode;
    return `<a href="${href}" data-awf-set-lang="${escapeHtml(item.code)}" hreflang="${escapeHtml(item.htmlLang)}"${active ? ' aria-current="page"' : ''}>${escapeHtml(item.nativeName)}</a>`;
  }).join(' &middot; ');

  return `<footer class="site-footer">
    <div class="site-footer-inner">
      <div>
        <strong>${escapeHtml(siteConfig.brandName)}</strong>
        <p>${escapeHtml(loc ? loc.footer.tagline : '24 winter windows for your friends to fill — 100% free, no sign-up required. Questions or takedowns:')} <a href="mailto:${escapeHtml(siteConfig.contactEmail)}">${escapeHtml(siteConfig.contactEmail)}</a></p>
      </div>
      <nav class="footer-links" aria-label="Footer navigation">
        <a href="${homeHref}">${escapeHtml(loc ? loc.footer.create : 'Create')}</a>
        <a href="/code">${escapeHtml(loc ? loc.footer.enterCode : 'Enter Code')}</a>
        <a href="/recover">${escapeHtml(loc ? loc.footer.recover : 'Owner Recovery')}</a>
        <a href="${messagesHref}">${escapeHtml(loc ? loc.footer.messages : 'Messages')}</a>
        <a href="${helpHref}">${escapeHtml(loc ? loc.footer.help : 'Help')}</a>
        <a href="${blogHref}">${escapeHtml(loc ? loc.footer.blog : 'Blog')}</a>
        <a href="/pricing">Pricing</a>
        <a href="/account">Account</a>
        <a href="/refund">Refund Policy</a>
        <a href="${privacyHref}">${escapeHtml(loc ? loc.footer.privacy : 'Privacy Policy')}</a>
        <a href="${termsHref}">${escapeHtml(loc ? loc.footer.terms : 'Terms of Service')}</a>
      </nav>
      <div class="footer-langs" aria-label="Languages">${langLinks}</div>
      <div>&copy; ${escapeHtml(siteConfig.year)} ${escapeHtml(siteConfig.brandName)}</div>
    </div>
  </footer>`;
}

function toolMount(toolKey, mode, fallbackHtml) {
  return `<!-- AWF_TOOL_START:${toolKey} -->\n<div class="app-container" data-gf-mode="${mode}">\n${fallbackHtml}\n</div>\n<!-- AWF_TOOL_END:${toolKey} -->`;
}

const EN_WALKTHROUGH = {
  brand: 'Advent With Friends',
  sub: '24 winter windows for friends · free, no app',
  ownerHouse: 'Maya’s house',
  litBadge: '6 / 24 lit',
  s1Title: 'Make your calendar',
  s1Body: 'Type your name, pick Brick Dusk, Pine Cabin, or Frost Stone, and tap Create. It takes about ten seconds.',
  s1NameLabel: 'Your name',
  s1NameVal: 'Maya',
  s1StyleLabel: 'Facade style',
  s1Themes: ['Brick Dusk', 'Pine Cabin', 'Frost Stone'],
  s1Btn: 'Create my winter house',
  s2Title: 'Send one link',
  s2Body: 'Share it to your group chats, copy it for your bio, or pass along your 10-character code when apps block external links.',
  s2StatusTitle: '6 windows lit so far',
  s2StatusSub: 'Window 1 opens Dec 1. Send your link to friends.',
  s2Btn: 'Copy invite link',
  s2Pills: ['Copy code', 'WhatsApp', 'Share'],
  s2CodeHint: 'Calendar code: 7K4M 9P2Q X8',
  s2CodeUrl: 'adventwithfriends.lat/code',
  s3Title: 'Friends fill the windows',
  s3Body: 'Each friend picks an empty window, chooses a festive icon, and writes a note up to 200 characters—no sign-up needed.',
  s3DoorMeta: 'Window 7 for Maya · Opens Dec 7',
  s3FromLabel: 'From',
  s3FromVal: 'Ava',
  s3NoteLabel: 'Your note',
  s3NoteVal: 'Merry Christmas! Movie night at mine on the 20th?',
  s3Cancel: 'Cancel',
  s3Submit: 'Light Window 7',
  s4Title: 'Open a window every day',
  s4Body: 'From December 1 to 24, tap that day’s glowing window after midnight in your timezone and read the note behind it.',
  s4TodayTitle: 'Today is Window 7',
  s4TodaySub: 'Windows 1–6 are unlocked to read anytime.',
  s4ModalDoor: 'Window 2 · Dec 2',
  s4ModalFrom: 'Noah',
  s4ModalNote: 'Remember the late-night hot chocolate walk? Best winter day.',
  s4ModalClose: 'Close',
  litNames: ['Lilly', 'Noah', 'Sam', 'Mia', 'Leo', 'Jake'],
};

const MINI_ICONS = ['⭐', '🎁', '🔔', '🎄', '❤️', '⛄', '☕', '🧦', '🦌', '🍪', '🕯️', '🧸'];

function renderMiniGrid(mode, litNames) {
  const cells = [];
  for (let d = 1; d <= 24; d++) {
    const icon = MINI_ICONS[(d - 1) % MINI_ICONS.length];
    if (mode === 'all-lit') {
      cells.push(`<span class="awf-pm-win is-lit"><i class="awf-pm-ico">${icon}</i><span class="awf-pm-day">${d}</span></span>`);
    } else if (mode === 'six-lit') {
      const isLit = d <= 6;
      const label = isLit && litNames[d - 1] ? `<small>${escapeHtml(litNames[d - 1])}</small>` : '';
      cells.push(
        isLit
          ? `<span class="awf-pm-win is-lit"><i class="awf-pm-ico">${icon}</i>${label}</span>`
          : `<span class="awf-pm-win"><span>${d}</span></span>`,
      );
    } else if (mode === 'select-7') {
      const isLit = d <= 6;
      const isActive = d === 7;
      cells.push(
        isLit
          ? `<span class="awf-pm-win is-lit"><i class="awf-pm-ico">${icon}</i></span>`
          : `<span class="awf-pm-win${isActive ? ' is-active' : ''}"><span>${d}</span></span>`,
      );
    } else {
      const isOpened = d <= 6;
      const isActive = d === 7;
      const label = isOpened && litNames[d - 1] ? `<small>${escapeHtml(litNames[d - 1])}</small>` : '';
      cells.push(
        isOpened
          ? `<span class="awf-pm-win is-opened"><i class="awf-pm-ico">${icon}</i>${label}</span>`
          : `<span class="awf-pm-win${isActive ? ' is-active' : ''}"><span>${d}</span></span>`,
      );
    }
  }
  return `<div class="awf-pm-house"><div class="awf-pm-garland"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div><div class="awf-pm-grid">${cells.join('')}</div></div>`;
}

function renderWalkthroughPhones(wt) {
  const names = wt.litNames || EN_WALKTHROUGH.litNames;
  return `<div class="awf-walkthrough-grid">
      <article class="awf-wt-step">
        <div class="awf-phone" aria-hidden="true">
          <div class="awf-phone-notch"></div>
          <div class="awf-phone-screen">
            <div class="awf-pm-top">
              <strong>${escapeHtml(wt.brand)}</strong>
              <span>${escapeHtml(wt.sub)}</span>
            </div>
            ${renderMiniGrid('all-lit', names)}
            <div class="awf-pm-card">
              <div class="awf-pm-label">${escapeHtml(wt.s1NameLabel)}</div>
              <div class="awf-pm-input">${escapeHtml(wt.s1NameVal)}</div>
              <div class="awf-pm-label">${escapeHtml(wt.s1StyleLabel)}</div>
              <div class="awf-pm-chips">
                <span class="is-on">${escapeHtml(wt.s1Themes[0])}</span>
                <span>${escapeHtml(wt.s1Themes[1])}</span>
                <span>${escapeHtml(wt.s1Themes[2])}</span>
              </div>
              <div class="awf-pm-cta">${escapeHtml(wt.s1Btn)}</div>
            </div>
          </div>
        </div>
        <div class="awf-wt-caption">
          <span class="awf-wt-num">&bull; 1</span>
          <div>
            <h3>${escapeHtml(wt.s1Title)}</h3>
            <p>${escapeHtml(wt.s1Body)}</p>
          </div>
        </div>
      </article>

      <article class="awf-wt-step">
        <div class="awf-phone" aria-hidden="true">
          <div class="awf-phone-notch"></div>
          <div class="awf-phone-screen">
            <div class="awf-pm-bar">
              <span>${escapeHtml(wt.ownerHouse)}</span>
              <span class="awf-pm-pill">${escapeHtml(wt.litBadge)}</span>
            </div>
            ${renderMiniGrid('six-lit', names)}
            <div class="awf-pm-card">
              <div class="awf-pm-notice">
                <strong>${escapeHtml(wt.s2StatusTitle)}</strong>
                <span>${escapeHtml(wt.s2StatusSub)}</span>
              </div>
              <div class="awf-pm-cta">${escapeHtml(wt.s2Btn)}</div>
              <div class="awf-pm-pills">
                <span>${escapeHtml(wt.s2Pills[0])}</span>
                <span>${escapeHtml(wt.s2Pills[1])}</span>
                <span>${escapeHtml(wt.s2Pills[2])}</span>
              </div>
              <div class="awf-pm-code">
                <strong>${escapeHtml(wt.s2CodeHint)}</strong>
                <span>${escapeHtml(wt.s2CodeUrl)}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="awf-wt-caption">
          <span class="awf-wt-num">&bull; 2</span>
          <div>
            <h3>${escapeHtml(wt.s2Title)}</h3>
            <p>${escapeHtml(wt.s2Body)}</p>
          </div>
        </div>
      </article>

      <article class="awf-wt-step">
        <div class="awf-phone" aria-hidden="true">
          <div class="awf-phone-notch"></div>
          <div class="awf-phone-screen awf-pm-screen--compact">
            ${renderMiniGrid('select-7', names)}
            <div class="awf-pm-card awf-pm-sheet">
              <div class="awf-pm-meta">${escapeHtml(wt.s3DoorMeta)}</div>
              <div class="awf-pm-stickers">
                <span>⭐</span>
                <span>🎁</span>
                <span>🔔</span>
                <span>🎄</span>
                <span>❤️</span>
                <span class="is-on">⛄</span>
                <span>☕</span>
                <span>🧦</span>
              </div>
              <div class="awf-pm-label">${escapeHtml(wt.s3FromLabel)}</div>
              <div class="awf-pm-input">${escapeHtml(wt.s3FromVal)}</div>
              <div class="awf-pm-label">${escapeHtml(wt.s3NoteLabel)}</div>
              <div class="awf-pm-textarea">${escapeHtml(wt.s3NoteVal)}</div>
              <div class="awf-pm-actions">
                <span class="awf-pm-ghost">${escapeHtml(wt.s3Cancel)}</span>
                <span class="awf-pm-cta awf-pm-cta--sm">${escapeHtml(wt.s3Submit)}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="awf-wt-caption">
          <span class="awf-wt-num">&bull; 3</span>
          <div>
            <h3>${escapeHtml(wt.s3Title)}</h3>
            <p>${escapeHtml(wt.s3Body)}</p>
          </div>
        </div>
      </article>

      <article class="awf-wt-step">
        <div class="awf-phone" aria-hidden="true">
          <div class="awf-phone-notch"></div>
          <div class="awf-phone-screen">
            <div class="awf-pm-bar">
              <span>${escapeHtml(wt.ownerHouse)}</span>
              <span class="awf-pm-pill">${escapeHtml(wt.litBadge)}</span>
            </div>
            ${renderMiniGrid('opened', names)}
            <div class="awf-pm-card awf-pm-card--dim">
              <div class="awf-pm-notice">
                <strong>${escapeHtml(wt.s4TodayTitle)}</strong>
                <span>${escapeHtml(wt.s4TodaySub)}</span>
              </div>
            </div>
            <div class="awf-pm-modal">
              <div class="awf-pm-modal-head">${escapeHtml(wt.s4ModalDoor)}</div>
              <div class="awf-pm-modal-note">
                <strong>&#9733; ${escapeHtml(wt.s4ModalFrom)}</strong>
                <p>${escapeHtml(wt.s4ModalNote)}</p>
              </div>
              <div class="awf-pm-modal-foot">${escapeHtml(wt.s4ModalClose)}</div>
            </div>
          </div>
        </div>
        <div class="awf-wt-caption">
          <span class="awf-wt-num">&bull; 4</span>
          <div>
            <h3>${escapeHtml(wt.s4Title)}</h3>
            <p>${escapeHtml(wt.s4Body)}</p>
          </div>
        </div>
      </article>
    </div>`;
}

function renderHomePage() {
  const fallbackHtml = `  <section class="awf-scene" data-theme="brick">
    <div class="awf-container">
      <div class="awf-scene-inner awf-scene-inner--home">
        <div class="awf-panel">
          <p class="awf-eyebrow">24 WINTER WINDOWS &middot; FREE &middot; NO LOGIN</p>
          <h1>Make an Advent Calendar Your Friends Fill</h1>
          <p class="awf-lead">Create a free online Advent calendar for friends. Share one link so they can leave surprise notes behind 24 windows, then open one each day from December 1 to 24.</p>
          <div class="awf-form-stack" aria-label="Create your winter house">
            <div>
              <label class="awf-label" for="awf-ssr-name">Your name</label>
              <input id="awf-ssr-name" class="awf-input" type="text" placeholder="e.g. Maya" disabled>
            </div>
            <div>
              <span class="awf-label">Facade style</span>
              <div class="awf-theme-chips">
                <span class="awf-theme-chip is-selected"><span class="awf-swatches"><span style="background:#2A2633"></span><span style="background:#6E352C"></span><span style="background:#EEDCC9"></span></span><span>Brick Dusk</span></span>
                <span class="awf-theme-chip"><span class="awf-swatches"><span style="background:#172620"></span><span style="background:#4A3528"></span><span style="background:#DDE6DD"></span></span><span>Pine Cabin</span></span>
                <span class="awf-theme-chip"><span class="awf-swatches"><span style="background:#232C38"></span><span style="background:#4F5D6B"></span><span style="background:#E6ECF2"></span></span><span>Frost Stone</span></span>
              </div>
            </div>
            <div>
              <label class="awf-label" for="awf-ssr-tz">Calendar time zone</label>
              <select id="awf-ssr-tz" class="awf-select" disabled><option>UTC</option></select>
            </div>
            <button type="button" class="awf-btn awf-btn-primary awf-btn-full" disabled>Create my winter house</button>
          </div>
          <div class="awf-sub-links">
            <a href="/code">Have a code? Open calendar</a>
            <a href="/recover">Recover owner access</a>
          </div>
          <noscript><p class="awf-alert awf-alert-warn" style="margin-top: 14px;">Enable JavaScript to create your interactive calendar, share links, and open December windows.</p></noscript>
        </div>
        ${winterHouseHeroSvg()}
      </div>
    </div>
  </section>`;

  return `${toolMount('awf-home', 'home', fallbackHtml)}

<section class="paper-section" aria-labelledby="how-it-works-heading">
  <div class="container">
    <h2 id="how-it-works-heading">How Your Winter House Works</h2>
    <p>Four simple steps from darkened dusk windows to 24 daily surprises.</p>
    ${renderWalkthroughPhones(EN_WALKTHROUGH)}

    <div class="paper-card" style="margin-top: 28px;" aria-labelledby="sample-window-heading">
      <p class="awf-badge awf-badge-amber" style="display: inline-block; margin-bottom: 10px;">Sample Unlocked Window &bull; Dec 14</p>
      <h2 id="sample-window-heading">What a Friend’s Note Looks Like Inside</h2>
      <div class="awf-stationery" style="margin: 16px 0;">
        <p class="awf-stationery-message">“Still thinking about our late-night drive with the heater broken and the music way too loud. Best night of the year.”</p>
        <p class="awf-stationery-from">From <strong>Jordan</strong> &bull; Window #14 unlocked at 00:00 EST</p>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 16px;">
        <a href="/advent-calendar-messages">See 24 copy-ready friend messages &rarr;</a>
        <a href="/blog/how-to-make-an-advent-calendar-online-2026">Watch the 2026 video tutorial &rarr;</a>
        <a href="/blog/find-and-open-my-advent-calendar">Find &amp; open my advent calendar &rarr;</a>
        <a href="/blog/online-vs-lego-advent-calendar-2026">2026 online vs. LEGO advent calendars &rarr;</a>
      </div>
    </div>
  </div>
</section>

<section class="paper-section" aria-labelledby="about-calendar-heading">
  <div class="container prose">
    <h2 id="about-calendar-heading">An Online Advent Calendar Made by Your Friends (2026)</h2>
    <p>An Advent calendar counts down the days from December 1 to Christmas Eve with a small surprise each day. Unlike store-bought boxed advent calendars, here that surprise is a personal message from someone you know. Your 2026 advent calendar online starts as a cozy winter house with 24 empty windows. Friends choose a numbered window, add their name, and leave a short note. Each filled window glows, giving you something to look forward to as December unfolds.</p>
    <p>You can make an advent calendar online for friends who live nearby or across different countries. Share it with your group chat, old classmates, family, or the people you wish you saw more often. Everyone contributes to the same house, so a collection of little memories becomes a gift you can return to throughout the month.</p>

    <h2>Start With a Name, a Theme, and a Timezone</h2>
    <p>Use the creator above to name your calendar and choose one of three house themes. Brick Dusk has warm brick and cream window frames, Pine Cabin brings forest greens and timber, and Frost Stone uses cool winter shades. Choose the timezone where you want your daily surprises to open. That setting belongs to the calendar, so friends in other countries follow the same schedule.</p>
    <p>After creating your house, save your private recovery code somewhere you can find it again. It restores owner access if you change devices or lose your browser session. Send friends the share link or the separate 10-character calendar code. Keep the recovery code for yourself, because it gives access to owner controls.</p>

    <h2>Help Friends Find Something Personal to Write</h2>
    <p>A note can be as simple as a moment you still laugh about, a thank-you for something small, or a wish for the year ahead. Mention the rainy walk, the perfectly timed phone call, or the snack everyone argued over. A specific detail gives your friend a reason to smile when that window opens.</p>
    <p>Each message has room for 200 characters, with a sender name of up to 40 characters. One browser can fill up to three windows on the same calendar. Invite several friends and let them pick different dates. If you need a starting point, browse the <a href="/advent-calendar-messages">24 Advent calendar message ideas</a> or use the inspiration button while writing a note.</p>

    <h2>Fill My Advent Calendar: How Friends Add a Note</h2>
    <p>Wondering how to fill my advent calendar window for a friend? Open the share link or the 10-character code you received, pick an empty numbered window, and write your note. Friends do not need an account. Already created your own house and looking for my advent calendar again? Use <a href="/code">Enter Code</a>, or read <a href="/blog/find-and-open-my-advent-calendar">how to find, open, and manage my advent calendar</a>.</p>

    <h2>Open Your December Windows</h2>
    <p>Window 1 unlocks at midnight on December 1 in your calendar’s timezone, window 2 on December 2, and so on through window 24. Return to your house to read the messages whose dates have arrived. Unlocked notes remain available to revisit, so missing a day still leaves you time to catch up.</p>
    <p>Friends can keep filling empty windows through December 24 in the calendar’s timezone. If someone fills an earlier date after it has unlocked, you can read that note when you refresh. A late start can still become a shared December tradition. Send the link with a short invitation explaining who the calendar is for and asking friends to choose an empty window.</p>

    <h2>Questions Before You Create</h2>
    <h3>What is a virtual Advent calendar?</h3>
    <p>A virtual Advent calendar is a browser-based 24-day December countdown with no app or shipping required. Here, friends fill your 24 winter windows with short personal notes, and you open one glowing window each day from December 1 to 24—even if December has already started.</p>
    <h3>Is this Advent calendar free?</h3>
    <p>Yes. Creating a calendar, choosing a house theme, sharing it, leaving notes, and reading your daily surprises are free. You can create your first house directly on this page.</p>
    <h3>Do friends need an account?</h3>
    <p>Friends can open your link and leave a note without signing up. You can also create and manage a calendar using your browser session and private recovery code. Save that code when your house is ready.</p>
    <h3>Who can read the messages?</h3>
    <p>The calendar owner can read a note once its date unlocks. A friend can review the notes written from their own browser. Other visitors can see which windows are filled, while the message contents stay private. Anyone with the share link can visit the house and fill available windows, so share it with the people you want to invite.</p>
    <h3>What if my friend only sent a code?</h3>
    <p>Go to <a href="/code">Enter Code</a> and type the 10-character code. Spaces, dashes, and letter case are handled automatically. If you need to restore your own calendar controls, use <a href="/recover">Owner Recovery</a> with both your calendar code and private recovery code. The <a href="/blog/how-our-online-advent-calendar-works">step-by-step guide</a> explains sharing, window dates, and recovery in more detail.</p>
  </div>
</section>`;
}

function renderAccountPage() {
  return `<section class="paper-section" aria-labelledby="account-heading">
  <div class="container" style="max-width:860px;">
    <h1 id="account-heading">Your Account &amp; Credits</h1>
    <p style="color:var(--paper-ink-muted);">Manage your Google sign-in profile, Winter Credits balance, daily check-in rewards, credit history, and purchase receipts.</p>

    <div class="paper-card" data-gf-if-guest style="margin:20px 0;">
      <h2>Sign in to view your account</h2>
      <p style="color:var(--paper-ink-muted);">Sign in with Google to receive <strong>3 starter credits</strong>, claim <strong>+1 daily check-in credit</strong>, sync your winter houses across devices, and view your credit history.</p>
      <button type="button" class="awf-btn awf-btn-primary" data-gf-login>Sign in with Google</button>
    </div>

    <div data-gf-if-member hidden>
      <div class="paper-card" style="margin:20px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
        <div style="display:flex;align-items:center;gap:14px;">
          <img data-gf-member-avatar alt="" width="48" height="48" style="border-radius:999px;object-fit:cover;background:#f3e8d8;">
          <div>
            <strong data-gf-member-name style="display:block;font-size:1.05rem;">Member</strong>
            <span data-gf-member-email style="color:var(--paper-ink-muted);font-size:0.9rem;"></span>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <a href="/pricing" class="awf-btn awf-btn-secondary awf-btn-sm">View Pricing</a>
          <button type="button" class="awf-btn awf-btn-secondary awf-btn-sm" data-gf-logout>Log out</button>
        </div>
      </div>

      <div class="paper-card" style="margin:20px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
        <div>
          <span style="display:block;font-size:0.86rem;color:var(--paper-ink-muted);">Current Balance</span>
          <strong style="font-size:1.7rem;">&#10052; <span data-gf-credits>0</span> Winter Credits</strong>
          <div style="font-size:0.84rem;color:var(--paper-ink-muted);margin-top:4px;">
            Bonus: <span data-gf-credits="gift">0</span> &middot; Purchased: <span data-gf-credits="paid">0</span>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="awf-btn awf-btn-primary" data-gf-checkin>Daily Check-in (+1 &#10052;)</button>
        </div>
      </div>

      <div class="paper-card" style="margin:20px 0;">
        <h2>Credit History</h2>
        <div id="awf-account-credits-list" style="margin-top:12px;color:var(--paper-ink-muted);font-size:0.92rem;">Loading credit history…</div>
      </div>

      <div class="paper-card" style="margin:20px 0;">
        <h2>Order History</h2>
        <div id="awf-account-orders-list" style="margin-top:12px;color:var(--paper-ink-muted);font-size:0.92rem;">Loading orders…</div>
      </div>

      <div class="paper-card" style="margin:20px 0;border-color:#e8c5c5;">
        <h2>Delete Account</h2>
        <p style="color:var(--paper-ink-muted);font-size:0.92rem;">To permanently delete your account, linked Google profile, and associated credit records, please email <a href="mailto:contact@adventwithfriends.lat?subject=Account%20Deletion%20Request">contact@adventwithfriends.lat</a> from your signed-in email address. We process deletion requests within 7 business days.</p>
      </div>
    </div>
  </div>
</section>`;
}

function renderRefundPage() {
  return `<section class="paper-section" aria-labelledby="refund-heading">
  <div class="container prose">
    <h1 id="refund-heading">Refund Policy</h1>
    <p>Effective date: December 8, 2026</p>
    <h2>1. One-Time Credit Packs</h2>
    <p>Advent With Friends sells optional one-time Winter Credit packs in USD. There are no recurring subscriptions and nothing renews automatically. Unused purchased credits never expire.</p>
    <h2>2. Eligibility for Refunds</h2>
    <p>If you purchased a Winter Credit pack by mistake or experienced a technical issue where credits were not delivered, you may request a refund within <strong>14 days</strong> of purchase for any unused credits.</p>
    <h2>3. How Refunds Affect Credits</h2>
    <p>When a full or partial refund is issued, the corresponding credits from that order are deducted proportionally from your account balance.</p>
    <h2>4. How to Request a Refund</h2>
    <p>Email <a href="mailto:contact@adventwithfriends.lat?subject=Refund%20Request">contact@adventwithfriends.lat</a> with your order ID (shown on your <a href="/account">Account</a> page or payment receipt) and the email address used at checkout. Approved refunds are returned to your original payment method within 5&ndash;10 business days depending on your card issuer or payment provider.</p>
  </div>
</section>`;
}

function renderPricingPage() {
  return `<section class="paper-section" aria-labelledby="pricing-heading">
  <div class="container">
    <p class="awf-badge awf-badge-amber" style="display:inline-block;margin-bottom:10px;">One-Time Payments in USD &bull; No Subscriptions &bull; Credits Never Expire</p>
    <h1 id="pricing-heading">Simple, One-Time Pricing</h1>
    <p class="awf-lead" style="max-width:720px;color:var(--paper-ink-muted);">Creating a 24-window winter house, switching among all 6 themes, sharing links or 10-character codes, leaving classic notes, and opening doors each day are <strong>100% free</strong>. Optional Winter Credits unlock keepsake photo uploads, glowing window wraps, Golden Calendars, and early peeks.</p>

    <div class="awf-alert awf-alert-info" data-gf-if-paid hidden style="margin:16px 0;">Payment successful! Your credits have been added to your balance.</div>
    <div class="awf-alert awf-alert-warn" data-gf-if-pending hidden style="margin:16px 0;">Your payment is still being confirmed. Credits will appear automatically once cleared.</div>

    <div class="paper-card" style="margin:20px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
      <div>
        <div data-gf-if-member hidden>
          <strong>Your Balance:</strong> &#10052; <span data-gf-credits style="font-size:1.25rem;font-weight:700;">0</span> credits
          <span style="color:var(--paper-ink-muted);font-size:0.9rem;margin-left:8px;">(Sign-up bonus &amp; daily check-in credits included)</span>
        </div>
        <div data-gf-if-guest>
          <strong style="font-size:1.05rem;">&#10052; Sign in first to claim your free Winter Credits!</strong>
          <p style="margin:4px 0 0;color:var(--paper-ink-muted);font-size:0.92rem;">Log in with Google to receive <strong>3 starter credits</strong> plus <strong>+1 free credit</strong> every day you check in.</p>
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="awf-btn awf-btn-secondary" data-gf-checkin data-gf-if-member hidden>Daily Check-in (+1 &#10052;)</button>
        <button type="button" class="awf-btn awf-btn-primary" data-gf-login data-gf-if-guest>Sign in with Google to Claim Credits</button>
      </div>
    </div>

    <div class="awf-alert awf-alert-warn" data-gf-if-paused="pay" hidden style="margin:18px 0;">
      <strong>Credit top-ups are not open yet.</strong> Paid checkout is currently paused while we finalize payment onboarding. In the meantime, sign in with Google and check in daily to earn free Winter Credits!
    </div>

    <h2 style="margin-top:28px;">One-Time Credit Packs</h2>
    <p style="color:var(--paper-ink-muted);">Pay once—nothing renews automatically, and unused credits never expire.</p>

    <div class="awf-pricing-grid">
      <article class="awf-pricing-card">
        <span class="awf-badge">Starter Pack</span>
        <h3>20 Winter Credits</h3>
        <div class="awf-price-row">
          <span class="awf-price-main" data-gf-price="credits-20"></span>
          <span class="awf-price-orig" data-gf-original-price="credits-20"></span>
          <span class="awf-price-discount" data-gf-discount="credits-20"></span>
        </div>
        <p style="color:var(--paper-ink-muted);font-size:0.92rem;">Enough for <strong>4 photo notes</strong> or <strong>4 Gold Foil</strong> glowing window wraps.</p>
        <div data-gf-if-open="pay">
          <button type="button" class="awf-btn awf-btn-primary awf-btn-full" data-gf-buy="credits-20">Buy 20 Credits</button>
        </div>
        <div data-gf-if-paused="pay" hidden>
          <button type="button" class="awf-btn awf-btn-secondary awf-btn-full" disabled>Not Open Yet</button>
        </div>
      </article>

      <article class="awf-pricing-card awf-pricing-card--featured">
        <span class="awf-badge awf-badge-amber">Most Popular</span>
        <h3>45 Winter Credits</h3>
        <div class="awf-price-row">
          <span class="awf-price-main" data-gf-price="credits-45"></span>
          <span class="awf-price-orig" data-gf-original-price="credits-45"></span>
          <span class="awf-price-discount" data-gf-discount="credits-45"></span>
        </div>
        <p style="color:var(--paper-ink-muted);font-size:0.92rem;">Upgrade a full <strong>Golden Calendar</strong> plus photo notes, early peeks, and Frosted/Aurora wraps.</p>
        <div data-gf-if-open="pay">
          <button type="button" class="awf-btn awf-btn-primary awf-btn-full" data-gf-buy="credits-45">Buy 45 Credits</button>
        </div>
        <div data-gf-if-paused="pay" hidden>
          <button type="button" class="awf-btn awf-btn-secondary awf-btn-full" disabled>Not Open Yet</button>
        </div>
      </article>

      <article class="awf-pricing-card">
        <span class="awf-badge">Best Value</span>
        <h3>100 Winter Credits</h3>
        <div class="awf-price-row">
          <span class="awf-price-main" data-gf-price="credits-100"></span>
          <span class="awf-price-orig" data-gf-original-price="credits-100"></span>
          <span class="awf-price-discount" data-gf-discount="credits-100"></span>
        </div>
        <p style="color:var(--paper-ink-muted);font-size:0.92rem;">Enough for multiple friend houses, 20 photo memories, or Deluxe keepsake wraps all season.</p>
        <div data-gf-if-open="pay">
          <button type="button" class="awf-btn awf-btn-primary awf-btn-full" data-gf-buy="credits-100">Buy 100 Credits</button>
        </div>
        <div data-gf-if-paused="pay" hidden>
          <button type="button" class="awf-btn awf-btn-secondary awf-btn-full" disabled>Not Open Yet</button>
        </div>
      </article>
    </div>

    <div class="paper-card" style="margin-top:24px;">
      <h2>What You Can Unlock With Credits</h2>
      <p style="color:var(--paper-ink-muted);margin-bottom:16px;">Every upgrade is unlocked using your Winter Credits—either earned for free via sign-up &amp; daily check-in, or topped up once checkout opens.</p>
      <div class="awf-pricing-grid" style="margin:12px 0 0;">
        <div class="awf-pricing-card" style="padding:18px;">
          <strong>&#128247; Photo Upload on a Note</strong>
          <span style="font-weight:700;color:var(--paper-accent);">5 Credits</span>
          <p style="margin:0;font-size:0.88rem;color:var(--paper-ink-muted);">Attach a keepsake photo to your Advent window. Automatically optimized and revealed when the door opens.</p>
        </div>
        <div class="awf-pricing-card" style="padding:18px;">
          <strong>&#10024; Gold Foil Window</strong>
          <span style="font-weight:700;color:var(--paper-accent);">5 Credits</span>
          <p style="margin:0;font-size:0.88rem;color:var(--paper-ink-muted);">Glowing gold foil frame &amp; unwrapping moment. Also lets you share a window already claimed by another friend.</p>
        </div>
        <div class="awf-pricing-card" style="padding:18px;">
          <strong>&#10052; Frosted Crystal Window</strong>
          <span style="font-weight:700;color:var(--paper-accent);">8 Credits</span>
          <p style="margin:0;font-size:0.88rem;color:var(--paper-ink-muted);">Icy crystal shimmer frame that stands out on the house facade. Supports shared windows.</p>
        </div>
        <div class="awf-pricing-card" style="padding:18px;">
          <strong>&#127756; Northern Lights Window</strong>
          <span style="font-weight:700;color:var(--paper-accent);">12 Credits</span>
          <p style="margin:0;font-size:0.88rem;color:var(--paper-ink-muted);">Aurora emerald-and-violet glowing glass for your most memorable December note.</p>
        </div>
        <div class="awf-pricing-card" style="padding:18px;">
          <strong>&#127873; Deluxe Keepsake Window</strong>
          <span style="font-weight:700;color:var(--paper-accent);">15 Credits</span>
          <p style="margin:0;font-size:0.88rem;color:var(--paper-ink-muted);">Our signature rose-and-gold luxury keepsake frame for extra-special holiday surprises.</p>
        </div>
        <div class="awf-pricing-card" style="padding:18px;">
          <strong>&#127968; Golden Calendar Upgrade</strong>
          <span style="font-weight:700;color:var(--paper-accent);">15 Credits</span>
          <p style="margin:0;font-size:0.88rem;color:var(--paper-ink-muted);">Turns all 24 windows of one winter house into gilded gold foil all season long.</p>
        </div>
        <div class="awf-pricing-card" style="padding:18px;">
          <strong>&#128064; Peek at Tomorrow’s Door</strong>
          <span style="font-weight:700;color:var(--paper-accent);">3 Credits</span>
          <p style="margin:0;font-size:0.88rem;color:var(--paper-ink-muted);">Calendar owners can take a 15-second early sneak peek at any filled future window.</p>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="paper-section" aria-labelledby="pricing-guide-heading">
  <div class="container prose">
    <h2 id="pricing-guide-heading">How Winter Credits Work</h2>
    <p>Advent With Friends is designed so anyone can create a 24-window December calendar, choose from all 6 house themes, share a link or 10-character code, leave classic notes, and open one door a day completely free. You never need a credit card or subscription to enjoy the full core experience.</p>
    <p>Optional <strong>Winter Credits</strong> let friends and calendar owners add extra keepsake touches—such as attaching a photo to a window, wrapping a note in glowing Gold Foil, Frosted Crystal, Northern Lights, or Deluxe Keepsake styles, upgrading an entire house to a Golden Calendar, or taking a 15-second early peek at tomorrow’s door.</p>

    <h2>Earn Free Credits Before Checkout Opens</h2>
    <p>Paid credit top-ups are currently paused while we finalize payment onboarding. In the meantime, every Google member receives <strong>3 free starter credits</strong> on sign-up and can claim <strong>+1 free credit every day</strong> via the Daily Check-in button above. Credits earned or purchased never expire.</p>

    <h2>Sharing a Window That’s Already Taken</h2>
    <p>When a popular date (like Dec 1 or Dec 24) has already been claimed by another friend, you can still add your own surprise to that same window by choosing any glowing paid window style (starting at 5 credits). Both notes—and any attached photos—are revealed together when the calendar owner opens that window.</p>

    <h2>Pricing FAQ</h2>
    <h3>Is there any subscription or recurring charge?</h3>
    <p>No. Every credit pack is a one-time purchase. Nothing ever renews automatically.</p>

    <h3>Do unused Winter Credits expire?</h3>
    <p>No. Purchased Winter Credits never expire and can be used across any calendar you create or contribute to.</p>

    <h3>Can I attach a photo to a note for free?</h3>
    <p>Classic text notes (up to 200 characters + 12 window icons) are always free. Attaching a keepsake photo costs 5 Winter Credits, which you can unlock using free check-in credits or a one-time pack once checkout opens.</p>
  </div>
</section>`;
}

function renderMessagesPage() {
  const groupsHtml = MESSAGE_GROUPS.map(
    (group) => `<section id="${escapeHtml(group.id)}" style="margin-top: 36px;">
    <h2>${escapeHtml(group.title)}</h2>
    <p>${escapeHtml(group.description)}</p>
    <div class="messages-grid">
      ${group.messages
        .map(
          (msg, idx) => `<article class="message-card">
        <p>${escapeHtml(msg)}</p>
        <div class="message-card-footer">
          <span class="awf-mono" style="font-size: 0.8rem; color: var(--paper-ink-muted);">${msg.length}/200 chars</span>
          <button type="button" class="btn btn-secondary awf-btn-sm copy-btn" data-copy-text="${escapeHtml(msg)}" aria-label="Copy ${escapeHtml(group.title)} note ${idx + 1}">Copy</button>
        </div>
      </article>`,
        )
        .join('\n      ')}
    </div>
  </section>`,
  ).join('\n\n');

  return `<section class="paper-section">
  <div class="container">
    <nav class="awf-breadcrumb" aria-label="Breadcrumb" style="font-size: 0.86rem; color: var(--paper-ink-muted); margin-bottom: 12px;">
      <a href="/">Home</a> <span aria-hidden="true">/</span> <span aria-current="page">Advent Calendar Messages</span>
    </nav>
    <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Copy-Ready Inspiration</p>
    <h1>24 Advent Calendar Messages for Friends</h1>
    <p>Stuck staring at a blank December window? Every note below fits neatly within our 200-character limit. Copy one as-is or tweak it with your own inside details.</p>
    <p>Copy a note, go back to the invite your friend sent, and paste it into an available window. If you only have a share code, <a href="/code">open the calendar with that code</a>.</p>
    <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px;" aria-label="Message categories">
      ${MESSAGE_GROUPS.map((g) => `<a class="btn btn-secondary awf-btn-sm" href="#${escapeHtml(g.id)}">${escapeHtml(g.title)}</a>`).join('\n      ')}
    </div>

    ${groupsHtml}

    <div class="paper-card" style="margin-top: 36px;">
      <h2>How to Personalize Advent Calendar Messages for Friends</h2>
      <ul>
        <li><strong>Anchor it to one shared memory:</strong> Swap generic holiday lines for a specific trip, rainy walk, late-night snack, or class you survived together.</li>
        <li><strong>Drop in a nickname or inside detail:</strong> Changing two or three words—like their favorite coffee order or a running joke—makes a template feel unmistakably yours.</li>
        <li><strong>Keep it crisp (under 200 characters):</strong> Short, warm notes read cleanly inside each December window and leave room for a quick sign-off.</li>
      </ul>
    </div>

    <div class="paper-card" style="margin-top: 28px; text-align: center;">
      <h2>Ready to gather notes from your own circle?</h2>
      <p>Set up a 24-window winter house in under a minute and share it with your friends—completely free.</p>
      <a class="btn awf-btn-paper-primary" href="/">Build your own winter house</a>
    </div>
  </div>
</section>`;
}

function renderBlogIndexPage(localeCode = DEFAULT_LOCALE_CODE) {
  const loc = localeCode !== DEFAULT_LOCALE_CODE ? LOCALE_BY_CODE[localeCode] : null;
  const posts = loc?.blogPosts || BLOG_POSTS;
  const ui = loc?.blogUi;
  const homeHref = localeHomePath(localeCode);
  const cards = posts.map(
    (post) => `<article class="paper-card">
    <p style="font-size: 0.85rem; color: var(--paper-ink-muted); margin-bottom: 8px;">
      <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(post.publishedAt)}</time> &bull; ${escapeHtml(post.readTime)}
    </p>
    <h2><a href="${localePath(localeCode, `/blog/${post.slug}`)}">${escapeHtml(post.title)}</a></h2>
    <p>${escapeHtml(post.summary)}</p>
    <a href="${localePath(localeCode, `/blog/${post.slug}`)}">${escapeHtml(ui ? ui.readArticle : 'Read article →')}</a>
  </article>`,
  ).join('\n  ');

  return `<section class="paper-section">
  <div class="container">
    <h1>${escapeHtml(ui ? ui.indexH1 : 'Blog')}</h1>
    <p>${escapeHtml(ui ? ui.indexLead : 'Learn how to create and share your calendar, open your friends’ notes, and restore owner access.')}</p>

    <div class="blog-grid" style="margin-top: 24px;">
      ${cards}
    </div>

    <div class="paper-card" style="margin-top: 32px; text-align: center;">
      <h2>${escapeHtml(ui ? ui.ctaIndexHeading : 'Build your 24 winter windows today')}</h2>
      <p>${escapeHtml(ui ? ui.ctaIndexBody : 'Completely free, zero sign-up, and ready to share in seconds.')}</p>
      <a class="btn awf-btn-paper-primary" href="${homeHref}">${escapeHtml(ui ? ui.ctaBtn : 'Make your winter house')}</a>
    </div>
  </div>
</section>`;
}

function renderBlogArticlePage(post, origin, localeCode = DEFAULT_LOCALE_CODE) {
  const loc = localeCode !== DEFAULT_LOCALE_CODE ? LOCALE_BY_CODE[localeCode] : null;
  const ui = loc?.blogUi;
  const homeHref = localeHomePath(localeCode);
  const blogHref = localePath(localeCode, '/blog');
  const postUrl = canonicalUrl(origin, localePath(localeCode, `/blog/${post.slug}`));
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    inLanguage: (LOCALE_BY_CODE[localeCode] || LOCALE_BY_CODE[DEFAULT_LOCALE_CODE]).htmlLang,
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
    author: {
      '@type': 'Organization',
      name: 'Advent With Friends',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Advent With Friends',
      url: `${origin.replace(/\/+$/, '')}/`,
    },
    image: `${origin.replace(/\/+$/, '')}/og-winter-windows.svg`,
  };

  return {
    schema,
    bodyHtml: `<section class="paper-section">
  <div class="container">
    <article class="paper-article prose">
      <p><a href="${blogHref}">${escapeHtml(ui ? ui.backToBlog : '← Back to Blog')}</a></p>
      <p style="font-size: 0.9rem; color: var(--paper-ink-muted);">
        <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(post.publishedAt)}</time> &bull; ${escapeHtml(post.readTime)}
      </p>
      <h1>${escapeHtml(post.title)}</h1>
      <p style="font-size: 1.1rem; color: var(--paper-ink-muted);">${escapeHtml(post.description)}</p>

      <div>
        ${post.bodyHtml}
      </div>

      <div class="paper-card" style="margin-top: 36px; text-align: center;">
        <h2>${escapeHtml(ui ? ui.ctaPostHeading : 'Start your own winter house')}</h2>
        <p>${escapeHtml(ui ? ui.ctaPostBody : 'Create a free 24-door calendar, share one link or 10-character code, and wake up to a new friend note each morning.')}</p>
        <a class="btn awf-btn-paper-primary" href="${homeHref}">${escapeHtml(ui ? ui.ctaBtn : 'Make your winter house')}</a>
      </div>
    </article>
  </div>
</section>`,
  };
}

function renderLocalizedLegalPage(legalEntry) {
  return `<section class="paper-section">
  <div class="container">
    <article class="paper-article prose">
      <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">${escapeHtml(legalEntry.eyebrow)}</p>
      <h1>${escapeHtml(legalEntry.h1)}</h1>
      <p style="color: var(--paper-ink-muted);">${escapeHtml(legalEntry.effectiveDate)}</p>
      ${legalEntry.bodyHtml}
    </article>
  </div>
</section>`;
}

function renderPrivacyPage() {
  return `<section class="paper-section">
  <div class="container">
    <article class="paper-article prose">
      <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Legal</p>
      <h1>Privacy Policy</h1>
      <p style="color: var(--paper-ink-muted);">Effective Date: December 2, 2026</p>

      <p>Advent With Friends (<code>adventwithfriends.lat</code>) is a 100% free collaborative online advent calendar. We keep data collection minimal and transparent so you can share December notes with friends without creating an account.</p>

      <h2>1. Information We Store</h2>
      <ul>
        <li><strong>Server-stored calendar details:</strong> Your calendar title, chosen winter house style, IANA timezone, 10-character share code, and a cryptographic hash of your private owner recovery code are stored on our server so your house stays reachable across sessions.</li>
        <li><strong>Server-stored friend notes:</strong> The door number (1–24), required sender display name (1–40 characters), chosen festive icon, and short message text (up to 200 characters) submitted by visitors are stored on our server.</li>
        <li><strong>Browser sessions:</strong> Random session tokens stored in your browser so the calendar owner can manage their house and each note writer can review or delete their own note without an email login.</li>
        <li><strong>Optional Google account:</strong> If you choose Google sign-in, Google provides your email address, name, and profile picture for your site account. Your calendar owner access continues to use its separate browser session and private recovery code.</li>
        <li><strong>Usage analytics:</strong> PVUV and Google Analytics measure page views and interactions, including browser, device, and referral information. Google Analytics may use cookies to distinguish visits. Essential technical logs also help prevent spam and abuse.</li>
      </ul>

      <h2>2. Google Sign-In &amp; Payment Processing</h2>
      <ul>
        <li><strong>Optional Google Sign-In</strong>: You can create or fill a calendar without signing in. If you choose to sign in with Google, we store your Google account ID, display name, email address, and profile avatar to sync your calendars, track your Winter Credits balance, and show your credit and order history on <a href="/account">/account</a>.</li>
        <li><strong>Payments</strong>: Optional one-time Winter Credit purchases are processed securely by our configured third-party payment processor (such as Stripe or other enabled checkout providers). Advent With Friends never sees or stores your full payment card number or CVV; we only store order IDs, payment status, and credit ledger entries.</li>
        <li>We do not sell personal data or share your notes with third-party data brokers.</li>
      </ul>

      <h2>3. Note Privacy &amp; Deletion Controls</h2>
      <p>Calendar owners can read a note after December <code>n</code> at 00:00 in the calendar’s configured timezone. Writers can review their own notes from the browser used to submit them. Other visitors can see which windows are filled and leave notes in empty windows. Share your calendar link or 10-character code with the people you want to invite.</p>
      <p>Writers can delete their own notes from their browser session, and calendar owners can remove individual notes or delete an entire calendar at any time (including after restoring access via <a href="/recover">owner recovery</a>). Deleting an entire calendar makes it unavailable and removes its active door notes from the database, while the calendar metadata record remains marked with a deleted status.</p>

      <h2>4. Contact</h2>
      <p>For privacy questions or removal requests, email <a href="mailto:contact@adventwithfriends.lat">contact@adventwithfriends.lat</a>.</p>
    </article>
  </div>
</section>`;
}

function renderTermsPage() {
  return `<section class="paper-section">
  <div class="container">
    <article class="paper-article prose">
      <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Legal</p>
      <h1>Terms of Service</h1>
      <p style="color: var(--paper-ink-muted);">Effective Date: December 2, 2026</p>

      <p>By creating, viewing, or contributing to a calendar on Advent With Friends (<code>adventwithfriends.lat</code>), you agree to these simple terms.</p>

      <h2>1. Free Core Service &amp; Optional One-Time Credits</h2>
      <p>Creating a 24-window calendar, sharing links or codes, leaving classic notes, and opening doors daily are free. Optional one-time Winter Credit packs are available on <a href="/pricing">/pricing</a> for keepsake upgrades (photo uploads, glowing window styles, Golden Calendars, and early peeks). There are no recurring subscriptions; see our <a href="/refund">Refund Policy</a> for refund eligibility. Features are provided on an “as-is” and “as-available” basis.</p>

      <h2>2. Content Guidelines</h2>
      <p>You are responsible for the calendar titles, sender names, and notes you submit. You agree not to post:</p>
      <ul>
        <li>Harassment, hate speech, threats, or bullying directed at any person.</li>
        <li>Private personal information (such as phone numbers, home addresses, or financial credentials) without consent.</li>
        <li>Spam, automated bulk submissions, phishing links, or unlawful material.</li>
      </ul>

      <h2>3. Ownership, Moderation &amp; Takedowns</h2>
      <p>You keep ownership of the messages you write. By submitting a note to a shared calendar, you grant Advent With Friends permission to store and display that note to visitors of that calendar according to its December unlock schedule.</p>
      <p>Calendar owners may delete individual notes or close and delete their entire calendar. We also reserve the right to remove abusive calendars or notes that violate these terms. To report abuse or request a takedown, contact <a href="mailto:contact@adventwithfriends.lat">contact@adventwithfriends.lat</a>.</p>

      <h2>4. Availability</h2>
      <p>While we aim to keep every winter house reachable throughout the holiday season, we cannot guarantee uninterrupted uptime and recommend keeping a copy of any messages you wish to preserve permanently.</p>
    </article>
  </div>
</section>`;
}

function renderCalendarPage() {
  const fallbackHtml = `  <div class="awf-panel">
    <p class="awf-lead">Open a friend’s original invite link to load their 24-window winter house, or <a href="/code">Enter a 10-character code</a> to jump straight in.</p>
    <p>Do not have a link yet? <a href="/">Create your own winter house</a> in under a minute.</p>
    <noscript><p class="awf-alert awf-alert-warn">JavaScript is required to view windows, leave notes, and unlock December doors.</p></noscript>
  </div>`;

  return `<section class="awf-scene" data-theme="brick">
  <div class="awf-scene-inner">
    <div class="container">
      <div style="margin-bottom: 16px;">
        <h1 style="color: #FBF7F0;">Open an Advent Calendar</h1>
        <p style="color: #EEDCC9; margin: 0;">Pick any empty window to leave a surprise note through December 24 in the calendar’s timezone. After a window’s December date arrives, the calendar owner can read it; writers can review their own notes from the same browser, while other visitors’ messages stay private.</p>
      </div>
      ${toolMount('awf-calendar', 'calendar', fallbackHtml)}
      <script type="application/json" id="awf-messages-data">${safeJsonScript({ categories: MESSAGE_GROUPS })}</script>
    </div>
  </div>
</section>`;
}

function renderCodePage() {
  const fallbackHtml = `  <div class="paper-card awf-center-card">
    <h2>Enter Your 10-Character Calendar Code</h2>
    <p>Paste or type the code from your friend to jump straight to their winter house.</p>
    <noscript><p class="awf-alert awf-alert-warn">Enable JavaScript to look up a calendar code.</p></noscript>
  </div>`;

  return `<section class="paper-section">
  <div class="container">
    <div class="prose" style="text-align: center; margin-bottom: 24px;">
      <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Direct Code Lookup</p>
      <h1>Open an Advent Calendar With a Code</h1>
      <p>Social apps sometimes block clickable links. Type your friend’s 10-character code below to open their winter house right away.</p>
      <p><a href="/blog/how-our-online-advent-calendar-works#open-with-code">Help with opening a calendar</a></p>
    </div>

    ${toolMount('awf-code', 'code', fallbackHtml)}

    <div class="cards-grid" style="margin-top: 32px;">
      <article class="paper-card">
        <h2>Where do I find a calendar code?</h2>
        <p>Every winter house creator receives a ${SHARE_ID_LENGTH}-character code right below their share link (for example, <code>7K4M 9P2X QW</code>). Ask your friend to copy it from their share screen or group chat post.</p>
      </article>
      <article class="paper-card">
        <h2>Tips for typing it</h2>
        <ul>
          <li>Spaces, dashes, and uppercase or lowercase letters are ignored automatically.</li>
          <li>The character set we use for ${SHARE_ID_LENGTH}-character codes (<code>${escapeHtml(SHARE_ID_ALPHABET)}</code>) never uses <code>0</code>, <code>O</code>, <code>1</code>, or <code>I</code>, so you will not mix up look-alike characters.</li>
        </ul>
      </article>
    </div>
  </div>
</section>`;
}

function renderRecoverPage() {
  const fallbackHtml = `  <div class="paper-card awf-center-card">
    <h2>Restore Owner Controls</h2>
    <p>Enter your calendar’s 10-character share code and the separate private recovery code saved when you built your house.</p>
    <noscript><p class="awf-alert awf-alert-warn">Enable JavaScript to verify your recovery code and restore owner access.</p></noscript>
  </div>`;

  return `<section class="paper-section">
  <div class="container">
    <div class="prose" style="text-align: center; margin-bottom: 24px;">
      <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Owner Access</p>
      <h1>Recover Calendar Owner Access</h1>
      <p>Switched phones, cleared cookies, or opened a private browser window? Restore full owner controls with your private recovery code.</p>
      <p><a href="/blog/how-our-online-advent-calendar-works#recover-owner-access">Help with recovering owner access</a></p>
    </div>

    ${toolMount('awf-recover', 'recover', fallbackHtml)}

    <div class="cards-grid" style="margin-top: 32px;">
      <article class="paper-card">
        <h2>How your private recovery code works</h2>
        <p>When you create a calendar without signing up, we generate a separate private recovery code just for you and never include it in your friend share link. Entering both your share code and that recovery code attaches a fresh owner session to your current browser.</p>
      </article>
      <article class="paper-card">
        <h2>Only trying to visit a friend’s house?</h2>
        <p>You do not need a recovery code to fill an empty window (through December 24 in the calendar’s timezone) or to review notes you wrote from the same browser. Only the calendar owner can read other friends’ unlocked messages. Head to <a href="/code">open a calendar with a code</a> using your friend’s 10-character share code instead.</p>
      </article>
    </div>
  </div>
</section>`;
}

function renderLocalizedHomePage(loc) {
  const h = loc.home;
  const t = loc.themes;
  const toolKey = `awf-home-${loc.code}`;
  const messagesHref = localeMessagesPath(loc.code);
  const fallbackHtml = `  <section class="awf-scene" data-theme="brick">
    <div class="awf-container">
      <div class="awf-scene-inner awf-scene-inner--home">
        <div class="awf-panel">
          <p class="awf-eyebrow">${escapeHtml(h.eyebrow)}</p>
          <h1>${escapeHtml(h.h1)}</h1>
          <p class="awf-lead">${escapeHtml(h.lead)}</p>
          <div class="awf-form-stack" aria-label="${escapeHtml(h.createBtn)}">
            <div>
              <label class="awf-label" for="awf-ssr-name">${escapeHtml(h.nameLabel)}</label>
              <input id="awf-ssr-name" class="awf-input" type="text" placeholder="${escapeHtml(h.namePlaceholder)}" disabled>
            </div>
            <div>
              <span class="awf-label">${escapeHtml(h.facadeLabel)}</span>
              <div class="awf-theme-chips">
                <span class="awf-theme-chip is-selected"><span class="awf-swatches"><span style="background:#2A2633"></span><span style="background:#6E352C"></span><span style="background:#EEDCC9"></span></span><span>${escapeHtml(t.brick.name)}</span></span>
                <span class="awf-theme-chip"><span class="awf-swatches"><span style="background:#172620"></span><span style="background:#4A3528"></span><span style="background:#DDE6DD"></span></span><span>${escapeHtml(t.pine.name)}</span></span>
                <span class="awf-theme-chip"><span class="awf-swatches"><span style="background:#232C38"></span><span style="background:#4F5D6B"></span><span style="background:#E6ECF2"></span></span><span>${escapeHtml(t.frost.name)}</span></span>
              </div>
            </div>
            <div>
              <label class="awf-label" for="awf-ssr-tz">${escapeHtml(h.timezoneLabel)}</label>
              <select id="awf-ssr-tz" class="awf-select" disabled><option>${escapeHtml(loc.defaultTimezone)}</option></select>
            </div>
            <button type="button" class="awf-btn awf-btn-primary awf-btn-full" disabled>${escapeHtml(h.createBtn)}</button>
          </div>
          <div class="awf-sub-links">
            <a href="/code">${escapeHtml(h.haveCode)}</a>
            <a href="/recover">${escapeHtml(h.recoverLink)}</a>
          </div>
          <noscript><p class="awf-alert awf-alert-warn" style="margin-top: 14px;">${escapeHtml(h.noscript)}</p></noscript>
        </div>
        ${winterHouseHeroSvg(loc)}
      </div>
    </div>
  </section>`;

  const stepIcons = [
    '<svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><path d="M10 21 L20 12 L30 21 V31 H10 Z" fill="#6E352C"/><path d="M16 31 V23 A4 4 0 0 1 24 23 V31 Z" fill="#F6C36B"/></svg>',
    '<svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><rect x="8" y="14" width="24" height="12" rx="4" fill="#6E352C" stroke="#F6C36B" stroke-width="1.5"/><text x="20" y="23" text-anchor="middle" font-family="monospace" font-size="9" fill="#F6C36B">7K4M</text></svg>',
    '<svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><path d="M13 30 V18 A7 7 0 0 1 27 18 V30 Z" fill="#F6C36B" stroke="#EEDCC9" stroke-width="2"/></svg>',
    '<svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><rect x="9" y="11" width="22" height="20" rx="3" fill="#6E352C" stroke="#EEDCC9" stroke-width="1.5"/><text x="20" y="25" text-anchor="middle" font-family="Georgia, serif" font-size="11" font-weight="700" fill="#F6C36B">14</text></svg>',
  ];

  const stepsHtml = (h.steps || [])
    .map(
      (step, idx) => `<article class="paper-card">
        <div aria-hidden="true" style="margin-bottom: 12px;">
          ${stepIcons[idx] || stepIcons[0]}
        </div>
        <h3>${escapeHtml(step.title)}</h3>
        <p>${escapeHtml(step.body)}</p>
      </article>`,
    )
    .join('\n      ');

  const sampleLinksHtml = h.sampleLinks
    .map((item) => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.text)} &rarr;</a>`)
    .join('\n        ');

  const faqsHtml = h.faqs
    .map((faq) => {
      const answerHtml = faq.a
        ? escapeHtml(faq.a)
        : `${escapeHtml(faq.aPrefix)}<a href="${escapeHtml(faq.aLink1Href)}">${escapeHtml(faq.aLink1Text)}</a>${escapeHtml(faq.aMid)}<a href="${escapeHtml(faq.aLink2Href)}">${escapeHtml(faq.aLink2Text)}</a>${escapeHtml(faq.aSuffix)}`;
      return `    <h3>${escapeHtml(faq.q)}</h3>\n    <p>${answerHtml}</p>`;
    })
    .join('\n');

  return `${toolMount(toolKey, 'home', fallbackHtml)}

<section class="paper-section" aria-labelledby="how-it-works-heading">
  <div class="container">
    <h2 id="how-it-works-heading">${escapeHtml(h.howHeading)}</h2>
    <p>${escapeHtml(h.howSub)}</p>
    ${h.walkthrough ? renderWalkthroughPhones(h.walkthrough) : `<div class="cards-grid">\n      ${stepsHtml}\n    </div>`}

    <div class="paper-card" style="margin-top: 28px;" aria-labelledby="sample-window-heading">
      <p class="awf-badge awf-badge-amber" style="display: inline-block; margin-bottom: 10px;">${escapeHtml(h.sampleBadge)}</p>
      <h2 id="sample-window-heading">${escapeHtml(h.sampleHeading)}</h2>
      <div class="awf-stationery" style="margin: 16px 0;">
        <p class="awf-stationery-message">${escapeHtml(h.sampleQuote)}</p>
        <p class="awf-stationery-from">${h.sampleFrom}</p>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 16px;">
        ${sampleLinksHtml}
      </div>
    </div>
  </div>
</section>

<section class="paper-section" aria-labelledby="about-calendar-heading">
  <div class="container prose">
    <h2 id="about-calendar-heading">${escapeHtml(h.aboutHeading)}</h2>
    <p>${escapeHtml(h.aboutP1)}</p>
    <p>${escapeHtml(h.aboutP2)}</p>

    <h2>${escapeHtml(h.startHeading)}</h2>
    <p>${escapeHtml(h.startP1)}</p>
    <p>${escapeHtml(h.startP2)}</p>

    <h2>${escapeHtml(h.writeHeading)}</h2>
    <p>${escapeHtml(h.writeP1)}</p>
    <p>${escapeHtml(h.writeP2Prefix)}<a href="${messagesHref}">${escapeHtml(h.writeP2LinkText)}</a>${escapeHtml(h.writeP2Suffix)}</p>

    <h2>${escapeHtml(h.fillHeading)}</h2>
    <p>${escapeHtml(h.fillP1)}</p>

    <h2>${escapeHtml(h.openHeading)}</h2>
    <p>${escapeHtml(h.openP1)}</p>
    <p>${escapeHtml(h.openP2)}</p>

    <h2>${escapeHtml(h.faqHeading)}</h2>
${faqsHtml}
  </div>
</section>`;
}

function renderLocalizedMessagesPage(loc) {
  const m = loc.messagesPage;
  const homeHref = localeHomePath(loc.code);
  const groupsHtml = m.groups
    .map(
      (group) => `<section id="${escapeHtml(group.id)}" style="margin-top: 36px;">
    <h2>${escapeHtml(group.title)}</h2>
    <p>${escapeHtml(group.description)}</p>
    <div class="messages-grid">
      ${group.messages
        .map(
          (msg, idx) => `<article class="message-card">
        <p>${escapeHtml(msg)}</p>
        <div class="message-card-footer">
          <span class="awf-mono" style="font-size: 0.8rem; color: var(--paper-ink-muted);">${msg.length}/200 ${escapeHtml(m.charsUnit)}</span>
          <button type="button" class="btn btn-secondary awf-btn-sm copy-btn" data-copy-text="${escapeHtml(msg)}" data-copied-label="${escapeHtml(m.copiedBtn)}" aria-label="${escapeHtml(m.copyBtn)} ${escapeHtml(group.title)} ${idx + 1}">${escapeHtml(m.copyBtn)}</button>
        </div>
      </article>`,
        )
        .join('\n      ')}
    </div>
  </section>`,
    )
    .join('\n\n');

  return `<section class="paper-section">
  <div class="container">
    <nav class="awf-breadcrumb" aria-label="Breadcrumb" style="font-size: 0.86rem; color: var(--paper-ink-muted); margin-bottom: 12px;">
      <a href="${homeHref}">${escapeHtml(m.breadcrumbHome)}</a> <span aria-hidden="true">/</span> <span aria-current="page">${escapeHtml(m.breadcrumbCurrent)}</span>
    </nav>
    <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">${escapeHtml(m.eyebrow)}</p>
    <h1>${escapeHtml(m.h1)}</h1>
    <p>${escapeHtml(m.intro1)}</p>
    <p>${escapeHtml(m.intro2Prefix)}<a href="/code">${escapeHtml(m.intro2LinkText)}</a>${escapeHtml(m.intro2Suffix)}</p>
    <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px;" aria-label="${escapeHtml(m.breadcrumbCurrent)}">
      ${m.groups.map((g) => `<a class="btn btn-secondary awf-btn-sm" href="#${escapeHtml(g.id)}">${escapeHtml(g.title)}</a>`).join('\n      ')}
    </div>

    ${groupsHtml}

    <div class="paper-card" style="margin-top: 36px;">
      <h2>${escapeHtml(m.tipsHeading)}</h2>
      <ul>
        ${m.tips.map((tip) => `<li>${tip}</li>`).join('\n        ')}
      </ul>
    </div>

    <div class="paper-card" style="margin-top: 28px; text-align: center;">
      <h2>${escapeHtml(m.ctaHeading)}</h2>
      <p>${escapeHtml(m.ctaBody)}</p>
      <a class="btn awf-btn-paper-primary" href="${homeHref}">${escapeHtml(m.ctaBtn)}</a>
    </div>
  </div>
</section>`;
}

function buildHead({
  title,
  description,
  canonical,
  noindex,
  ogTitle,
  ogDescription,
  ogType,
  ogImage,
  cssFilename,
  scriptFilename,
  runtimeFilename,
  hreflangLinks,
  schema,
}) {
  const lines = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    noindex
      ? '<meta name="robots" content="noindex, nofollow">'
      : `<link rel="canonical" href="${escapeHtml(canonical)}">`,
  ];

  if (!noindex && Array.isArray(hreflangLinks) && hreflangLinks.length > 0) {
    for (const item of hreflangLinks) {
      lines.push(`<link rel="alternate" hreflang="${escapeHtml(item.hreflang)}" href="${escapeHtml(item.href)}">`);
    }
  }

  lines.push(
    '<meta property="og:site_name" content="Advent With Friends">',
    `<meta property="og:type" content="${escapeHtml(ogType || 'website')}">`,
    `<meta property="og:title" content="${escapeHtml(ogTitle || title)}">`,
    `<meta property="og:description" content="${escapeHtml(ogDescription || description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="icon" type="image/svg+xml" href="/favicon.svg">',
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Lora:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">',
    `<link rel="stylesheet" href="/${escapeHtml(cssFilename)}">`,
    `<script defer src="/${escapeHtml(scriptFilename)}"></script>`,
  );

  if (runtimeFilename) {
    lines.push(`<script defer src="/${escapeHtml(runtimeFilename)}"></script>`);
  }

  if (schema) {
    lines.push(`<script type="application/ld+json" data-awf-schema>${safeJsonScript(schema)}</script>`);
  }

  return lines.join('\n  ');
}

function buildDocument({ headHtml, bodyHtml, currentPath, siteConfig, mode, localeCode = DEFAULT_LOCALE_CODE, enPath = '' }) {
  const loc = LOCALE_BY_CODE[localeCode] || LOCALE_BY_CODE[DEFAULT_LOCALE_CODE];
  const attrs = [];
  if (mode) attrs.push(`data-awf-page="${escapeHtml(mode)}"`);
  if (localeCode && localeCode !== DEFAULT_LOCALE_CODE) attrs.push(`data-awf-lang="${escapeHtml(localeCode)}"`);
  const bodyAttr = attrs.length ? ` ${attrs.join(' ')}` : '';
  return `<!DOCTYPE html>
<html lang="${escapeHtml(loc.htmlLang)}">
<head>
  ${headHtml}
</head>
<body${bodyAttr}>
  ${renderHeader(currentPath, localeCode, enPath)}
  <main>
    ${bodyHtml}
  </main>
  ${renderFooter(siteConfig, localeCode, enPath)}
</body>
</html>
`;
}

export function renderAllPages({
  siteConfig,
  runtimeFilename = 'advent-runtime.js',
  cssFilename = 'style.css',
  scriptFilename = 'script.js',
}) {
  const origin = (siteConfig?.origin || 'https://adventwithfriends.lat').replace(/\/+$/, '');
  const defaultOgImage = `${origin}/og-winter-windows.svg`;
  const homeHreflangLinks = buildHreflangLinks(origin, 'home');
  const messagesHreflangLinks = buildHreflangLinks(origin, 'messages');

  const pages = PAGES.map((entry) => {
    const localeCode = entry.locale || DEFAULT_LOCALE_CODE;
    const loc = LOCALE_BY_CODE[localeCode] || LOCALE_BY_CODE[DEFAULT_LOCALE_CODE];
    let title = '';
    let description = '';
    let ogTitle = '';
    let ogDescription = '';
    let ogType = 'website';
    let schema = null;
    let bodyHtml = '';
    let hreflangLinks = null;

    if (entry.path === '/') {
      title = 'Free Online Advent Calendar for Friends';
      description =
        'Create a free online Advent calendar, share one link, and let friends leave surprise notes behind 24 doors.';
      hreflangLinks = homeHreflangLinks;
      bodyHtml = renderHomePage();
    } else if (entry.path === '/pricing') {
      title = 'Pricing | Advent With Friends';
      description =
        'One-time Winter Credit packs for photo uploads, glowing window styles, Golden Calendars, and early peeks. No subscriptions.';
      bodyHtml = renderPricingPage();
    } else if (entry.path === '/account') {
      title = 'Account & Credits | Advent With Friends';
      description = 'Manage your Advent With Friends account, Winter Credits balance, daily check-in, and order history.';
      bodyHtml = renderAccountPage();
    } else if (entry.path === '/refund') {
      title = 'Refund Policy | Advent With Friends';
      description = 'Refund policy for one-time Winter Credit packs on Advent With Friends.';
      bodyHtml = renderRefundPage();
    } else if (entry.path === '/advent-calendar-messages') {
      title = '24 Advent Calendar Messages for Friends';
      description =
        'Copy-ready advent calendar messages for friends across memories, inside jokes, gratitude, and holiday wishes—all under 200 characters.';
      hreflangLinks = messagesHreflangLinks;
      schema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Advent Calendar Messages', item: `${origin}/advent-calendar-messages` },
        ],
      };
      bodyHtml = renderMessagesPage();
    } else if (localeCode !== DEFAULT_LOCALE_CODE && entry.pageType === 'home') {
      title = loc.home.title;
      description = loc.home.description;
      hreflangLinks = homeHreflangLinks;
      bodyHtml = renderLocalizedHomePage(loc);
    } else if (localeCode !== DEFAULT_LOCALE_CODE && entry.pageType === 'messages') {
      title = loc.messagesPage.title;
      description = loc.messagesPage.description;
      hreflangLinks = messagesHreflangLinks;
      schema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: loc.messagesPage.breadcrumbHome, item: canonicalUrl(origin, localeHomePath(localeCode)) },
          { '@type': 'ListItem', position: 2, name: loc.messagesPage.breadcrumbCurrent, item: canonicalUrl(origin, entry.path) },
        ],
      };
      bodyHtml = renderLocalizedMessagesPage(loc);
    } else if (entry.pageType === 'blog') {
      if (localeCode !== DEFAULT_LOCALE_CODE) {
        title = loc.blogUi.indexTitle;
        description = loc.blogUi.indexDescription;
      } else {
        title = 'Blog | Advent With Friends';
        description =
          'Find step-by-step help for creating and sharing an Advent calendar, opening friend notes, December unlock times, and restoring owner access.';
      }
      hreflangLinks = buildHreflangLinks(origin, '/blog');
      bodyHtml = renderBlogIndexPage(localeCode);
    } else if (entry.kind === 'post') {
      const posts = localeCode !== DEFAULT_LOCALE_CODE ? loc.blogPosts || [] : BLOG_POSTS;
      const post = posts.find((item) => item.slug === entry.postSlug);
      if (!post) throw new Error(`Missing blog post (${localeCode}): ${entry.postSlug}`);
      title = post.title;
      description = post.description;
      ogType = 'article';
      hreflangLinks = buildHreflangLinks(origin, `/blog/${post.slug}`);
      const rendered = renderBlogArticlePage(post, origin, localeCode);
      schema = rendered.schema;
      bodyHtml = rendered.bodyHtml;
    } else if (entry.pageType === 'privacy') {
      hreflangLinks = buildHreflangLinks(origin, '/privacy-policy');
      if (localeCode !== DEFAULT_LOCALE_CODE) {
        title = loc.legal.privacy.title;
        description = loc.legal.privacy.description;
        bodyHtml = renderLocalizedLegalPage(loc.legal.privacy);
      } else {
        title = 'Privacy Policy | Advent With Friends';
        description =
          'How Advent With Friends handles browser sessions, friend notes, timezone locking, and deletion controls for our 100% free calendar.';
        bodyHtml = renderPrivacyPage();
      }
    } else if (entry.pageType === 'terms') {
      hreflangLinks = buildHreflangLinks(origin, '/terms');
      if (localeCode !== DEFAULT_LOCALE_CODE) {
        title = loc.legal.terms.title;
        description = loc.legal.terms.description;
        bodyHtml = renderLocalizedLegalPage(loc.legal.terms);
      } else {
        title = 'Terms of Service | Advent With Friends';
        description =
          'Terms of Service for Advent With Friends: 100% free collaborative winter calendars, community guidelines, and reporting via contact@adventwithfriends.lat.';
        bodyHtml = renderTermsPage();
      }
    } else if (entry.path === '/calendar') {
      title = 'Open an Advent Calendar';
      description =
        'Open a friend’s 24-window winter house, light up an empty door with a surprise note, or read unlocked December messages.';
      ogTitle = "Help Light Up a Friend's Advent Calendar";
      ogDescription =
        'Pick an empty winter window and tuck a short surprise note inside for your friend to open this December.';
      bodyHtml = renderCalendarPage();
    } else if (entry.path === '/code') {
      title = 'Open an Advent Calendar With a Code';
      description =
        'Enter an unambiguous 10-character calendar code to open a friend’s online advent calendar without needing a direct link.';
      bodyHtml = renderCodePage();
    } else if (entry.path === '/recover') {
      title = 'Recover Calendar Owner Access';
      description =
        'Use your calendar share code and private recovery code to restore owner access on a new browser or device.';
      bodyHtml = renderRecoverPage();
    } else {
      throw new Error(`Unhandled page entry: ${entry.path}`);
    }

    const canonical = canonicalUrl(origin, entry.path);
    const headHtml = buildHead({
      title,
      description,
      canonical,
      noindex: entry.noindex,
      ogTitle,
      ogDescription,
      ogType,
      ogImage: defaultOgImage,
      cssFilename,
      scriptFilename,
      runtimeFilename: entry.toolKey ? runtimeFilename : '',
      hreflangLinks,
      schema,
    });

    const html = buildDocument({
      headHtml,
      bodyHtml,
      currentPath: entry.path,
      siteConfig,
      mode: entry.mode,
      localeCode,
      enPath: entry.enPath || '',
    });

    return {
      path: entry.path,
      kind: entry.kind,
      locale: localeCode,
      htmlLang: loc.htmlLang,
      title,
      description,
      noindex: entry.noindex,
      toolKey: entry.toolKey,
      mode: entry.mode,
      html,
    };
  });

  const indexablePages = pages.filter((p) => !p.noindex);
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexablePages
  .map(
    (p) => `  <url>
    <loc>${escapeHtml(canonicalUrl(origin, p.path))}</loc>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;

  return { pages, sitemapXml, robotsTxt };
}
