import { BLOG_POSTS } from '../data/blog.mjs';
import { MESSAGE_GROUPS } from '../data/messages.mjs';
import { SHARE_ID_ALPHABET, SHARE_ID_LENGTH } from '../shared/constants.mjs';

export const PAGES = [
  { path: '/', kind: 'page', noindex: false, toolKey: 'awf-home', mode: 'home' },
  { path: '/advent-calendar-messages', kind: 'page', noindex: false, toolKey: '', mode: '' },
  { path: '/help', kind: 'page', noindex: false, toolKey: '', mode: '' },
  { path: '/blog', kind: 'blog', noindex: false, toolKey: '', mode: '' },
  ...BLOG_POSTS.map((post) => ({
    path: `/blog/${post.slug}`,
    kind: 'post',
    noindex: false,
    toolKey: '',
    mode: '',
    postSlug: post.slug,
  })),
  { path: '/privacy-policy', kind: 'legal', noindex: false, toolKey: '', mode: '' },
  { path: '/terms', kind: 'legal', noindex: false, toolKey: '', mode: '' },
  { path: '/calendar', kind: 'tool', noindex: true, toolKey: 'awf-calendar', mode: 'calendar' },
  { path: '/code', kind: 'tool', noindex: true, toolKey: 'awf-code', mode: 'code' },
  { path: '/recover', kind: 'tool', noindex: true, toolKey: 'awf-recover', mode: 'recover' },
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

function winterHouseHeroSvg() {
  return `<svg class="hero-house-svg" viewBox="0 0 420 290" role="img" aria-label="Illustrated Brick Dusk winter house with glowing amber windows">
  <defs>
    <linearGradient id="awf-hero-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1E1C27"/>
      <stop offset="100%" stop-color="#2C293A"/>
    </linearGradient>
    <radialGradient id="awf-hero-glow" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stop-color="#FFE6AC"/>
      <stop offset="100%" stop-color="#F6C36B"/>
    </radialGradient>
  </defs>
  <rect width="420" height="290" rx="18" fill="url(#awf-hero-sky)"/>
  <circle cx="52" cy="44" r="1.5" fill="#EEDCC9" opacity="0.75"/>
  <circle cx="118" cy="28" r="1.8" fill="#F6C36B" opacity="0.8"/>
  <circle cx="344" cy="46" r="16" fill="#F6C36B" opacity="0.9"/>
  <circle cx="352" cy="42" r="15" fill="#211F2B"/>
  <path d="M0 256 Q120 242 230 252 T420 248 L420 290 L0 290 Z" fill="#EEDCC9"/>
  <rect x="292" y="54" width="24" height="44" rx="2" fill="#5A2A23"/>
  <rect x="288" y="50" width="32" height="7" rx="2" fill="#EEDCC9"/>
  <path d="M76 124 L210 34 L344 124 L344 256 L76 256 Z" fill="#6E352C"/>
  <path d="M60 128 L210 26 L360 128 L348 140 L210 46 L72 140 Z" fill="#EEDCC9"/>
  <path d="M194 114 V90 A16 16 0 0 1 226 90 V114 Z" fill="url(#awf-hero-glow)" stroke="#EEDCC9" stroke-width="2.5"/>
  <g stroke="#EEDCC9" stroke-width="2.5">
    <path d="M104 176 V150 A15 15 0 0 1 134 150 V176 Z" fill="url(#awf-hero-glow)"/>
    <path d="M162 176 V150 A15 15 0 0 1 192 150 V176 Z" fill="#3B2B33"/>
    <path d="M228 176 V150 A15 15 0 0 1 258 150 V176 Z" fill="url(#awf-hero-glow)"/>
    <path d="M286 176 V150 A15 15 0 0 1 316 150 V176 Z" fill="url(#awf-hero-glow)"/>
    <path d="M104 234 V208 A15 15 0 0 1 134 208 V234 Z" fill="#3B2B33"/>
    <path d="M162 234 V208 A15 15 0 0 1 192 208 V234 Z" fill="url(#awf-hero-glow)"/>
    <path d="M228 234 V208 A15 15 0 0 1 258 208 V234 Z" fill="url(#awf-hero-glow)"/>
    <path d="M286 234 V208 A15 15 0 0 1 316 208 V234 Z" fill="#3B2B33"/>
  </g>
</svg>`;
}

function renderHeader(currentPath) {
  const nav = [
    { href: '/', label: 'Create a Calendar', isCta: true },
    { href: '/code', label: 'Enter Code' },
    { href: '/advent-calendar-messages', label: 'Messages' },
    { href: '/help', label: 'Help' },
    { href: '/blog', label: 'Blog' },
  ];
  const links = nav
    .map((item) => {
      const active = currentPath === item.href || (item.href === '/blog' && currentPath.startsWith('/blog/'));
      const classes = [item.isCta ? 'nav-cta' : '', active ? 'is-active' : ''].filter(Boolean).join(' ');
      return `<a href="${item.href}"${classes ? ` class="${classes}"` : ''}${active ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`;
    })
    .join('\n          ');

  return `<header class="site-header">
    <div class="site-header-inner">
      <a class="site-brand" href="/">
        <span class="awf-brand-mark" aria-hidden="true"><span class="awf-brand-pane"></span></span>
        <span>Advent With Friends</span>
      </a>
      <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="awf-site-nav" aria-label="Toggle navigation">Menu</button>
      <nav id="awf-site-nav" class="site-nav" aria-label="Main navigation">
        ${links}
      </nav>
      <button type="button" class="awf-login-btn" data-awf-login="google" aria-haspopup="dialog">Log in</button>
    </div>
  </header>`;
}

function renderFooter(siteConfig) {
  return `<footer class="site-footer">
    <div class="site-footer-inner">
      <div>
        <strong>${escapeHtml(siteConfig.brandName)}</strong>
        <p>24 winter windows for your friends to fill — 100% free, no sign-up required. Questions or takedowns: <a href="mailto:${escapeHtml(siteConfig.contactEmail)}">${escapeHtml(siteConfig.contactEmail)}</a></p>
      </div>
      <nav class="footer-links" aria-label="Footer navigation">
        <a href="/">Create</a>
        <a href="/code">Enter Code</a>
        <a href="/recover">Owner Recovery</a>
        <a href="/advent-calendar-messages">Messages</a>
        <a href="/help">Help</a>
        <a href="/blog">Blog</a>
        <a href="/privacy-policy">Privacy Policy</a>
        <a href="/terms">Terms of Service</a>
      </nav>
      <div>&copy; ${escapeHtml(siteConfig.year)} ${escapeHtml(siteConfig.brandName)}</div>
    </div>
  </footer>`;
}

function toolMount(toolKey, mode, fallbackHtml) {
  return `<!-- AWF_TOOL_START:${toolKey} -->\n<div class="app-container" data-gf-mode="${mode}">\n${fallbackHtml}\n</div>\n<!-- AWF_TOOL_END:${toolKey} -->`;
}

function renderHomePage() {
  const fallbackHtml = `  <section class="awf-scene" data-theme="brick">
    <div class="awf-container">
      <div class="awf-scene-inner awf-scene-inner--home">
        <div class="awf-panel">
          <span class="awf-eyebrow">100% Free &bull; No Sign-Up Required</span>
          <h1>Make an Advent Calendar Your Friends Fill</h1>
          <p class="awf-lead">Create a free online Advent calendar for friends. Share one link so they can leave surprise notes behind 24 windows, then open one each day from December 1 to 24.</p>
          <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px;">
            <a class="btn awf-btn-dusk" href="/code">Have a 10-char code?</a>
            <a class="btn awf-btn-dusk" href="/advent-calendar-messages">Browse 24 message ideas</a>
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
    <div class="cards-grid">
      <article class="paper-card">
        <div aria-hidden="true" style="margin-bottom: 12px;">
          <svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><path d="M10 21 L20 12 L30 21 V31 H10 Z" fill="#6E352C"/><path d="M16 31 V23 A4 4 0 0 1 24 23 V31 Z" fill="#F6C36B"/></svg>
        </div>
        <h3>1. Build your winter house</h3>
        <p>Name your calendar, choose Brick Dusk, Pine Cabin, or Frost Stone, and set the timezone that controls when December doors unlock.</p>
      </article>
      <article class="paper-card">
        <div aria-hidden="true" style="margin-bottom: 12px;">
          <svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><rect x="8" y="14" width="24" height="12" rx="4" fill="#6E352C" stroke="#F6C36B" stroke-width="1.5"/><text x="20" y="23" text-anchor="middle" font-family="monospace" font-size="9" fill="#F6C36B">7K4M</text></svg>
        </div>
        <h3>2. Share one link or 10-char code</h3>
        <p>Drop your calendar link in a group chat or give friends your unambiguous 10-character code if social apps block external links.</p>
      </article>
      <article class="paper-card">
        <div aria-hidden="true" style="margin-bottom: 12px;">
          <svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><path d="M13 30 V18 A7 7 0 0 1 27 18 V30 Z" fill="#F6C36B" stroke="#EEDCC9" stroke-width="2"/></svg>
        </div>
        <h3>3. Friends light up empty windows</h3>
        <p>Friends pick an empty window that’s still available for notes, leave a message up to 200 characters, and watch that dark glass glow warm amber.</p>
      </article>
      <article class="paper-card">
        <div aria-hidden="true" style="margin-bottom: 12px;">
          <svg viewBox="0 0 40 40" width="36" height="36"><rect width="40" height="40" rx="10" fill="#25232E"/><rect x="9" y="11" width="22" height="20" rx="3" fill="#6E352C" stroke="#EEDCC9" stroke-width="1.5"/><text x="20" y="25" text-anchor="middle" font-family="Georgia, serif" font-size="11" font-weight="700" fill="#F6C36B">14</text></svg>
        </div>
        <h3>4. Open one window each day Dec 1–24</h3>
        <p>Notes stay safely locked on our server until 00:00 on each December day in your timezone—no peeking before midnight.</p>
      </article>
    </div>

    <div class="paper-card" style="margin-top: 28px;" aria-labelledby="sample-window-heading">
      <p class="awf-badge awf-badge-amber" style="display: inline-block; margin-bottom: 10px;">Sample Unlocked Window &bull; Dec 14</p>
      <h2 id="sample-window-heading">What a Friend’s Note Looks Like Inside</h2>
      <div class="awf-stationery" style="margin: 16px 0;">
        <p class="awf-stationery-message">“Still thinking about our late-night drive with the heater broken and the music way too loud. Best night of the year.”</p>
        <p class="awf-stationery-from">From <strong>Jordan</strong> &bull; Window #14 unlocked at 00:00 EST</p>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 16px;">
        <a href="/advent-calendar-messages">See 24 copy-ready friend messages &rarr;</a>
        <a href="/help">Read unlock &amp; privacy rules &rarr;</a>
        <a href="/blog">Read our December guides &rarr;</a>
      </div>
    </div>
  </div>
</section>

<section class="paper-section" aria-labelledby="about-calendar-heading">
  <div class="container prose">
    <h2 id="about-calendar-heading">An Online Advent Calendar Made by Your Friends</h2>
    <p>An Advent calendar counts down the days from December 1 to Christmas Eve with a small surprise each day. Here, that surprise is a message from someone you know. Your calendar starts as a winter house with 24 empty windows. Friends choose a numbered window, add their name, and leave a short note. Each filled window glows, giving you something to look forward to as December unfolds.</p>
    <p>You can make an online Advent calendar for friends who live nearby or across different countries. Share it with your group chat, old classmates, family, or the people you wish you saw more often. Everyone contributes to the same house, so a collection of little memories becomes a gift you can return to throughout the month.</p>

    <h2>Start With a Name, a Theme, and a Timezone</h2>
    <p>Use the creator above to name your calendar and choose one of three house themes. Brick Dusk has warm brick and cream window frames, Pine Cabin brings forest greens and timber, and Frost Stone uses cool winter shades. Choose the timezone where you want your daily surprises to open. That setting belongs to the calendar, so friends in other countries follow the same schedule.</p>
    <p>After creating your house, save your private recovery code somewhere you can find it again. It restores owner access if you change devices or lose your browser session. Send friends the share link or the separate 10-character calendar code. Keep the recovery code for yourself, because it gives access to owner controls.</p>

    <h2>Help Friends Find Something Personal to Write</h2>
    <p>A note can be as simple as a moment you still laugh about, a thank-you for something small, or a wish for the year ahead. Mention the rainy walk, the perfectly timed phone call, or the snack everyone argued over. A specific detail gives your friend a reason to smile when that window opens.</p>
    <p>Each message has room for 200 characters, with a sender name of up to 40 characters. One browser can fill up to three windows on the same calendar. Invite several friends and let them pick different dates. If you need a starting point, browse the <a href="/advent-calendar-messages">24 Advent calendar message ideas</a> or use the inspiration button while writing a note.</p>

    <h2>Open Your December Windows</h2>
    <p>Window 1 unlocks at midnight on December 1 in your calendar’s timezone, window 2 on December 2, and so on through window 24. Return to your house to read the messages whose dates have arrived. Unlocked notes remain available to revisit, so missing a day still leaves you time to catch up.</p>
    <p>Friends can keep filling empty windows through December 24 in the calendar’s timezone. If someone fills an earlier date after it has unlocked, you can read that note when you refresh. A late start can still become a shared December tradition. Send the link with a short invitation explaining who the calendar is for and asking friends to choose an empty window.</p>

    <h2>Questions Before You Create</h2>
    <h3>Is this Advent calendar free?</h3>
    <p>Yes. Creating a calendar, choosing a house theme, sharing it, leaving notes, and reading your daily surprises are free. You can create your first house directly on this page.</p>
    <h3>Do friends need an account?</h3>
    <p>Friends can open your link and leave a note without signing up. You can also create and manage a calendar using your browser session and private recovery code. Save that code when your house is ready.</p>
    <h3>Who can read the messages?</h3>
    <p>The calendar owner can read a note once its date unlocks. A friend can review the notes written from their own browser. Other visitors can see which windows are filled, while the message contents stay private. Anyone with the share link can visit the house and fill available windows, so share it with the people you want to invite.</p>
    <h3>What if my friend only sent a code?</h3>
    <p>Go to <a href="/code">Enter Code</a> and type the 10-character code. Spaces, dashes, and letter case are handled automatically. If you need to restore your own calendar controls, use <a href="/recover">Owner Recovery</a> with both your calendar code and private recovery code. The <a href="/help">help page</a> explains sharing, window dates, and recovery in more detail.</p>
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
    <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Copy-Ready Inspiration</p>
    <h1>24 Advent Calendar Messages for Friends</h1>
    <p>Stuck staring at a blank December window? Every note below fits neatly within our 200-character limit. Copy one as-is or tweak it with your own inside details.</p>
    <p>Copy a note, go back to the invite your friend sent, and paste it into an available window. If you only have a share code, <a href="/code">open the calendar with that code</a>.</p>
    <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px;" aria-label="Message categories">
      ${MESSAGE_GROUPS.map((g) => `<a class="btn btn-secondary awf-btn-sm" href="#${escapeHtml(g.id)}">${escapeHtml(g.title)}</a>`).join('\n      ')}
    </div>

    ${groupsHtml}

    <div class="paper-card" style="margin-top: 40px; text-align: center;">
      <h2>Ready to gather notes from your own circle?</h2>
      <p>Set up a 24-window winter house in under a minute and share it with your friends—completely free.</p>
      <a class="btn awf-btn-paper-primary" href="/">Build your own winter house</a>
    </div>
  </div>
</section>`;
}

function renderHelpPage() {
  return `<section class="paper-section">
  <div class="container">
    <div class="prose">
      <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Support &amp; FAQ</p>
      <h1>Advent Calendar Help: Find Your Link &amp; Open Doors</h1>
      <p class="awf-alert awf-alert-info"><strong>Your calendar and your friends' notes are safe.</strong> Every winter house is saved on our server with separate share and recovery access so notes are never lost when a tab closes.</p>
    </div>

    <div class="cards-grid" style="margin-top: 28px;">
      <section class="paper-card" id="find-share-link">
        <h2>1. Finding your share link</h2>
        <p>When you create a calendar, your browser stores your owner session and displays both your <strong>share URL</strong> and your <strong>10-character share code</strong>. You can copy your share link anytime from your calendar’s owner bar and send it in group chats, emails, or social profiles.</p>
        <p>If you cleared your browser storage or switched devices, you can still open the house with its code on <a href="/code">the code lookup page</a> or restore full owner controls on <a href="/recover">the owner recovery page</a>.</p>
      </section>

      <section class="paper-card" id="open-with-code">
        <h2>2. Opening a calendar with a code</h2>
        <p>In-app browsers on Instagram, TikTok, and Snapchat sometimes strip or block clickable URLs. That is why every calendar also gets an unambiguous 10-character code made from <code>2-9</code> and <code>A-Z</code> (excluding confusing characters like <code>0</code>, <code>O</code>, <code>1</code>, and <code>I</code>).</p>
        <p>Visit <a href="/code">Open an Advent Calendar With a Code</a>, type or paste the 10-character code (spaces, dashes, and uppercase/lowercase letters do not matter), and jump straight into your friend’s winter house.</p>
      </section>

      <section class="paper-card" id="recover-owner-access">
        <h2>3. Recovering owner access</h2>
        <p>Because Advent With Friends does not require an email or password sign-up, your calendar gives you a <strong>separate private recovery code</strong> the moment you create it. Keep that recovery code somewhere private—never paste it into a public bio or group share message.</p>
        <p>Need to restore owner controls on a new phone or laptop? Go to <a href="/recover">Recover Calendar Owner Access</a> and enter both your calendar’s 10-character share code and your private recovery code.</p>
      </section>

      <section class="paper-card" id="unlock-and-late-fill-rules">
        <h2>4. Door unlock &amp; late-fill timezone rules</h2>
        <ul>
          <li><strong>Exact midnight unlocks:</strong> Door <code>n</code> opens at <strong>00:00 on December <code>n</code></strong> in the calendar’s chosen timezone (for example, Door 5 opens at 00:00 on December 5).</li>
          <li><strong>Server-enforced privacy:</strong> Before a door’s December unlock time arrives, the note text is never sent to the browser. You can see which windows are lit and who left a note, while the message stays sealed behind the glass.</li>
          <li><strong>Late-fill through December 24:</strong> Friends can fill any empty door through <strong>December 24 end</strong> (the end of December 24 in the calendar’s timezone). If a friend fills a door whose December date has already arrived, that note opens right away.</li>
        </ul>
      </section>
    </div>

    <div class="paper-card" style="margin-top: 32px; text-align: center;">
      <h2>Still need a hand or want to start a new house?</h2>
      <p>Create a free 24-door winter calendar or reach us at <a href="mailto:contact@adventwithfriends.lat">contact@adventwithfriends.lat</a>.</p>
      <a class="btn awf-btn-paper-primary" href="/">Create a winter house</a>
    </div>
  </div>
</section>`;
}

function renderBlogIndexPage() {
  const cards = BLOG_POSTS.map(
    (post) => `<article class="paper-card">
    <p style="font-size: 0.85rem; color: var(--paper-ink-muted); margin-bottom: 8px;">
      <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(post.publishedAt)}</time> &bull; ${escapeHtml(post.readTime)}
    </p>
    <h2><a href="/blog/${escapeHtml(post.slug)}">${escapeHtml(post.title)}</a></h2>
    <p>${escapeHtml(post.summary)}</p>
    <a href="/blog/${escapeHtml(post.slug)}">Read article &rarr;</a>
  </article>`,
  ).join('\n  ');

  return `<section class="paper-section">
  <div class="container">
    <p style="font-weight: 600; color: var(--paper-accent); margin-bottom: 8px;">Guides &amp; Behind the Scenes</p>
    <h1>Blog | Advent With Friends</h1>
    <p>Practical notes on running a collaborative December countdown, sharing 10-character codes cleanly, and keeping surprise windows locked until midnight.</p>

    <div class="blog-grid" style="margin-top: 24px;">
      ${cards}
    </div>

    <div class="paper-card" style="margin-top: 32px; text-align: center;">
      <h2>Build your 24 winter windows today</h2>
      <p>Completely free, zero sign-up, and ready to share in seconds.</p>
      <a class="btn awf-btn-paper-primary" href="/">Make your winter house</a>
    </div>
  </div>
</section>`;
}

function renderBlogArticlePage(post, origin) {
  const postUrl = canonicalUrl(origin, `/blog/${post.slug}`);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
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
      <p><a href="/blog">&larr; Back to Blog</a></p>
      <p style="font-size: 0.9rem; color: var(--paper-ink-muted);">
        <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(post.publishedAt)}</time> &bull; ${escapeHtml(post.readTime)}
      </p>
      <h1>${escapeHtml(post.title)}</h1>
      <p style="font-size: 1.1rem; color: var(--paper-ink-muted);">${escapeHtml(post.description)}</p>

      <div>
        ${post.bodyHtml}
      </div>

      <div class="paper-card" style="margin-top: 36px; text-align: center;">
        <h2>Start your own winter house</h2>
        <p>Create a free 24-door calendar, share one link or 10-character code, and wake up to a new friend note each morning.</p>
        <a class="btn awf-btn-paper-primary" href="/">Make your winter house</a>
      </div>
    </article>
  </div>
</section>`,
  };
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
        <li><strong>Calendar details:</strong> Your calendar title, chosen winter house style, IANA timezone, 10-character share code, and a cryptographic hash of your private owner recovery code.</li>
        <li><strong>Friend notes:</strong> The door number (1–24), optional sender display name, and short message text (up to 200 characters) submitted by visitors to your calendar.</li>
        <li><strong>Browser sessions:</strong> Random session tokens stored in your browser so the calendar owner can manage their house and each note writer can review or delete their own note without an email login.</li>
        <li><strong>Optional Google account:</strong> If you choose Google sign-in, Google provides your email address, name, and profile picture for your site account. Your calendar owner access continues to use its separate browser session and private recovery code.</li>
        <li><strong>Usage analytics:</strong> PVUV and Google Analytics measure page views and interactions, including browser, device, and referral information. Google Analytics may use cookies to distinguish visits. Essential technical logs also help prevent spam and abuse.</li>
      </ul>

      <h2>2. Information We Do Not Collect</h2>
      <ul>
        <li>You can use a display name and create or fill a calendar without an email address, password, or social login.</li>
        <li>We collect zero billing, card, or financial details because the service is completely free.</li>
        <li>We do not sell personal data or share notes with third-party ad networks or data brokers.</li>
      </ul>

      <h2>3. Note Privacy &amp; Deletion Controls</h2>
      <p>Calendar owners can read a note after December <code>n</code> at 00:00 in the calendar’s configured timezone. Writers can review their own notes from the browser used to submit them. Other visitors can see which windows are filled and leave notes in empty windows. Share your calendar link or 10-character code with the people you want to invite.</p>
      <p>Writers can delete their own notes from their browser session, and calendar owners can remove individual notes or delete an entire calendar at any time (including after restoring access via <a href="/recover">owner recovery</a>).</p>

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

      <h2>1. 100% Free Service</h2>
      <p>Advent With Friends is offered completely free of charge, with no subscriptions, paid tiers, or hidden upgrades. Features are provided on an “as-is” and “as-available” basis.</p>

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
    <p class="awf-lead">Loading this calendar’s 24 winter windows and timezone schedule…</p>
    <p>Looking for a different house? <a href="/code">Enter a 10-character code</a> or <a href="/">create your own winter house</a>.</p>
    <noscript><p class="awf-alert awf-alert-warn">JavaScript is required to view windows, leave notes, and unlock December doors.</p></noscript>
  </div>`;

  return `<section class="awf-scene" data-theme="brick">
  <div class="awf-scene-inner">
    <div class="container">
      <div style="margin-bottom: 16px;">
        <h1 style="color: #FBF7F0;">Open an Advent Calendar</h1>
        <p style="color: #EEDCC9; margin: 0;">Pick any dark window to leave a surprise note, or open glowing doors whose December date has arrived.</p>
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
    </div>

    ${toolMount('awf-recover', 'recover', fallbackHtml)}

    <div class="cards-grid" style="margin-top: 32px;">
      <article class="paper-card">
        <h2>How your private recovery code works</h2>
        <p>When you create a calendar without signing up, we generate a separate private recovery code just for you and never include it in your friend share link. Entering both your share code and that recovery code attaches a fresh owner session to your current browser.</p>
      </article>
      <article class="paper-card">
        <h2>Only trying to visit a friend’s house?</h2>
        <p>You do not need a recovery code to view unlocked doors or write a note. Head to <a href="/code">open a calendar with a code</a> using your friend’s 10-character share code instead.</p>
      </article>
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
  ];

  if (runtimeFilename) {
    lines.push(`<script defer src="/${escapeHtml(runtimeFilename)}"></script>`);
  }

  if (schema) {
    lines.push(`<script type="application/ld+json" data-awf-schema>${safeJsonScript(schema)}</script>`);
  }

  return lines.join('\n  ');
}

function buildDocument({ headHtml, bodyHtml, currentPath, siteConfig, mode }) {
  const bodyAttr = mode ? ` data-awf-page="${escapeHtml(mode)}"` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  ${headHtml}
</head>
<body${bodyAttr}>
  ${renderHeader(currentPath)}
  <main>
    ${bodyHtml}
  </main>
  ${renderFooter(siteConfig)}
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

  const pages = PAGES.map((entry) => {
    let title = '';
    let description = '';
    let ogTitle = '';
    let ogDescription = '';
    let ogType = 'website';
    let schema = null;
    let bodyHtml = '';

    if (entry.path === '/') {
      title = 'Free Online Advent Calendar for Friends';
      description =
        'Create a free online Advent calendar, share one link, and let friends leave surprise notes behind 24 doors.';
      bodyHtml = renderHomePage();
    } else if (entry.path === '/advent-calendar-messages') {
      title = '24 Advent Calendar Messages for Friends';
      description =
        'Copy-ready advent calendar messages for friends across memories, inside jokes, gratitude, and holiday wishes—all under 200 characters.';
      bodyHtml = renderMessagesPage();
    } else if (entry.path === '/help') {
      title = 'Advent Calendar Help: Find Your Link & Open Doors';
      description =
        'Learn how to find your share link, open a winter house with a 10-character code, recover owner access, and understand December timezone unlock rules.';
      bodyHtml = renderHelpPage();
    } else if (entry.path === '/blog') {
      title = 'Blog | Advent With Friends';
      description =
        'Guides and behind-the-scenes explainers on collaborative online advent calendars, timezone privacy locks, and 10-character share codes.';
      bodyHtml = renderBlogIndexPage();
    } else if (entry.kind === 'post') {
      const post = BLOG_POSTS.find((item) => item.slug === entry.postSlug);
      if (!post) throw new Error(`Missing blog post: ${entry.postSlug}`);
      title = post.title;
      description = post.description;
      ogType = 'article';
      const rendered = renderBlogArticlePage(post, origin);
      schema = rendered.schema;
      bodyHtml = rendered.bodyHtml;
    } else if (entry.path === '/privacy-policy') {
      title = 'Privacy Policy | Advent With Friends';
      description =
        'How Advent With Friends handles browser sessions, friend notes, timezone locking, and deletion controls for our 100% free calendar.';
      bodyHtml = renderPrivacyPage();
    } else if (entry.path === '/terms') {
      title = 'Terms of Service | Advent With Friends';
      description =
        'Terms of Service for Advent With Friends: 100% free collaborative winter calendars, community guidelines, and reporting via contact@adventwithfriends.lat.';
      bodyHtml = renderTermsPage();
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
      schema,
    });

    const html = buildDocument({
      headHtml,
      bodyHtml,
      currentPath: entry.path,
      siteConfig,
      mode: entry.mode,
    });

    return {
      path: entry.path,
      kind: entry.kind,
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
