(function () {
  'use strict';

  var SHARE_ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  var SHARE_ID_LENGTH = 10;
  var THEMES = ['brick', 'pine', 'frost', 'aurora', 'royal', 'sugarplum'];
  var DEFAULT_THEME = 'brick';
  var MAX_DOORS = 24;
  var MAX_DOORS_PER_WRITER = 3;
  var MAX_DISPLAY_NAME = 60;
  var MAX_SENDER_NAME = 40;
  var MAX_MESSAGE_LENGTH = 200;

  var DOOR_STYLES = [
    { key: 'classic', name: 'Classic', cost: 0 },
    { key: 'gold', name: 'Gold Foil', cost: 5 },
    { key: 'frost', name: 'Frosted', cost: 8 },
    { key: 'aurora', name: 'Aurora', cost: 12 },
    { key: 'deluxe', name: 'Deluxe', cost: 15 }
  ];
  var PHOTO_UPLOAD_COST = 5;
  var GOLDEN_CALENDAR_COST = 15;
  var PEEK_TOMORROW_COST = 3;

  function compressImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) {
        reject(new Error('Please choose a valid image file (JPG, PNG, or WebP).'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read the image file.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('Unsupported image format.')); };
        img.onload = function () {
          var maxDim = 960;
          var w = img.width;
          var h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          var out = canvas.toDataURL('image/jpeg', 0.78);
          if (out.length > 250000) {
            out = canvas.toDataURL('image/jpeg', 0.58);
          }
          if (out.length > 255000) {
            reject(new Error('Image is still too large after compression. Please pick a smaller photo.'));
            return;
          }
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function spendGfCredits(key, amount, note) {
    if (!amount || amount <= 0) return Promise.resolve({ ok: true, key: '' });
    if (!window.GF || !window.GF.credits || typeof window.GF.credits.spend !== 'function') {
      return Promise.reject(new Error('Credits system is loading. Please refresh or sign in first.'));
    }
    return window.GF.credits.spend(key, amount, note).then(
      function (res) { return { ok: true, key: key, res: res }; },
      function (err) {
        var code = err && (err.code || err.message);
        if (code === 'login_required') {
          if (window.GF && typeof window.GF.login === 'function') window.GF.login();
          throw new Error('Please sign in with Google first to claim your free Winter Credits (3 ❄ starter + 1 ❄ daily check-in) and unlock this feature.');
        }
        if (code === 'not_enough_credits') {
          throw new Error('Not enough Winter Credits (need ' + amount + '). Visit Credits & Pricing to claim daily check-in credits!');
        }
        throw new Error(err && err.message ? err.message : 'Could not spend credits.');
      }
    );
  }

  var THEME_META = {
    brick: {
      key: 'brick',
      name: 'Brick Dusk',
      tagline: 'Warm heritage brick & cream stone sills',
      skyTop: '#1B1924',
      skyBottom: '#2B2736',
      facade: '#6E352C',
      roof: '#342124',
      trim: '#EEDCC9',
      paneDark: '#1E1A22',
      glow: '#F6C36B'
    },
    pine: {
      key: 'pine',
      name: 'Pine Cabin',
      tagline: 'Deep forest night & walnut timber shutters',
      skyTop: '#101D19',
      skyBottom: '#1D322C',
      facade: '#4A3328',
      roof: '#1F2D27',
      trim: '#D9E5DC',
      paneDark: '#161F1C',
      glow: '#F6C36B'
    },
    frost: {
      key: 'frost',
      name: 'Frost Stone',
      tagline: 'Winter mist dusk & frosted slate ledges',
      skyTop: '#171F29',
      skyBottom: '#263240',
      facade: '#4B5666',
      roof: '#262E3A',
      trim: '#E8EEF5',
      paneDark: '#18202B',
      glow: '#F6C36B'
    },
    aurora: {
      key: 'aurora',
      name: 'Aurora Night',
      tagline: 'Midnight emerald aurora & gilded starlight trim',
      skyTop: '#0A1624',
      skyBottom: '#122B3A',
      facade: '#1C3F52',
      roof: '#0D2230',
      trim: '#A8E6CF',
      paneDark: '#0D1E2B',
      glow: '#7CE8C5'
    },
    royal: {
      key: 'royal',
      name: 'Royal Palace',
      tagline: 'Velvet sapphire masonry & antique champagne gold',
      skyTop: '#141129',
      skyBottom: '#231D46',
      facade: '#342B66',
      roof: '#1B1538',
      trim: '#F0D58C',
      paneDark: '#171330',
      glow: '#FFD166'
    },
    sugarplum: {
      key: 'sugarplum',
      name: 'Sugar Plum',
      tagline: 'Rose pearl facade & champagne lilac balconies',
      skyTop: '#26162A',
      skyBottom: '#3B2040',
      facade: '#764065',
      roof: '#381B34',
      trim: '#F7D9E3',
      paneDark: '#261428',
      glow: '#FFC2D4'
    }
  };

  var COMMON_TIMEZONES = [
    'UTC',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Toronto',
    'America/Montreal',
    'America/Vancouver',
    'America/Mexico_City',
    'America/Sao_Paulo',
    'Europe/London',
    'Europe/Dublin',
    'Europe/Paris',
    'Europe/Berlin',
    'Europe/Madrid',
    'Europe/Rome',
    'Europe/Amsterdam',
    'Europe/Stockholm',
    'Asia/Tokyo',
    'Asia/Seoul',
    'Asia/Shanghai',
    'Asia/Singapore',
    'Asia/Kolkata',
    'Asia/Dubai',
    'Australia/Sydney',
    'Pacific/Auckland'
  ];

  function getActiveLocale() {
    var map = globalThis.__AWF_LOCALES__ || {};
    var bodyLang = document.body && document.body.getAttribute('data-awf-lang');
    if (bodyLang && map[bodyLang]) return map[bodyLang];

    var htmlLang = (document.documentElement && document.documentElement.getAttribute('lang')) || '';
    var shortHtml = htmlLang.toLowerCase().split('-')[0];
    if (shortHtml && shortHtml !== 'en' && map[shortHtml]) return map[shortHtml];

    try {
      var qp = new URLSearchParams(window.location.search).get('lang');
      if (qp && map[qp]) return map[qp];
    } catch (_) {}

    try {
      var saved = localStorage.getItem('awf_lang');
      if (saved === 'en') return null;
      if (saved && map[saved]) return map[saved];
    } catch (_) {}

    var pathMatch = /^\/(it|fr|es|de|ja|sv|zh)(?:\/|$)/.exec((window.location && window.location.pathname) || '');
    if (pathMatch && map[pathMatch[1]]) return map[pathMatch[1]];

    return null;
  }

  function getActiveLangCode() {
    var loc = getActiveLocale();
    return (loc && loc.code) ? loc.code : '';
  }

  function appendLangParam(url) {
    var code = getActiveLangCode();
    if (!code) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'lang=' + encodeURIComponent(code);
  }

  function getLocaleHomeHref() {
    var code = getActiveLangCode();
    return code ? '/' + code : '/';
  }

  function formatRuntimeTemplate(tpl, vars) {
    if (!vars) return tpl;
    return String(tpl).replace(/\{(\w+)\}/g, function (_, k) {
      return vars[k] !== undefined ? String(vars[k]) : '';
    });
  }

  function tRuntime(key, fallback, vars) {
    var loc = getActiveLocale();
    var tpl = (loc && loc.runtime && loc.runtime[key]) || fallback;
    return formatRuntimeTemplate(tpl, vars);
  }

  function tHome(key, fallback) {
    var loc = getActiveLocale();
    return (loc && loc.home && loc.home[key]) || fallback;
  }

  function getThemeDisplayName(tKey) {
    var loc = getActiveLocale();
    if (loc && loc.themes && loc.themes[tKey] && loc.themes[tKey].name) {
      return loc.themes[tKey].name;
    }
    return (THEME_META[tKey] && THEME_META[tKey].name) || tKey;
  }

  function formatDayShort(day) {
    var loc = getActiveLocale();
    var prefix = (loc && loc.home && loc.home.dayLabelPrefix) || 'Dec';
    if (prefix.slice(-1) === '/' || prefix.slice(-1) === '月') return prefix + day;
    return prefix + ' ' + day;
  }

  var FALLBACK_MESSAGES = [
    { category: 'Memories', text: 'Still smiling about our late-night walk after dinner this year. Thank you for always making ordinary nights feel special.' },
    { category: 'Memories', text: 'One of my favorite moments this year was laughing with you until we completely lost track of time.' },
    { category: 'Memories', text: 'I still remember how much calmer everything felt the moment you showed up and helped sort it out.' },
    { category: 'Memories', text: 'Thinking back to our rainy afternoon coffee catch-up—best two hours of that whole month.' },
    { category: 'Memories', text: 'No matter how busy the year got, our little traditions always felt like home to me.' },
    { category: 'Memories', text: 'Remember when we thought our plan was going to be a disaster and it turned into our best story?' },
    { category: 'Inside Jokes', text: 'Officially granting you permission to skip one minor responsibility today and claim it was doctor-recommended.' },
    { category: 'Inside Jokes', text: 'Reminder: we still have not settled the great snack debate, and I am right.' },
    { category: 'Inside Jokes', text: 'If anyone asks, yes, that totally counted as a well-organized plan from the very beginning.' },
    { category: 'Inside Jokes', text: 'Sending you the exact energy of finding an extra fry at the bottom of the bag.' },
    { category: 'Inside Jokes', text: 'This window contains zero unsolicited advice and one lifetime supply of imaginary high-fives.' },
    { category: 'Inside Jokes', text: 'You are legally obligated to make a hot drink right now before reading the rest of your week.' },
    { category: 'Gratitude', text: 'Thank you for being the person I can text anything to, big or small, and always feel heard.' },
    { category: 'Gratitude', text: 'I do not say it enough, but your kindness and steady presence made this whole year brighter.' },
    { category: 'Gratitude', text: 'So grateful for your patience, your honesty, and the way you quietly show up for the people you care about.' },
    { category: 'Gratitude', text: 'Thank you for every small check-in text when you somehow knew I needed one.' },
    { category: 'Gratitude', text: 'Life feels lighter and a whole lot funnier with you in my corner. Thank you for being you.' },
    { category: 'Gratitude', text: 'Appreciate you more than a 200-character winter window can hold—thank you for a wonderful year.' },
    { category: 'Holiday Wishes', text: 'Wishing you slow December mornings, warm socks, and zero last-minute errands.' },
    { category: 'Holiday Wishes', text: 'May this winter bring you real rest, cozy nights in, and moments that feel quietly magical.' },
    { category: 'Holiday Wishes', text: 'Sending you warmth across the miles—hope your December is full of good food and gentle days.' },
    { category: 'Holiday Wishes', text: 'Here is to twinkling evenings, hot mugs, and a gentle start to the new year ahead.' },
    { category: 'Holiday Wishes', text: 'Hope you get plenty of quiet time to recharge and do absolutely nothing for at least one whole day.' },
    { category: 'Holiday Wishes', text: 'Wishing you bright lights on dark evenings and everything good waiting for you in the year ahead.' }
  ];

  var MESSAGE_CATEGORIES = ['Memories', 'Inside Jokes', 'Gratitude', 'Holiday Wishes'];

  function normalizeShareCode(input) {
    return String(input || '')
      .replace(/[\s-]+/g, '')
      .toUpperCase();
  }

  function formatShareCode(id) {
    var clean = normalizeShareCode(id);
    if (clean.length !== SHARE_ID_LENGTH) return clean;
    return clean.slice(0, 4) + ' ' + clean.slice(4, 8) + ' ' + clean.slice(8, 10);
  }

  function isValidShareCode(id) {
    var clean = normalizeShareCode(id);
    if (clean.length !== SHARE_ID_LENGTH) return false;
    for (var i = 0; i < clean.length; i++) {
      if (SHARE_ID_ALPHABET.indexOf(clean.charAt(i)) === -1) return false;
    }
    return true;
  }

  function sanitizeTheme(theme) {
    return THEMES.indexOf(theme) !== -1 ? theme : DEFAULT_THEME;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var val = attrs[k];
        if (val === null || val === undefined || val === false) return;
        if (k === 'className') node.className = val;
        else if (k === 'textContent') node.textContent = val;
        else if (k === 'dataset' && typeof val === 'object') {
          Object.keys(val).forEach(function (dk) {
            node.dataset[dk] = String(val[dk]);
          });
        } else if (k.indexOf('on') === 0 && typeof val === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), val);
        } else if (val === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(val));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function svgEl(tag, attrs, children) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== undefined && attrs[k] !== null) {
          node.setAttribute(k, String(attrs[k]));
        }
      });
    }
    if (children) {
      children.forEach(function (c) {
        if (c) node.appendChild(c);
      });
    }
    return node;
  }

  function createRoofSvg() {
    return svgEl('svg', {
      class: 'awf-roof-svg',
      viewBox: '0 0 760 54',
      preserveAspectRatio: 'none',
      'aria-hidden': 'true'
    }, [
      svgEl('rect', { x: '610', y: '6', width: '36', height: '28', rx: '2', fill: 'var(--awf-roof)' }),
      svgEl('rect', { x: '605', y: '3', width: '46', height: '6', rx: '2', fill: 'var(--awf-trim)' }),
      svgEl('polygon', { points: '380,4 756,52 4,52', fill: 'var(--awf-roof)' }),
      svgEl('polyline', {
        points: '4,52 380,4 756,52',
        fill: 'none',
        stroke: 'var(--awf-snow)',
        'stroke-width': '4',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }),
      svgEl('circle', { cx: '380', cy: '31', r: '10', fill: 'var(--awf-amber)', opacity: '0.88' }),
      svgEl('circle', { cx: '380', cy: '31', r: '10', fill: 'none', stroke: 'var(--awf-trim)', 'stroke-width': '2' })
    ]);
  }

  function createSilhouetteSvg(index) {
    var idx = Math.abs(Number(index) || 0) % 6;
    var svg = svgEl('svg', {
      class: 'awf-silhouette',
      viewBox: '0 0 48 48',
      'aria-hidden': 'true'
    });

    if (idx === 0) {
      // Little pine tree
      svg.appendChild(svgEl('polygon', { points: '24,6 12,21 36,21', fill: 'currentColor' }));
      svg.appendChild(svgEl('polygon', { points: '24,14 9,31 39,31', fill: 'currentColor' }));
      svg.appendChild(svgEl('polygon', { points: '24,22 7,40 41,40', fill: 'currentColor' }));
      svg.appendChild(svgEl('rect', { x: '21', y: '40', width: '6', height: '6', fill: 'currentColor' }));
    } else if (idx === 1) {
      // Window cat
      svg.appendChild(svgEl('ellipse', { cx: '24', cy: '34', rx: '9', ry: '10', fill: 'currentColor' }));
      svg.appendChild(svgEl('circle', { cx: '24', cy: '20', r: '6.5', fill: 'currentColor' }));
      svg.appendChild(svgEl('polygon', { points: '18,16 19,9 23,14', fill: 'currentColor' }));
      svg.appendChild(svgEl('polygon', { points: '30,16 29,9 25,14', fill: 'currentColor' }));
      svg.appendChild(svgEl('path', {
        d: 'M31 41 Q41 37 38 27',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '3.5',
        'stroke-linecap': 'round'
      }));
    } else if (idx === 2) {
      // Candle
      svg.appendChild(svgEl('path', { d: 'M24 7 C20 13 20 17 24 18 C28 17 28 13 24 7 Z', fill: 'currentColor' }));
      svg.appendChild(svgEl('rect', { x: '19', y: '20', width: '10', height: '19', rx: '2', fill: 'currentColor' }));
      svg.appendChild(svgEl('rect', { x: '13', y: '39', width: '22', height: '4', rx: '2', fill: 'currentColor' }));
    } else if (idx === 3) {
      // Hanging star
      svg.appendChild(svgEl('line', { x1: '24', y1: '0', x2: '24', y2: '13', stroke: 'currentColor', 'stroke-width': '2' }));
      svg.appendChild(svgEl('polygon', {
        points: '24,11 27.6,19.4 36.6,20.2 29.8,26.1 31.8,35 24,30.2 16.2,35 18.2,26.1 11.4,20.2 20.4,19.4',
        fill: 'currentColor'
      }));
    } else if (idx === 4) {
      // Steaming mug
      svg.appendChild(svgEl('path', { d: 'M18 16 Q16 11 19 8 M25 16 Q23 11 26 8', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round' }));
      svg.appendChild(svgEl('rect', { x: '12', y: '20', width: '20', height: '20', rx: '4', fill: 'currentColor' }));
      svg.appendChild(svgEl('path', { d: 'M32 24 H36 A4 4 0 0 1 36 34 H32', fill: 'none', stroke: 'currentColor', 'stroke-width': '3.2' }));
    } else {
      // Lantern
      svg.appendChild(svgEl('path', { d: 'M19 11 A5 5 0 0 1 29 11', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.5' }));
      svg.appendChild(svgEl('polygon', { points: '14,17 34,17 31,12 17,12', fill: 'currentColor' }));
      svg.appendChild(svgEl('rect', { x: '15', y: '17', width: '18', height: '20', rx: '2', fill: 'none', stroke: 'currentColor', 'stroke-width': '3' }));
      svg.appendChild(svgEl('path', { d: 'M24 22 C21.5 26 21.5 30 24 31 C26.5 30 26.5 26 24 22 Z', fill: 'currentColor' }));
      svg.appendChild(svgEl('rect', { x: '13', y: '37', width: '22', height: '4', rx: '1.5', fill: 'currentColor' }));
    }

    return svg;
  }

  function copyText(text) {
    if (typeof globalThis.__awfCopyText === 'function') {
      return globalThis.__awfCopyText(text);
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('Copy failed'));
      } catch (e) {
        reject(e);
      }
    });
  }

  function flashButtonLabel(btn, temporaryLabel) {
    if (!btn) return;
    if (!btn.dataset.awfOrigText) btn.dataset.awfOrigText = btn.textContent;
    btn.textContent = temporaryLabel || 'Copied!';
    clearTimeout(Number(btn.dataset.awfBtnTimer || 0));
    var t = setTimeout(function () {
      btn.textContent = btn.dataset.awfOrigText;
    }, 1800);
    btn.dataset.awfBtnTimer = String(t);
  }

  function trackEvent(event, props) {
    try {
      fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: event, props: props || {} }),
        keepalive: true
      }).catch(function () {});
    } catch (_) {}
  }

  function getOpenedDoorsSet(shareId) {
    var set = {};
    try {
      var raw = localStorage.getItem('awf_opened_' + shareId);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach(function (d) { set[Number(d)] = true; });
        }
      }
    } catch (_) {}
    return set;
  }

  function markDoorOpenedLocal(shareId, day) {
    var set = getOpenedDoorsSet(shareId);
    if (set[day]) return false;
    set[day] = true;
    try {
      var list = Object.keys(set).map(function (k) { return Number(k); });
      localStorage.setItem('awf_opened_' + shareId, JSON.stringify(list));
    } catch (_) {}
    return true;
  }

  function humanizeApiError(code, fallback) {
    var map = {
      TOO_MANY_ATTEMPTS: 'Too many attempts — wait a bit and try again.',
      INVALID_DISPLAY_NAME: 'Please enter a calendar name (1 to 60 characters).',
      INVALID_THEME: 'Please choose Brick Dusk, Pine Cabin, or Frost Stone.',
      INVALID_TIMEZONE: 'Please select a valid IANA time zone.',
      INVALID_SENDER_NAME: 'Please enter your name (1 to 40 characters).',
      INVALID_MESSAGE: 'Please write a note between 1 and 200 characters.',
      WRITER_LIMIT_REACHED: 'You have reached the limit of 3 windows per friend on this winter house.',
      FILLING_CLOSED: 'This calendar is closed for new notes (Dec 24 has passed).',
      INVALID_CREDENTIALS: "Code or recovery phrase didn't match",
      CALENDAR_DELETED: 'This calendar was deleted by its owner.',
      NOT_FOUND: 'Calendar not found.'
    };
    return map[code] || fallback || code || 'Something went wrong. Please try again.';
  }

  function normalizeDoor(door, role, openedSet) {
    var day = Number(door.day);
    var rawState = door.status || door.state || '';
    var hasSender = Boolean(door.senderName);
    var isFilled = rawState !== 'empty' && (
      rawState === 'locked' ||
      rawState === 'unlocked' ||
      rawState === 'opened' ||
      rawState === 'mine' ||
      rawState === 'filled' ||
      door.filled === true ||
      door.isLit === true ||
      hasSender
    );

    if (!isFilled) {
      return {
        day: day,
        state: 'empty',
        senderName: '',
        message: '',
        silhouetteIndex: (day - 1) % 6
      };
    }

    var sil = door.silhouetteIndex !== undefined ? Number(door.silhouetteIndex) : (day - 1) % 6;
    if (role === 'owner') {
      var isUnlocked = rawState === 'unlocked' || rawState === 'opened' || door.unlocked === true || (typeof door.message === 'string' && door.message.length > 0 && !door.isMineWriter);
      if (isUnlocked) {
        return {
          day: day,
          state: openedSet[day] ? 'opened' : 'unlocked',
          senderName: door.senderName || 'A friend',
          message: door.message || '',
          silhouetteIndex: sil
        };
      }
      if (rawState === 'mine' || door.isMineWriter === true) {
        return {
          day: day,
          state: 'mine',
          senderName: door.senderName || 'You',
          message: door.message || '',
          silhouetteIndex: sil
        };
      }
      return {
        day: day,
        state: 'locked',
        senderName: door.senderName || 'A friend',
        message: '',
        silhouetteIndex: sil
      };
    }

    var isMine = rawState === 'mine' || door.isMineWriter === true || door.isMine === true || door.mine === true || (typeof door.message === 'string' && door.message.length > 0);
    return {
      day: day,
      state: isMine ? 'mine' : 'locked',
      senderName: door.senderName || 'A friend',
      message: isMine ? (door.message || '') : '',
      silhouetteIndex: sil
    };
  }

  var cachedMessagesPromise = null;
  function loadMessageIdeas() {
    if (cachedMessagesPromise) return cachedMessagesPromise;

    cachedMessagesPromise = new Promise(function (resolve) {
      var loc = getActiveLocale();
      if (loc && Array.isArray(loc.messages) && loc.messages.length) {
        var localizedGrouped = {};
        loc.messages.forEach(function (g) {
          localizedGrouped[g.title] = g.messages.slice();
        });
        resolve(localizedGrouped);
        return;
      }

      var inlineEl = document.getElementById('awf-messages-data');
      if (inlineEl && inlineEl.textContent) {
        try {
          var parsed = JSON.parse(inlineEl.textContent);
          resolve(normalizeMessageCatalog(parsed));
          return;
        } catch (_) {}
      }

      fetch('/messages.json')
        .then(function (res) {
          if (!res.ok) throw new Error('no messages.json');
          return res.json();
        })
        .then(function (json) {
          resolve(normalizeMessageCatalog(json));
        })
        .catch(function () {
          resolve(normalizeMessageCatalog(FALLBACK_MESSAGES));
        });
    });

    return cachedMessagesPromise;
  }

  function normalizeMessageCatalog(raw) {
    var grouped = {};
    MESSAGE_CATEGORIES.forEach(function (c) { grouped[c] = []; });

    function pushItem(cat, text) {
      if (!text) return;
      var target = MESSAGE_CATEGORIES.indexOf(cat) !== -1 ? cat : 'Memories';
      grouped[target].push(String(text));
    }

    if (Array.isArray(raw)) {
      raw.forEach(function (item) {
        if (typeof item === 'string') {
          pushItem('Memories', item);
        } else if (item && Array.isArray(item.messages)) {
          var groupCat = item.title || item.name || item.category;
          item.messages.forEach(function (m) {
            pushItem(groupCat, typeof m === 'string' ? m : (m.text || m.message || m.body));
          });
        } else if (item) {
          pushItem(item.category || item.group || item.groupTitle, item.text || item.message || item.body);
        }
      });
    } else if (raw && Array.isArray(raw.categories)) {
      raw.categories.forEach(function (catObj) {
        var name = catObj.name || catObj.title || catObj.category;
        var items = catObj.items || catObj.messages || [];
        items.forEach(function (it) {
          pushItem(name, typeof it === 'string' ? it : (it.text || it.message || it.body));
        });
      });
    } else if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (key) {
        var arr = raw[key];
        if (Array.isArray(arr)) {
          arr.forEach(function (it) {
            pushItem(key, typeof it === 'string' ? it : (it.text || it.message || it.body));
          });
        }
      });
    }

    var total = 0;
    MESSAGE_CATEGORIES.forEach(function (c) { total += grouped[c].length; });
    if (total === 0) {
      FALLBACK_MESSAGES.forEach(function (m) { pushItem(m.category, m.text); });
    }
    return grouped;
  }

  function buildHouseElement(opts) {
    var theme = sanitizeTheme(opts.theme);
    var titleText = opts.title || 'Winter House';
    var litCount = opts.litCount !== undefined ? opts.litCount : 0;
    var doors = opts.doors || [];
    var interactive = Boolean(opts.interactive);
    var onDoorClick = opts.onDoorClick || function () {};

    var house = el('div', {
      className: 'awf-house',
      dataset: { theme: theme }
    });

    var roof = el('div', { className: 'awf-roof' }, [createRoofSvg()]);
    var garland = el('div', { className: 'awf-garland', 'aria-hidden': 'true' });
    for (var light = 0; light < 15; light++) {
      garland.appendChild(el('span', { className: 'awf-fairy-light' }));
    }
    var facade = el('div', { className: 'awf-facade' });

    var plaqueTitle = el('h2', {
      className: 'awf-house-title',
      textContent: titleText
    });
    var litBadge = el('span', {
      className: 'awf-lit-pill',
      textContent: tRuntime('litCount', '{lit} / 24 windows lit', { lit: litCount })
    });
    var plaque = el('div', { className: 'awf-facade-plaque' }, [plaqueTitle, litBadge]);

    var grid = el('div', { className: 'awf-windows-grid' });

    doors.forEach(function (door) {
      var st = door.state || 'empty';
      var winBtn = el('button', {
        type: 'button',
        className: 'awf-window awf-window--' + st,
        dataset: { trim: ['curtain', 'shutter', 'curtain'][door.day % 3] },
        disabled: !interactive && !opts.previewClickable,
        'aria-label': buildWindowAriaLabel(door),
        onClick: function () {
          onDoorClick(door);
        }
      });

      var frame = el('div', { className: 'awf-window-frame' });
      var dayNum = el('span', { className: 'awf-window-day', textContent: String(door.day) });
      frame.appendChild(dayNum);

      if (st === 'empty') {
        if (interactive) {
          frame.appendChild(el('span', {
            className: 'awf-window-hint',
            textContent: opts.canAcceptNotes === false ? 'Closed' : 'Tap to light'
          }));
        }
      } else {
        var festivePictures = ['⭐', '🎁', '🔔', '🎄', '❤️', '⛄', '☕', '🧦', '🦌', '🍪', '🕯️', '🧸'];
        var picIdx = (door.silhouetteIndex !== undefined && door.silhouetteIndex !== null && !isNaN(Number(door.silhouetteIndex)))
          ? ((Number(door.silhouetteIndex) % festivePictures.length) + festivePictures.length) % festivePictures.length
          : (door.day - 1) % festivePictures.length;
        frame.appendChild(el('span', {
          className: 'awf-window-picture',
          textContent: festivePictures[picIdx],
          'aria-hidden': 'true'
        }));
        if (st === 'unlocked') {
          frame.appendChild(el('span', { className: 'awf-window-badge', textContent: 'Open' }));
        } else if (st === 'opened') {
          frame.appendChild(el('span', { className: 'awf-window-badge', textContent: 'Opened ✓' }));
        } else if (st === 'mine') {
          frame.appendChild(el('span', { className: 'awf-window-badge', textContent: 'Your note ★' }));
        }
      }

      var sillLabel = st === 'empty'
        ? formatDayShort(door.day)
        : (door.senderName || 'Lit');
      var sill = el('div', { className: 'awf-window-sill' }, [
        el('span', { className: 'awf-window-sill-text', textContent: sillLabel })
      ]);

      winBtn.appendChild(frame);
      winBtn.appendChild(sill);
      grid.appendChild(winBtn);
    });

    facade.appendChild(plaque);
    facade.appendChild(grid);
    house.appendChild(roof);
    house.appendChild(garland);
    house.appendChild(facade);

    return {
      node: house,
      titleNode: plaqueTitle,
      litNode: litBadge
    };
  }

  function buildWindowAriaLabel(door) {
    if (door.state === 'empty') return 'Window ' + door.day + ', dark and available to light';
    if (door.state === 'unlocked') return 'Window ' + door.day + ' from ' + door.senderName + ', ready to open';
    if (door.state === 'opened') return 'Window ' + door.day + ' from ' + door.senderName + ', opened';
    if (door.state === 'mine') return 'Window ' + door.day + ', your note';
    return 'Window ' + door.day + ', lit by ' + door.senderName + ', sealed until December ' + door.day;
  }

  /* ========================================================================
     Modal Manager (accessible, mobile-scrollable, Esc/backdrop close)
     ======================================================================== */
  var activeModalBackdrop = null;
  var activeModalCleanup = null;
  function closeModal() {
    if (activeModalCleanup) activeModalCleanup();
    activeModalCleanup = null;
    if (activeModalBackdrop && activeModalBackdrop.parentNode) {
      activeModalBackdrop.parentNode.removeChild(activeModalBackdrop);
    }
    activeModalBackdrop = null;
  }

  function openModal(titleText, bodyNode, footerNodes) {
    closeModal();
    var returnFocus = document.activeElement;
    var backdrop = el('div', {
      className: 'awf-modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': titleText
    });

    var modal = el('div', { className: 'awf-modal' });
    var header = el('div', { className: 'awf-modal-header' }, [
      el('h3', { textContent: titleText, style: 'margin:0;font-size:1.2rem;' }),
      el('button', {
        type: 'button',
        className: 'awf-modal-close',
        'aria-label': 'Close dialog',
        textContent: '×',
        onClick: closeModal
      })
    ]);

    var body = el('div', { className: 'awf-modal-body' }, [bodyNode]);
    modal.appendChild(header);
    modal.appendChild(body);

    if (footerNodes && footerNodes.length) {
      modal.appendChild(el('div', { className: 'awf-modal-footer' }, footerNodes));
    }

    backdrop.appendChild(modal);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });

    function onKey(e) {
      if (e.key === 'Escape') {
        closeModal();
        return;
      }
      if (e.key === 'Tab') {
        var focusable = Array.prototype.filter.call(modal.querySelectorAll('button, input, textarea, select, a[href], [tabindex="0"]'), function (node) {
          return !node.disabled && node.getClientRects().length > 0;
        });
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
          e.preventDefault();
          if (last) last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
          e.preventDefault();
          if (first) first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKey);

    document.body.appendChild(backdrop);
    activeModalBackdrop = backdrop;
    var previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    activeModalCleanup = function () {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (returnFocus && returnFocus.isConnected) returnFocus.focus();
    };

    var firstInput = modal.querySelector('input, textarea, button:not(.awf-modal-close)');
    if (firstInput) {
      setTimeout(function () { if (activeModalBackdrop === backdrop) firstInput.focus(); }, 20);
    }
    return { backdrop: backdrop, modal: modal, body: body, headerTitle: header.querySelector('h3') };
  }

  function createLetterCard(door, label) {
    var sender = door.senderName || 'A friend';
    return el('article', { className: 'awf-stationery awf-letter' }, [
      el('div', { className: 'awf-letter-stamp', 'aria-hidden': 'true', textContent: '★' }),
      el('div', { className: 'awf-letter-label', textContent: label + ' · Window ' + door.day }),
      el('div', { className: 'awf-letter-sender', textContent: 'From ' + sender }),
      el('p', { className: 'awf-stationery-message', textContent: door.message || '(No message)' }),
      el('div', { className: 'awf-stationery-from', textContent: '— ' + sender })
    ]);
  }

  function decorateLetterModal(refs) {
    refs.modal.classList.add('awf-modal--letter');
    refs.headerTitle.classList.add('awf-letter-title');
    refs.headerTitle.prepend(el('span', { className: 'awf-letter-icon', 'aria-hidden': 'true', textContent: '✉' }));
  }

  /* ========================================================================
     Story Image (9:16 1080x1920 PNG) & .ics Reminder Generators
     ======================================================================== */
  function generateStoryPngAndDownload(cal, doors) {
    var meta = THEME_META[sanitizeTheme(cal.theme)] || THEME_META.brick;
    var canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Dusk sky gradient
    var skyGrad = ctx.createLinearGradient(0, 0, 0, 1920);
    skyGrad.addColorStop(0, meta.skyTop);
    skyGrad.addColorStop(0.76, meta.skyBottom);
    skyGrad.addColorStop(1, '#141219');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1080, 1920);

    // Stars
    var stars = [
      [140, 110, 2.5], [310, 75, 1.8], [520, 130, 2.2], [790, 90, 2.6],
      [940, 165, 2], [210, 220, 1.6], [870, 260, 1.8], [640, 70, 2.1]
    ];
    ctx.fillStyle = 'rgba(255, 250, 236, 0.72)';
    stars.forEach(function (s) {
      ctx.beginPath();
      ctx.arc(s[0], s[1], s[2], 0, Math.PI * 2);
      ctx.fill();
    });

    // Snow band at bottom
    ctx.fillStyle = meta.trim;
    ctx.beginPath();
    ctx.moveTo(0, 1635);
    ctx.quadraticCurveTo(540, 1595, 1080, 1635);
    ctx.lineTo(1080, 1920);
    ctx.lineTo(0, 1920);
    ctx.closePath();
    ctx.fill();

    // Header text
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F6C36B';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ADVENT WITH FRIENDS', 540, 130);

    var ownerTitle = (cal.displayName || 'Winter') + "'s Winter House";
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '700 54px Lora, Georgia, serif';
    ctx.fillText(ownerTitle.slice(0, 28), 540, 206);

    var litCount = doors.filter(function (d) { return d.state !== 'empty'; }).length;

    // Lit count pill
    ctx.fillStyle = 'rgba(246, 195, 107, 0.2)';
    roundRect(ctx, 355, 240, 370, 56, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 195, 107, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFE2A3';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(litCount + ' / 24 windows lit', 540, 277);

    // Pitched Roof
    ctx.fillStyle = meta.roof;
    ctx.beginPath();
    ctx.moveTo(90, 445);
    ctx.lineTo(540, 330);
    ctx.lineTo(990, 445);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F2ECE3';
    ctx.lineWidth = 8;
    ctx.stroke();

    // House Facade (4 cols x 6 rows fits 9:16 cleanly)
    var fx = 110;
    var fy = 445;
    var fw = 860;
    var fh = 1140;
    ctx.fillStyle = meta.facade;
    roundRect(ctx, fx, fy, fw, fh, 14);
    ctx.fill();
    ctx.strokeStyle = meta.trim;
    ctx.lineWidth = 10;
    ctx.stroke();

    var cols = 4;
    var rows = 6;
    var padX = 48;
    var padY = 44;
    var gapX = 34;
    var gapY = 30;
    var cellW = (fw - padX * 2 - gapX * (cols - 1)) / cols;
    var cellH = (fh - padY * 2 - gapY * (rows - 1)) / rows;

    for (var i = 0; i < 24; i++) {
      var door = doors[i] || { day: i + 1, state: 'empty' };
      var col = i % cols;
      var row = Math.floor(i / cols);
      var wx = fx + padX + col * (cellW + gapX);
      var wy = fy + padY + row * (cellH + gapY);
      var isLit = door.state !== 'empty';

      if (isLit) {
        ctx.save();
        ctx.shadowColor = 'rgba(246, 195, 107, 0.7)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#F6C36B';
        archedWindowPath(ctx, wx, wy, cellW, cellH - 14);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = meta.paneDark;
        archedWindowPath(ctx, wx, wy, cellW, cellH - 14);
        ctx.fill();
      }

      ctx.strokeStyle = meta.trim;
      ctx.lineWidth = 4;
      archedWindowPath(ctx, wx, wy, cellW, cellH - 14);
      ctx.stroke();

      // Mullion lines
      ctx.strokeStyle = isLit ? 'rgba(60, 36, 16, 0.25)' : 'rgba(238, 220, 201, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + cellW / 2, wy + 6);
      ctx.lineTo(wx + cellW / 2, wy + cellH - 14);
      ctx.moveTo(wx + 2, wy + (cellH - 14) * 0.54);
      ctx.lineTo(wx + cellW - 2, wy + (cellH - 14) * 0.54);
      ctx.stroke();

      // Windowsill
      ctx.fillStyle = meta.trim;
      roundRect(ctx, wx - 4, wy + cellH - 16, cellW + 8, 16, 4);
      ctx.fill();

      // Day number (NO notes, NO recoveryCode!)
      ctx.fillStyle = isLit ? '#3D2712' : '#EEDCC9';
      ctx.font = '700 28px Lora, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(door.day), wx + cellW / 2, wy + (cellH - 14) * 0.45);
    }

    // Footer on snow
    var formattedCode = formatShareCode(cal.shareId);
    ctx.fillStyle = '#241E1C';
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText('Code: ' + formattedCode, 540, 1745);

    ctx.fillStyle = '#5B4D46';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Open at adventwithfriends.lat/code', 540, 1805);

    canvas.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'winter-house-' + normalizeShareCode(cal.shareId) + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, 'image/png');
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function archedWindowPath(ctx, x, y, w, h) {
    var archR = w / 2;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + archR * 0.72);
    ctx.quadraticCurveTo(x, y, x + archR, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + archR * 0.72);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  }

  function downloadDailyReminderIcs(cal) {
    var shareUrl = window.location.origin + '/calendar?t=' + encodeURIComponent(cal.shareId);
    var year = Number(cal.year) || 2026;
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var dtStamp = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) +
      'T' + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + 'Z';
    var esc = function (s) {
      return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    };

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Advent With Friends//Winter Windows//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:awf-' + normalizeShareCode(cal.shareId) + '-' + year + '@adventwithfriends.lat',
      'DTSTAMP:' + dtStamp,
      'DTSTART:' + year + '1201T090000Z',
      'DURATION:PT15M',
      'RRULE:FREQ=DAILY;UNTIL=' + year + '1224T235959Z',
      'SUMMARY:' + esc("Open today's winter window — " + (cal.displayName || 'Winter') + "'s House"),
      'DESCRIPTION:' + esc("Open today's lit window at " + shareUrl),
      'URL:' + shareUrl,
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    var blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'advent-windows-' + normalizeShareCode(cal.shareId) + '.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* ========================================================================
     MODE 1: HOME
     ======================================================================== */
  function renderHomeMode(root) {
    var activeLoc = getActiveLocale();
    var selectedTheme = DEFAULT_THEME;
    var browserTz = (activeLoc && activeLoc.defaultTimezone) || 'UTC';
    try {
      browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || browserTz;
    } catch (_) {}

    var tzOptions = COMMON_TIMEZONES.slice();
    if (browserTz && tzOptions.indexOf(browserTz) === -1) {
      tzOptions.unshift(browserTz);
    }

    var localSampleNames = (activeLoc && activeLoc.home && activeLoc.home.sampleNames) || {
      1: 'Maya', 3: 'Sam', 4: 'Lin', 7: 'Theo', 11: 'Nora', 14: 'Jules', 19: 'Kai', 24: 'Bea'
    };
    var sampleLit = {
      1: { name: localSampleNames[1] || 'Maya', sil: 0 },
      3: { name: localSampleNames[3] || 'Sam', sil: 1 },
      4: { name: localSampleNames[4] || 'Lin', sil: 2 },
      7: { name: localSampleNames[7] || 'Theo', sil: 3 },
      11: { name: localSampleNames[11] || 'Nora', sil: 4 },
      14: { name: localSampleNames[14] || 'Jules', sil: 5 },
      19: { name: localSampleNames[19] || 'Kai', sil: 2 },
      24: { name: localSampleNames[24] || 'Bea', sil: 0 }
    };
    var previewDoors = [];
    for (var d = 1; d <= MAX_DOORS; d++) {
      if (sampleLit[d]) {
        previewDoors.push({
          day: d,
          state: 'locked',
          senderName: sampleLit[d].name,
          silhouetteIndex: sampleLit[d].sil
        });
      } else {
        previewDoors.push({ day: d, state: 'empty', silhouetteIndex: (d - 1) % 6 });
      }
    }

    var scene = el('section', {
      className: 'awf-scene',
      dataset: { theme: selectedTheme }
    });
    var container = el('div', { className: 'awf-container' });
    var gridWrap = el('div', { className: 'awf-scene-inner awf-scene-inner--home' });

    // Creation Panel
    var panel = el('div', { className: 'awf-panel' });
    panel.appendChild(el('span', { className: 'awf-eyebrow', textContent: tHome('eyebrow', '24 Winter Windows · Free · No Login') }));
    panel.appendChild(el('h1', { textContent: tHome('h1', 'Make an Advent Calendar Your Friends Fill'), style: 'font-size:clamp(1.65rem,3vw,2.2rem);margin-bottom:10px;' }));
    panel.appendChild(el('p', {
      className: 'awf-lead',
      textContent: tHome('lead', 'Create a free online Advent calendar for friends. Share one link so they can leave surprise notes behind 24 windows, then open one each day from December 1 to 24.')
    }));

    var form = el('form', { className: 'awf-form-stack', novalidate: true });
    var nameInput = el('input', {
      id: 'awf-home-name',
      type: 'text',
      className: 'awf-input',
      maxlength: MAX_DISPLAY_NAME,
      required: true,
      placeholder: tHome('namePlaceholder', 'e.g. Maya'),
      autocomplete: 'name'
    });
    var nameField = el('div', null, [
      el('label', { className: 'awf-label', for: 'awf-home-name', textContent: tHome('nameLabel', 'Your name') }),
      nameInput
    ]);

    // Theme Chips
    var themeRow = el('div', { className: 'awf-theme-chips', role: 'group', 'aria-label': tHome('facadeLabel', 'Architectural facade theme') });
    var themeButtons = {};
    THEMES.forEach(function (tKey) {
      var meta = THEME_META[tKey];
      var swatch = el('span', { className: 'awf-theme-swatch' }, [
        el('span', { style: 'background:' + meta.skyBottom }),
        el('span', { style: 'background:' + meta.facade }),
        el('span', { style: 'background:' + meta.trim })
      ]);
      var btn = el('button', {
        type: 'button',
        className: 'awf-theme-chip',
        'aria-pressed': tKey === selectedTheme ? 'true' : 'false',
        onClick: function () {
          selectedTheme = tKey;
          scene.dataset.theme = tKey;
          houseObj.node.dataset.theme = tKey;
          THEMES.forEach(function (k) {
            themeButtons[k].setAttribute('aria-pressed', k === tKey ? 'true' : 'false');
          });
        }
      }, [swatch, el('span', { textContent: getThemeDisplayName(tKey) })]);
      themeButtons[tKey] = btn;
      themeRow.appendChild(btn);
    });
    var themeField = el('div', null, [
      el('span', { className: 'awf-label', textContent: tHome('facadeLabel', 'Facade style') }),
      themeRow
    ]);

    // Timezone Select
    var tzSelect = el('select', { id: 'awf-home-tz', className: 'awf-select' });
    tzOptions.forEach(function (tz) {
      tzSelect.appendChild(el('option', {
        value: tz,
        textContent: tz.replace(/_/g, ' '),
        selected: tz === browserTz
      }));
    });
    var tzField = el('div', null, [
      el('label', { className: 'awf-label', for: 'awf-home-tz', textContent: tHome('timezoneLabel', 'Calendar time zone') }),
      tzSelect
    ]);

    var errorBox = el('div', { className: 'awf-alert awf-alert-error', hidden: true });
    var createBtnLabel = tHome('createBtn', 'Create my winter house');
    var submitBtn = el('button', {
      type: 'submit',
      className: 'awf-btn awf-btn-primary',
      textContent: createBtnLabel
    });

    var altLinks = el('div', {
      style: 'display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;font-size:0.86rem;color:rgba(251,247,240,0.8);'
    }, [
      el('a', { href: '/code', textContent: tHome('haveCode', 'Have a code? Open calendar'), style: 'color:#FFE2A3;' }),
      el('a', { href: '/recover', textContent: tHome('recoverLink', 'Recover owner access'), style: 'color:rgba(251,247,240,0.78);' })
    ]);

    form.appendChild(nameField);
    form.appendChild(themeField);
    form.appendChild(tzField);
    form.appendChild(errorBox);
    form.appendChild(submitBtn);
    form.appendChild(altLinks);
    panel.appendChild(form);

    // Live House Preview
    var defaultPreviewTitle = tRuntime('housePreviewTitle', 'Your Winter House (Preview)');
    var houseObj = buildHouseElement({
      theme: selectedTheme,
      title: defaultPreviewTitle,
      litCount: Object.keys(sampleLit).length,
      doors: previewDoors,
      interactive: false,
      previewClickable: true,
      onDoorClick: function (door) {
        var examples = (activeLoc && activeLoc.runtime && activeLoc.runtime.exampleNotes) || [
          'Still smiling about our rainy walk and the café we found by accident. Same time next year?',
          'Thank you for making ordinary Tuesdays feel like something worth celebrating.',
          'Saving you the first mug of hot chocolate and the best seat by the window.',
          'Here is to more late-night chats, terrible jokes, and showing up for each other.'
        ];
        var fallbackSenders = [localSampleNames[1] || 'Maya', localSampleNames[3] || 'Sam', localSampleNames[4] || 'Lin', localSampleNames[7] || 'Theo'];
        var example = {
          day: door.day,
          senderName: door.senderName || fallbackSenders[(door.day - 1) % fallbackSenders.length],
          message: examples[(door.day - 1) % examples.length]
        };
        var body = el('div', { className: 'awf-letter-wrap' }, [
          createLetterCard(example, tRuntime('exampleBadge', 'Example note')),
          el('p', { className: 'awf-letter-explainer', textContent: tRuntime('exampleExplainer', 'On your calendar, each window holds a real note from a friend, sealed until its December morning.') })
        ]);
        var makeButton = el('button', {
          type: 'button', className: 'awf-btn awf-btn-paper-primary awf-letter-create',
          textContent: tRuntime('makeOwnBtn', 'Make my own calendar'),
          onClick: function () {
            closeModal();
            panel.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
            nameInput.focus({ preventScroll: true });
          }
        });
        decorateLetterModal(openModal(tRuntime('windowLabel', 'Window {day}', { day: door.day }), body, [makeButton]));
      }
    });

    nameInput.addEventListener('input', function () {
      var val = nameInput.value.trim();
      houseObj.titleNode.textContent = val
        ? tRuntime('housePreviewOwner', "{name}'s Winter House (Preview)", { name: val })
        : defaultPreviewTitle;
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorBox.hidden = true;
      var displayName = nameInput.value.trim();
      if (!displayName) {
        errorBox.textContent = tRuntime('nameError', 'Please enter your name so friends know whose house they are lighting.');
        errorBox.hidden = false;
        nameInput.focus();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = tRuntime('buildingBtn', 'Building your winter house…');

      var params = new URLSearchParams(window.location.search);
      var entrySource = params.get('ref') || (activeLoc ? ('home-' + activeLoc.code) : 'home');

      fetch('/api/calendars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName,
          theme: selectedTheme,
          timezone: tzSelect.value || browserTz || 'UTC'
        })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) {
              throw new Error(humanizeApiError(data.error || data.message, tRuntime('createError', 'Could not create calendar. Please try again.')));
            }
            return data;
          });
        })
        .then(function (data) {
          if (data.recoveryCode && data.shareId) {
            try {
              sessionStorage.setItem('awf_new_recovery_' + data.shareId, data.recoveryCode);
            } catch (_) {}
          }
          trackEvent('calendar_created', { theme: selectedTheme, entry_source: entrySource });
          window.location.href = appendLangParam('/calendar?t=' + encodeURIComponent(data.shareId) + '&created=1');
        })
        .catch(function (err) {
          errorBox.textContent = err.message || tRuntime('createError', 'Something went wrong. Please try again.');
          errorBox.hidden = false;
          submitBtn.disabled = false;
          submitBtn.textContent = createBtnLabel;
        });
    });

    gridWrap.appendChild(panel);
    houseObj.node.appendChild(el('p', {
      className: 'awf-demo-hint',
      textContent: tRuntime('tapHint', 'Tap a window to read an example note')
    }));
    houseObj.node.querySelectorAll('.awf-window').forEach(function (button, index) {
      button.setAttribute('aria-label', tRuntime('windowExampleAria', 'Window {day}, example note', { day: index + 1 }));
    });
    gridWrap.appendChild(houseObj.node);
    container.appendChild(gridWrap);

    var welcomeSlot = el('div');
    container.appendChild(welcomeSlot);

    scene.appendChild(container);
    root.innerHTML = '';
    root.appendChild(scene);

    // Load My Calendars
    function loadWelcomeBack() {
      fetch('/api/my-calendars', { credentials: 'same-origin' })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          welcomeSlot.innerHTML = '';
          if (!data) return;
          var list = Array.isArray(data) ? data : (data.calendars || []);
          if (!list.length) return;

          var box = el('div', { className: 'awf-welcome-back' });
          box.appendChild(el('h3', { textContent: tRuntime('welcomeHeading', 'Welcome back — Your Winter Houses'), style: 'margin:0 0 4px;font-size:1.15rem;' }));
          box.appendChild(el('p', {
            textContent: data.synced
              ? 'Synced to your Google account across devices.'
              : tRuntime('welcomeSub', 'Pick up right where you left off on this browser.'),
            style: 'margin:0;color:var(--paper-ink-muted);font-size:0.9rem;'
          }));

          var itemsWrap = el('div', { className: 'awf-saved-list' });
          list.forEach(function (cal) {
            var tKey = sanitizeTheme(cal.theme);
            var lit = cal.litCount !== undefined ? cal.litCount : (cal.filledCount !== undefined ? cal.filledCount : 0);
            var row = el('div', { className: 'awf-saved-item' }, [
              el('div', null, [
                el('div', { textContent: tRuntime('houseTitleOwner', "{name}'s Winter House", { name: cal.displayName || 'Winter' }), style: 'font-weight:700;' }),
                el('div', {
                  textContent: getThemeDisplayName(tKey) + ' · ' + tRuntime('litShort', '{lit} / 24 lit', { lit: lit }) + (cal.linkedToAccount ? ' · Synced' : ''),
                  style: 'font-size:0.84rem;color:var(--paper-ink-muted);'
                })
              ]),
              el('a', {
                href: '/calendar?t=' + encodeURIComponent(cal.shareId),
                className: 'awf-btn awf-btn-paper-primary awf-btn-sm',
                textContent: tRuntime('openBtn', 'Open')
              })
            ]);
            itemsWrap.appendChild(row);
          });
          box.appendChild(itemsWrap);
          welcomeSlot.appendChild(box);
        })
        .catch(function () {});
    }

    loadWelcomeBack();
    window.addEventListener('awf:auth-synced', loadWelcomeBack);
  }

  /* ========================================================================
     MODE 2: CALENDAR
     ======================================================================== */
  function renderCalendarMode(root) {
    var params = new URLSearchParams(window.location.search);
    var rawT = params.get('t') || '';
    var shareId = normalizeShareCode(rawT);

    if (!shareId) {
      renderCalendarStateCard(root, {
        title: 'No calendar code provided',
        message: 'Enter a 10-character winter house code to open a calendar, or create a brand new one.',
        actions: [
          { label: 'Open with Code', href: '/code', primary: true },
          { label: 'Create a Winter House', href: '/' }
        ]
      });
      return;
    }

    var currentData = null;
    var relayBannerState = null;

    function loadCalendar(openDoorAfterLoad) {
      root.innerHTML = '';
      var loadingScene = el('section', { className: 'awf-scene', dataset: { theme: DEFAULT_THEME } }, [
        el('div', { className: 'awf-container' }, [
          el('div', { className: 'awf-panel', style: 'text-align:center;padding:42px 24px;' }, [
            el('p', { textContent: 'Lighting up winter windows…', style: 'margin:0;font-size:1.05rem;' })
          ])
        ])
      ]);
      root.appendChild(loadingScene);

      fetch('/api/calendars/' + encodeURIComponent(shareId))
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { status: res.status, ok: res.ok, data: data };
          });
        })
        .then(function (resp) {
          if (!resp.ok) {
            if (resp.status === 410) {
              renderCalendarStateCard(root, {
                title: 'This calendar was deleted by its owner',
                message: 'Its winter windows and notes have been permanently removed.',
                actions: [{ label: 'Create a new Winter House', href: '/', primary: true }]
              });
              return;
            }
            if (resp.status === 400 || resp.status === 404) {
              renderCalendarStateCard(root, {
                title: 'Calendar not found',
                message: 'Check that your 10-character calendar code is correct, or start a new house.',
                actions: [
                  { label: 'Enter a different code', href: '/code', primary: true },
                  { label: 'Create a Winter House', href: '/' }
                ]
              });
              return;
            }
            throw new Error(resp.data.error || 'Could not load calendar');
          }

          if (resp.data && resp.data.status === 'deleted') {
            renderCalendarStateCard(root, {
              title: 'This calendar was deleted by its owner',
              message: 'Its winter windows and notes have been permanently removed.',
              actions: [{ label: 'Create a new Winter House', href: '/', primary: true }]
            });
            return;
          }

          currentData = resp.data;
          renderLoadedCalendar(openDoorAfterLoad);
        })
        .catch(function (err) {
          renderCalendarStateCard(root, {
            title: 'Connection hiccup',
            message: err.message || 'We could not reach the winter house right now.',
            retry: function () { loadCalendar(openDoorAfterLoad); }
          });
        });
    }

    function renderLoadedCalendar(openDoorAfterLoad) {
      var cal = currentData;
      var role = cal.role === 'owner' ? 'owner' : 'visitor';
      var theme = sanitizeTheme(cal.theme);
      var openedSet = role === 'owner' ? getOpenedDoorsSet(cal.shareId) : {};
      var maxWriter = cal.maxDoorsPerWriter || MAX_DOORS_PER_WRITER;
      var canAcceptNotes = cal.canAcceptNotes !== false;

      // Normalize 1..24 doors
      var doorMap = {};
      if (Array.isArray(cal.doors)) {
        cal.doors.forEach(function (d) {
          doorMap[Number(d.day)] = normalizeDoor(d, role, openedSet);
        });
      }
      var doors = [];
      for (var i = 1; i <= MAX_DOORS; i++) {
        doors.push(doorMap[i] || {
          day: i,
          state: 'empty',
          senderName: '',
          message: '',
          silhouetteIndex: (i - 1) % 6
        });
      }

      var litCount = doors.filter(function (d) { return d.state !== 'empty'; }).length;
      var myCount = doors.filter(function (d) { return d.state === 'mine'; }).length;
      var writerUsed = cal.writerDoorCount !== undefined ? Number(cal.writerDoorCount) : myCount;
      var remainingFills = cal.writerRemaining !== undefined
        ? Number(cal.writerRemaining)
        : Math.max(0, maxWriter - writerUsed);

      // Check return state from /advent-calendar-messages
      var pendingReturnDoor = null;
      try {
        var retCal = sessionStorage.getItem('awf_return_calendar');
        if (retCal && normalizeShareCode(retCal) === normalizeShareCode(cal.shareId)) {
          var retDoor = Number(sessionStorage.getItem('awf_return_door') || 0);
          if (retDoor >= 1 && retDoor <= MAX_DOORS) pendingReturnDoor = retDoor;
          sessionStorage.removeItem('awf_return_calendar');
          sessionStorage.removeItem('awf_return_door');
        }
      } catch (_) {}

      var scene = el('section', { className: 'awf-scene', dataset: { theme: theme } });
      var container = el('div', { className: 'awf-container awf-calendar-layout' });

      // Top Header Bar
      var headerLeft = el('div', null, [
        el('span', { className: 'awf-eyebrow', textContent: role === 'owner' ? 'Owner View' : 'Friend Invitation' }),
        el('h1', {
          textContent: (cal.displayName || 'Winter') + "'s Winter House",
          style: 'font-size:clamp(1.6rem,3.2vw,2.25rem);margin:0 0 8px;color:#FFFDF8;'
        }),
        el('div', { className: 'awf-meta-badges' }, [
          el('span', { className: 'awf-badge awf-badge-amber', textContent: litCount + ' / 24 windows lit' }),
          el('span', { className: 'awf-badge', textContent: (cal.timezone || 'UTC').replace(/_/g, ' ') }),
          role === 'owner' && cal.linkedToAccount
            ? el('span', { className: 'awf-sync-pill', textContent: 'Synced to Google account' })
            : null,
          role === 'visitor' && canAcceptNotes
            ? el('span', {
                className: 'awf-badge',
                textContent: remainingFills > 0
                  ? 'You can light up to ' + remainingFills + ' more ' + (remainingFills === 1 ? 'window' : 'windows')
                  : 'You lit all ' + maxWriter + ' of your windows'
              })
            : null
        ])
      ]);
      container.appendChild(el('div', { className: 'awf-calendar-topbar' }, [headerLeft]));

      // Owner cookie expired notice
      if (cal.hadOwnerCookie && role === 'visitor') {
        container.appendChild(el('div', { className: 'awf-alert awf-alert-warn' }, [
          document.createTextNode('Owner session expired on this browser? '),
          el('a', {
            href: '/recover?t=' + encodeURIComponent(cal.shareId),
            textContent: 'Recover owner access',
            style: 'font-weight:700;color:#5C4309;'
          })
        ]));
      }

      // First-Creation Private Recovery Card (SEPARATE from Share Card!)
      var newRecovery = '';
      try {
        newRecovery = sessionStorage.getItem('awf_new_recovery_' + cal.shareId) || '';
      } catch (_) {}

      if (newRecovery) {
        var recCard = el('div', { className: 'awf-recovery-card' });
        recCard.appendChild(el('h2', { textContent: 'Save Your Private Recovery Code', style: 'font-size:1.15rem;margin-bottom:6px;color:#241E1C;' }));
        recCard.appendChild(el('p', {
          textContent: 'Private — keep this only for yourself. Never include it when sharing with friends.',
          style: 'margin:0;font-size:0.92rem;color:#5C4309;font-weight:600;'
        }));

        var copyRecBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-secondary awf-btn-sm',
          textContent: 'Copy recovery code',
          onClick: function () {
            copyText(newRecovery).then(function () { flashButtonLabel(copyRecBtn, 'Copied!'); }).catch(function () {});
          }
        });
        var savedRecBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-paper-primary awf-btn-sm',
          textContent: "I've saved it",
          onClick: function () {
            try { sessionStorage.removeItem('awf_new_recovery_' + cal.shareId); } catch (_) {}
            if (recCard.parentNode) recCard.parentNode.removeChild(recCard);
          }
        });

        recCard.appendChild(el('div', { className: 'awf-recovery-code-box' }, [
          el('code', { className: 'awf-mono', textContent: newRecovery, style: 'font-size:1.1rem;font-weight:700;flex:1 1 auto;' }),
          copyRecBtn,
          savedRecBtn
        ]));
        if (!cal.linkedToAccount && typeof window.__awfOpenAccountModal === 'function') {
          var syncHint = el('p', { style: 'margin:10px 0 0;font-size:0.86rem;color:#5C4309;' }, [
            document.createTextNode('Want cross-device access without typing this code? '),
            el('button', {
              type: 'button',
              textContent: 'Sign in with Google to sync',
              style: 'background:none;border:none;padding:0;color:#5C4309;font-weight:700;text-decoration:underline;cursor:pointer;font-size:inherit;',
              onClick: function () {
                if (typeof window.__awfOpenAccountModal === 'function') {
                  window.__awfOpenAccountModal();
                }
              }
            })
          ]);
          recCard.appendChild(syncHint);
        }
        container.appendChild(recCard);
      }

      // Owner Share Card (NEVER contains recoveryCode)
      if (role === 'owner') {
        var shareUrl = appendLangParam(window.location.origin + '/calendar?t=' + encodeURIComponent(cal.shareId));
        var formattedCode = formatShareCode(cal.shareId);
        var inviteMsg = tRuntime(
          'inviteMessage',
          'I made a little Advent calendar. Will you pick one window and leave me a short note? No account needed: {url}',
          { url: shareUrl, code: formattedCode }
        );

        var shareCard = el('div', { className: 'awf-share-card' });
        shareCard.appendChild(el('h2', {
          textContent: tRuntime('shareHeading', 'Send to one friend to light your first window'),
          style: 'font-size:1.12rem;margin-bottom:6px;'
        }));
        shareCard.appendChild(el('p', {
          textContent: tRuntime('shareSub', 'Share your link or 10-character code. Each friend can light up to {max} dark windows.', { max: maxWriter }),
          style: 'margin:0 0 14px;font-size:0.9rem;color:rgba(251,247,240,0.82);'
        }));

        var shareBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-primary awf-btn-sm',
          textContent: tRuntime('sharePrimaryBtn', 'Send invite to a friend'),
          onClick: function () {
            if (navigator.share) {
              navigator.share({
                title: (cal.displayName || 'Winter') + "'s Winter House",
                text: inviteMsg,
                url: shareUrl
              }).then(function () {
                trackEvent('calendar_shared', { share_channel: 'native_share' });
              }).catch(function () {});
            } else {
              copyText(inviteMsg).then(function () {
                flashButtonLabel(shareBtn, tRuntime('inviteCopied', 'Invite copied!'));
                trackEvent('calendar_shared', { share_channel: 'copy_invite' });
              }).catch(function () {});
            }
          }
        });

        var copyLinkBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: tRuntime('shareCopyBtn', 'Copy link'),
          onClick: function () {
            copyText(shareUrl).then(function () {
              flashButtonLabel(copyLinkBtn, tRuntime('copiedText', 'Link copied!'));
              trackEvent('calendar_shared', { share_channel: 'copy_link' });
            }).catch(function () {});
          }
        });

        var copyCodeBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: tRuntime('shareCopyCodeBtn', 'Copy code'),
          onClick: function () {
            copyText(formattedCode).then(function () {
              flashButtonLabel(copyCodeBtn, tRuntime('codeCopied', 'Code copied!'));
              trackEvent('calendar_shared', { share_channel: 'copy_code' });
            }).catch(function () {});
          }
        });

        var storyBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: 'Story image (9:16)',
          onClick: function () {
            generateStoryPngAndDownload(cal, doors);
            flashButtonLabel(storyBtn, 'Downloaded!');
            trackEvent('calendar_shared', { share_channel: 'story_image' });
          }
        });

        var icsBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: 'Daily Dec reminder (.ics)',
          onClick: function () {
            downloadDailyReminderIcs(cal);
            flashButtonLabel(icsBtn, 'Saved .ics!');
            trackEvent('calendar_shared', { share_channel: 'ics_reminder' });
          }
        });

        shareCard.appendChild(el('div', { className: 'awf-share-row' }, [
          el('div', { className: 'awf-share-code-pill', textContent: formattedCode }),
          el('div', { className: 'awf-share-actions' }, [copyLinkBtn, copyCodeBtn, shareBtn, storyBtn, icsBtn])
        ]));
        container.appendChild(shareCard);
      }

      // Celebratory Post-Submit Relay Card
      if (relayBannerState) {
        var relayCard = el('div', { className: 'awf-relay-card' }, [
          el('div', null, [
            el('strong', { textContent: 'Window #' + relayBannerState.day + ' is glowing!', style: 'display:block;font-size:1.05rem;' }),
            el('span', {
              textContent: 'Your note is tucked behind the amber glass for ' + (cal.displayName || 'your friend') + '.',
              style: 'font-size:0.9rem;color:var(--paper-ink-muted);'
            })
          ]),
          el('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
            el('a', {
              href: '/?ref=visitor_cta',
              className: 'awf-btn awf-btn-paper-primary awf-btn-sm',
              textContent: 'Make my own calendar'
            }),
            el('button', {
              type: 'button',
              className: 'awf-btn awf-btn-ghost awf-btn-sm',
              textContent: 'Dismiss',
              onClick: function () {
                relayBannerState = null;
                if (relayCard.parentNode) relayCard.parentNode.removeChild(relayCard);
              }
            })
          ])
        ]);
        container.appendChild(relayCard);
      }

      // 24-Window House Grid
      var houseObj = buildHouseElement({
        theme: theme,
        title: (cal.displayName || 'Winter') + "'s Winter House" + (cal.isGolden ? ' ✨' : ''),
        litCount: litCount,
        doors: doors,
        interactive: true,
        canAcceptNotes: canAcceptNotes,
        onDoorClick: function (door) {
          handleDoorClick(door);
        }
      });
      if (cal.isGolden && houseObj && houseObj.node) {
        houseObj.node.classList.add('awf-house--golden');
      }
      container.appendChild(houseObj.node);

      // Footer bar & Owner Manage section
      var footerLeft = el('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
        el('a', { href: '/recover?t=' + encodeURIComponent(cal.shareId), textContent: 'I made this calendar' })
      ]);
      if (!cal.isGolden) {
        var goldenBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: '✨ Golden Calendar (' + GOLDEN_CALENDAR_COST + ' ❄)',
          onClick: function () {
            var creditKey = 'golden:' + cal.shareId;
            goldenBtn.disabled = true;
            goldenBtn.textContent = 'Upgrading…';
            spendGfCredits(creditKey, GOLDEN_CALENDAR_COST, 'Golden Calendar: ' + cal.shareId)
              .then(function () {
                return fetch('/api/calendars/' + encodeURIComponent(cal.shareId) + '/golden', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ creditKey: creditKey })
                });
              })
              .then(function (res) {
                if (!res.ok) throw new Error('Could not upgrade to Golden Calendar.');
                loadCalendar();
              })
              .catch(function (err) {
                alert(err.message || 'Upgrade failed.');
                goldenBtn.disabled = false;
                goldenBtn.textContent = '✨ Golden Calendar (' + GOLDEN_CALENDAR_COST + ' ❄)';
              });
          }
        });
        footerLeft.appendChild(goldenBtn);
      }
      var footerRight = el('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' });

      if (role === 'owner') {
        var editHouseBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: 'Edit house',
          onClick: function () {
            var nameIn = el('input', { type: 'text', className: 'awf-input', maxlength: MAX_DISPLAY_NAME, value: cal.displayName || '' });
            var themeSel = el('select', { className: 'awf-select' }, THEMES.map(function (k) {
              var opt = el('option', { value: k, textContent: THEME_META[k].name });
              if (k === theme) opt.selected = true;
              return opt;
            }));
            var tzSel = el('select', { className: 'awf-select' }, COMMON_TIMEZONES.map(function (z) {
              var opt = el('option', { value: z, textContent: z });
              if (z === cal.timezone) opt.selected = true;
              return opt;
            }));
            var editErr = el('div', { className: 'awf-alert awf-alert-error', hidden: true });
            var editForm = el('div', { className: 'awf-form-stack' }, [
              el('div', null, [el('label', { className: 'awf-label', textContent: 'House name' }), nameIn]),
              el('div', null, [el('label', { className: 'awf-label', textContent: 'Facade style' }), themeSel]),
              el('div', null, [el('label', { className: 'awf-label', textContent: 'Time zone' }), tzSel]),
              editErr
            ]);
            var saveBtn = el('button', {
              type: 'button',
              className: 'awf-btn awf-btn-paper-primary',
              textContent: 'Save changes',
              onClick: function () {
                saveBtn.disabled = true;
                editErr.hidden = true;
                fetch('/api/calendars/' + encodeURIComponent(cal.shareId), {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    displayName: nameIn.value.trim(),
                    theme: themeSel.value,
                    timezone: tzSel.value
                  })
                })
                  .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
                  .then(function (res) {
                    if (!res.ok) throw new Error(res.d.error || 'Could not save changes.');
                    closeModal();
                    loadCalendar();
                  })
                  .catch(function (e) {
                    editErr.textContent = e.message;
                    editErr.hidden = false;
                    saveBtn.disabled = false;
                  });
              }
            });
            openModal('Edit Your Winter House', editForm, [
              el('button', { type: 'button', className: 'awf-btn awf-btn-secondary', textContent: 'Cancel', onClick: closeModal }),
              saveBtn
            ]);
          }
        });
        footerRight.appendChild(editHouseBtn);
        var unlockedDoors = doors.filter(function (d) { return d.status === 'unlocked' && d.message; });
        if (unlockedDoors.length > 0) {
          var exportBtn = el('button', {
            type: 'button',
            className: 'awf-btn awf-btn-dusk awf-btn-sm',
            textContent: 'Download unlocked notes (' + unlockedDoors.length + ')',
            onClick: function () {
              var lines = [
                (cal.displayName || 'Winter') + "'s Winter House (" + cal.year + ')',
                'Share code: ' + formatShareCode(cal.shareId),
                '========================================',
                ''
              ];
              unlockedDoors.forEach(function (d) {
                lines.push('December ' + d.day + ' — from ' + (d.senderName || 'A friend'));
                lines.push(d.message);
                lines.push('');
              });
              var blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
              var dlUrl = URL.createObjectURL(blob);
              var a = document.createElement('a');
              a.href = dlUrl;
              a.download = 'winter-house-' + cal.shareId.toLowerCase() + '-notes.txt';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setTimeout(function () { URL.revokeObjectURL(dlUrl); }, 1000);
            }
          });
          footerRight.appendChild(exportBtn);
        }

        var deleteInitBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: 'Delete this calendar'
        });
        var confirmRow = el('div', { style: 'display:none;align-items:center;gap:8px;flex-wrap:wrap;' });
        var confirmYesBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-danger awf-btn-sm',
          textContent: 'Yes, permanently delete'
        });
        var confirmCancelBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-dusk awf-btn-sm',
          textContent: 'Cancel'
        });

        deleteInitBtn.addEventListener('click', function () {
          deleteInitBtn.style.display = 'none';
          confirmRow.style.display = 'flex';
        });
        confirmCancelBtn.addEventListener('click', function () {
          confirmRow.style.display = 'none';
          deleteInitBtn.style.display = 'inline-flex';
        });
        confirmYesBtn.addEventListener('click', function () {
          confirmYesBtn.disabled = true;
          confirmYesBtn.textContent = 'Deleting…';
          fetch('/api/calendars/' + encodeURIComponent(cal.shareId), { method: 'DELETE' })
            .then(function (res) {
              if (!res.ok) throw new Error('Could not delete calendar');
              renderCalendarStateCard(root, {
                title: 'This calendar was deleted by its owner',
                message: 'Your winter house and all its notes have been permanently deleted.',
                actions: [{ label: 'Create a new Winter House', href: '/', primary: true }]
              });
            })
            .catch(function (err) {
              confirmYesBtn.disabled = false;
              confirmYesBtn.textContent = 'Yes, permanently delete';
              alert(err.message || 'Delete failed. Please try again.');
            });
        });

        confirmRow.appendChild(confirmYesBtn);
        confirmRow.appendChild(confirmCancelBtn);
        footerRight.appendChild(deleteInitBtn);
        footerRight.appendChild(confirmRow);
      }

      container.appendChild(el('div', { className: 'awf-calendar-footer-bar' }, [footerLeft, footerRight]));
      scene.appendChild(container);
      root.innerHTML = '';
      root.appendChild(scene);

      var autoDay = openDoorAfterLoad || pendingReturnDoor;
      if (autoDay) {
        var matchDoor = doors[autoDay - 1];
        if (matchDoor && matchDoor.state === 'empty' && canAcceptNotes) {
          openLightWindowModal(matchDoor.day);
        }
      }

      function handleDoorClick(door) {
        if (door.state === 'empty') {
          if (!canAcceptNotes) {
            openModal('Calendar closed', el('p', {
              textContent: 'This calendar is closed for new notes (Dec 24 has passed).',
              style: 'margin:0;'
            }), [
              el('button', { type: 'button', className: 'awf-btn awf-btn-paper-primary', textContent: 'Close', onClick: closeModal })
            ]);
            return;
          }
          openLightWindowModal(door.day);
          return;
        }

        if (door.state === 'locked') {
          var lockedErr = el('div', { className: 'awf-alert awf-alert-error', hidden: true, style: 'margin-top:10px;' });
          var lockedBody = el('div', null, [
            el('p', {
              textContent: 'Window #' + door.day + ' is lit by ' + door.senderName + '.',
              style: 'margin:0 0 8px;font-weight:600;font-size:1.05rem;'
            }),
            el('p', {
              textContent: 'Opens Dec ' + door.day + ' at midnight (' + (cal.timezone || 'UTC').replace(/_/g, ' ') + ').',
              style: 'margin:0;color:var(--paper-ink-muted);'
            }),
            lockedErr
          ]);
          var lockedActions = [];
          if (role === 'owner') {
            var peekBtn = el('button', {
              type: 'button',
              className: 'awf-btn awf-btn-secondary',
              textContent: '👀 Peek for 15s (' + PEEK_TOMORROW_COST + ' ❄)',
              onClick: function () {
                var creditKey = 'peek:' + cal.shareId + ':d' + door.day;
                peekBtn.disabled = true;
                peekBtn.textContent = 'Unlocking peek…';
                lockedErr.hidden = true;
                spendGfCredits(creditKey, PEEK_TOMORROW_COST, 'Peek Window #' + door.day)
                  .then(function () {
                    return fetch('/api/calendars/' + encodeURIComponent(cal.shareId) + '/doors/' + door.day + '/peek', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ creditKey: creditKey })
                    });
                  })
                  .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
                  .then(function (res) {
                    if (!res.ok) throw new Error(res.d.error || 'Could not peek this window.');
                    closeModal();
                    var secs = Number(res.d.peekSeconds || 15);
                    var timerPill = el('span', { className: 'awf-peek-timer', textContent: 'Sneak peek · ' + secs + 's left' });
                    var pCard = createLetterCard(res.d, 'Sneak peek');
                    if (res.d.photoData) {
                      pCard.appendChild(el('img', { src: res.d.photoData, alt: 'Peek photo', className: 'awf-note-photo' }));
                    }
                    var pWrap = el('div', null, [timerPill, pCard]);
                    openModal('Window #' + door.day + ' · Sneak Peek', pWrap, [
                      el('button', { type: 'button', className: 'awf-btn awf-btn-paper-primary', textContent: 'Close', onClick: closeModal })
                    ]);
                    var iv = setInterval(function () {
                      secs--;
                      if (secs <= 0) {
                        clearInterval(iv);
                        closeModal();
                      } else {
                        timerPill.textContent = 'Sneak peek · ' + secs + 's left';
                      }
                    }, 1000);
                  })
                  .catch(function (e) {
                    lockedErr.textContent = e.message || 'Peek failed.';
                    lockedErr.hidden = false;
                    peekBtn.disabled = false;
                    peekBtn.textContent = '👀 Peek for 15s (' + PEEK_TOMORROW_COST + ' ❄)';
                  });
              }
            });
            lockedActions.push(peekBtn);
          } else if (canAcceptNotes) {
            lockedActions.push(el('button', {
              type: 'button',
              className: 'awf-btn awf-btn-secondary',
              textContent: '✨ Share this window (paid style)',
              onClick: function () {
                closeModal();
                openLightWindowModal(door.day, { requirePaidStyle: true });
              }
            }));
          }
          lockedActions.push(el('button', { type: 'button', className: 'awf-btn awf-btn-paper-primary', textContent: 'Back to house', onClick: closeModal }));
          openModal('Window #' + door.day + ' · Sealed', lockedBody, lockedActions);
          return;
        }

        if (door.state === 'unlocked' || door.state === 'opened') {
          var firstOpen = markDoorOpenedLocal(cal.shareId, door.day);
          if (firstOpen) {
            trackEvent('door_opened', { day: door.day, theme: theme });
          }
          openStationeryModal(door, false);
          if (door.state === 'unlocked') {
            door.state = 'opened';
            // Refresh grid badge gently after opening
            var btnList = container.querySelectorAll('.awf-window');
            var targetWin = btnList[door.day - 1];
            if (targetWin) {
              targetWin.classList.remove('awf-window--unlocked');
              targetWin.classList.add('awf-window--opened');
              var badge = targetWin.querySelector('.awf-window-badge');
              if (badge) badge.textContent = 'Opened ✓';
            }
          }
          return;
        }

        if (door.state === 'mine') {
          openStationeryModal(door, true);
        }
      }

      function openStationeryModal(door, isWriterMine) {
        var card = createLetterCard(door, isWriterMine ? 'Your note' : 'A note for you');
        if (door.photoData) {
          card.appendChild(el('img', {
            src: door.photoData,
            alt: 'Attached memory photo for Window #' + door.day,
            className: 'awf-note-photo'
          }));
        }

        var bodyWrap = el('div', { style: 'display:flex;flex-direction:column;gap:12px;' }, [card]);
        if (Array.isArray(door.sharedNotes) && door.sharedNotes.length > 0) {
          door.sharedNotes.forEach(function (sn) {
            var sc = createLetterCard(sn, 'Shared note (' + (sn.doorStyle || 'gold') + ')');
            if (sn.photoData) {
              sc.appendChild(el('img', { src: sn.photoData, alt: 'Shared memory photo', className: 'awf-note-photo' }));
            }
            bodyWrap.appendChild(sc);
          });
        }
        if (isWriterMine) {
          bodyWrap.appendChild(el('p', {
            textContent: 'Opens for ' + (cal.displayName || 'the recipient') + ' on Dec ' + door.day + '.',
            style: 'margin:0;font-size:0.88rem;color:var(--paper-ink-muted);'
          }));
        }

        var deleteBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-ghost awf-btn-sm',
          textContent: isWriterMine ? 'Delete my note' : 'Delete note',
          style: 'color:#8E2B2B;'
        });
        var confirmBox = el('div', { style: 'display:none;align-items:center;gap:8px;flex-wrap:wrap;margin-right:auto;' });
        var confirmDelBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-danger awf-btn-sm',
          textContent: 'Confirm delete'
        });
        var cancelDelBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-secondary awf-btn-sm',
          textContent: 'Keep'
        });
        var errP = el('div', { className: 'awf-alert awf-alert-error', hidden: true });
        bodyWrap.appendChild(errP);

        deleteBtn.addEventListener('click', function () {
          deleteBtn.style.display = 'none';
          confirmBox.style.display = 'flex';
        });
        cancelDelBtn.addEventListener('click', function () {
          confirmBox.style.display = 'none';
          deleteBtn.style.display = 'inline-flex';
        });
        confirmDelBtn.addEventListener('click', function () {
          confirmDelBtn.disabled = true;
          confirmDelBtn.textContent = 'Removing…';
          fetch('/api/calendars/' + encodeURIComponent(cal.shareId) + '/doors/' + door.day, {
            method: 'DELETE'
          })
            .then(function (res) {
              if (!res.ok) throw new Error('Could not delete note.');
              closeModal();
              loadCalendar();
            })
            .catch(function (err) {
              errP.textContent = err.message || 'Delete failed.';
              errP.hidden = false;
              confirmDelBtn.disabled = false;
              confirmDelBtn.textContent = 'Confirm delete';
            });
        });

        confirmBox.appendChild(confirmDelBtn);
        confirmBox.appendChild(cancelDelBtn);

        var doneBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-paper-primary',
          textContent: 'Close',
          onClick: closeModal
        });

        decorateLetterModal(openModal('Window #' + door.day, bodyWrap, [deleteBtn, confirmBox, doneBtn]));
      }

      function openLightWindowModal(initialDay, modalOpts) {
        var selectedDay = Number(initialDay);
        var requirePaidStyle = Boolean(modalOpts && modalOpts.requirePaidStyle);
        var selectedStyle = requirePaidStyle ? 'gold' : 'classic';
        var attachedPhotoData = null;

        var fromInput = el('input', {
          id: 'awf-door-from',
          type: 'text',
          className: 'awf-input',
          maxlength: MAX_SENDER_NAME,
          required: true,
          placeholder: 'Your name'
        });

        var anonCheckbox = el('input', { type: 'checkbox', id: 'awf-door-anon' });
        var anonRow = el('label', { className: 'awf-check-row', for: 'awf-door-anon' }, [
          anonCheckbox,
          el('span', { textContent: 'Hide my name (appear as Anonymous)' })
        ]);
        anonCheckbox.addEventListener('change', function () {
          fromInput.disabled = anonCheckbox.checked;
          if (anonCheckbox.checked) fromInput.placeholder = 'Anonymous';
          else fromInput.placeholder = 'Your name';
        });

        // Paid Door Style Picker
        var stylePicker = el('div', { className: 'awf-style-picker' });
        var styleBtns = [];
        function getSelectedCost() {
          var st = DOOR_STYLES.find(function (s) { return s.key === selectedStyle; });
          return (st ? st.cost : 0) + (attachedPhotoData ? PHOTO_UPLOAD_COST : 0);
        }
        function refreshSubmitLabel() {
          var cost = getSelectedCost();
          var base = requirePaidStyle ? 'Share Window #' + selectedDay : 'Light Window #' + selectedDay;
          submitDoorBtn.textContent = cost > 0 ? base + ' (' + cost + ' ❄)' : base;
        }
        DOOR_STYLES.forEach(function (st) {
          if (requirePaidStyle && st.cost === 0) return;
          var btn = el('button', {
            type: 'button',
            className: 'awf-style-option awf-style-option--' + st.key + (st.key === selectedStyle ? ' is-selected' : ''),
            onClick: function () {
              selectedStyle = st.key;
              styleBtns.forEach(function (item) {
                item.btn.classList.toggle('is-selected', item.key === selectedStyle);
              });
              refreshSubmitLabel();
            }
          }, [
            el('span', { className: 'awf-style-swatch awf-style-swatch--' + st.key, 'aria-hidden': 'true' }, [
              el('span', { className: 'awf-style-swatch-pane' })
            ]),
            el('strong', { textContent: st.name }),
            el('span', { textContent: st.cost === 0 ? 'Free' : st.cost + ' ❄', style: 'color:var(--paper-ink-muted);font-size:0.78rem;' })
          ]);
          styleBtns.push({ key: st.key, btn: btn });
          stylePicker.appendChild(btn);
        });

        // Paid Photo Upload (custom English UI, hides native browser file input)
        var photoInput = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true });
        var photoFileName = el('span', { textContent: 'No photo selected', style: 'font-size:0.84rem;color:var(--paper-ink-muted);' });
        var photoTriggerBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-secondary awf-btn-sm',
          textContent: '📷 Choose photo',
          onClick: function () { photoInput.click(); }
        });
        var photoRow = el('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px;' }, [
          photoTriggerBtn,
          photoFileName
        ]);
        var photoPreview = el('img', { className: 'awf-note-photo', hidden: true, alt: 'Selected photo preview' });
        var photoClearBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-ghost awf-btn-sm',
          textContent: 'Remove photo',
          hidden: true,
          onClick: function () {
            attachedPhotoData = null;
            photoInput.value = '';
            photoFileName.textContent = 'No photo selected';
            photoPreview.hidden = true;
            photoClearBtn.hidden = true;
            refreshSubmitLabel();
          }
        });
        photoInput.addEventListener('change', function () {
          var f = photoInput.files && photoInput.files[0];
          if (!f) return;
          alertBox.hidden = true;
          photoFileName.textContent = 'Optimizing photo…';
          compressImageFile(f).then(
            function (dataUrl) {
              attachedPhotoData = dataUrl;
              photoFileName.textContent = f.name || 'Photo attached';
              photoPreview.src = dataUrl;
              photoPreview.hidden = false;
              photoClearBtn.hidden = false;
              refreshSubmitLabel();
            },
            function (err) {
              alertBox.className = 'awf-alert awf-alert-error';
              alertBox.textContent = err.message;
              alertBox.hidden = false;
              photoInput.value = '';
              photoFileName.textContent = 'No photo selected';
            }
          );
        });

        // Viral "Also create my own winter house" checkbox
        var viralCheckbox = el('input', { type: 'checkbox', id: 'awf-door-viral' });
        var viralRow = el('label', { className: 'awf-check-row', for: 'awf-door-viral' }, [
          viralCheckbox,
          el('span', { textContent: 'Also create my own free winter house right after sending' })
        ]);

        var msgInput = el('textarea', {
          id: 'awf-door-msg',
          className: 'awf-textarea',
          maxlength: MAX_MESSAGE_LENGTH,
          required: true,
          placeholder: 'Write a warm note, memory, or small holiday wish…'
        });

        var charCounter = el('span', { textContent: '0 / ' + MAX_MESSAGE_LENGTH });
        function updateCounter() {
          charCounter.textContent = msgInput.value.length + ' / ' + MAX_MESSAGE_LENGTH;
        }
        msgInput.addEventListener('input', updateCounter);

        // Need an idea? In-modal drawer
        var ideasDrawer = el('div', { className: 'awf-ideas-drawer', hidden: true });
        var ideasBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-secondary awf-btn-sm',
          textContent: 'Need an idea?'
        });

        var ideasLoaded = false;
        var usedIdeaDrawer = false;
        ideasBtn.addEventListener('click', function () {
          ideasDrawer.hidden = !ideasDrawer.hidden;
          if (!ideasDrawer.hidden) {
            usedIdeaDrawer = true;
            if (!ideasLoaded) {
              ideasLoaded = true;
              ideasDrawer.textContent = 'Loading ideas…';
              loadMessageIdeas().then(function (grouped) {
                renderIdeasDrawer(grouped);
              });
            }
          }
        });

        function renderIdeasDrawer(grouped) {
          ideasDrawer.innerHTML = '';
          var activeCat = MESSAGE_CATEGORIES[0];
          var tabsRow = el('div', { className: 'awf-ideas-tabs' });
          var listWrap = el('div', { style: 'display:flex;flex-direction:column;gap:6px;' });

          function renderItems() {
            listWrap.innerHTML = '';
            (grouped[activeCat] || []).forEach(function (txt) {
              var itemBtn = el('button', {
                type: 'button',
                className: 'awf-idea-item',
                textContent: txt,
                onClick: function () {
                  msgInput.value = txt.slice(0, MAX_MESSAGE_LENGTH);
                  updateCounter();
                  msgInput.focus();
                }
              });
              listWrap.appendChild(itemBtn);
            });
          }

          MESSAGE_CATEGORIES.forEach(function (cat) {
            var tab = el('button', {
              type: 'button',
              className: 'awf-idea-tab' + (cat === activeCat ? ' is-active' : ''),
              textContent: cat,
              onClick: function () {
                activeCat = cat;
                tabsRow.querySelectorAll('.awf-idea-tab').forEach(function (t) {
                  t.classList.toggle('is-active', t.textContent === cat);
                });
                renderItems();
              }
            });
            tabsRow.appendChild(tab);
          });

          var fullPageLink = el('a', {
            href: '/advent-calendar-messages',
            textContent: 'Open full messages page ↗',
            style: 'font-size:0.84rem;font-weight:600;align-self:flex-end;',
            onClick: function () {
              try {
                sessionStorage.setItem('awf_return_calendar', cal.shareId);
                sessionStorage.setItem('awf_return_door', String(selectedDay));
              } catch (_) {}
            }
          });

          renderItems();
          ideasDrawer.appendChild(tabsRow);
          ideasDrawer.appendChild(listWrap);
          ideasDrawer.appendChild(fullPageLink);
        }

        var alertBox = el('div', { className: 'awf-alert awf-alert-error', hidden: true });
        var pillsWrap = el('div', { className: 'awf-empty-pills', hidden: true });

        var pickerIcons = ['⭐', '🎁', '🔔', '🎄', '❤️', '⛄', '☕', '🧦', '🦌', '🍪', '🕯️', '🧸'];
        var selectedIcon = (selectedDay - 1) % pickerIcons.length;
        var iconPicker = el('div', { className: 'awf-icon-picker', role: 'radiogroup', 'aria-label': tRuntime('iconLabel', 'Choose a window icon') });
        var iconBtns = [];
        pickerIcons.forEach(function (ico, idx) {
          var btn = el('button', {
            type: 'button',
            className: 'awf-icon-opt' + (idx === selectedIcon ? ' is-selected' : ''),
            textContent: ico,
            'aria-checked': idx === selectedIcon ? 'true' : 'false',
            role: 'radio',
            onClick: function () {
              selectedIcon = idx;
              iconBtns.forEach(function (b, j) {
                var on = j === idx;
                b.classList.toggle('is-selected', on);
                b.setAttribute('aria-checked', on ? 'true' : 'false');
              });
            }
          });
          iconBtns.push(btn);
          iconPicker.appendChild(btn);
        });

        var formWrap = el('form', { className: 'awf-form-stack', novalidate: true }, [
          el('div', null, [
            el('span', { className: 'awf-label', textContent: tRuntime('iconLabel', 'Choose a window icon') }),
            iconPicker
          ]),
          el('div', null, [
            el('label', { className: 'awf-label', for: 'awf-door-from', textContent: 'From' }),
            fromInput,
            el('div', { style: 'margin-top:6px;' }, [anonRow])
          ]),
          el('div', null, [
            el('span', { className: 'awf-label', textContent: requirePaidStyle ? 'Choose a paid style to share this window' : 'Window style (optional upgrade)' }),
            stylePicker
          ]),
          el('div', null, [
            el('span', { className: 'awf-label', textContent: 'Attach a keepsake photo (+' + PHOTO_UPLOAD_COST + ' ❄, optional)' }),
            photoInput,
            photoRow,
            photoPreview,
            photoClearBtn
          ]),
          el('div', null, [
            el('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;' }, [
              el('label', { className: 'awf-label', for: 'awf-door-msg', textContent: 'Your note', style: 'margin:0;' }),
              ideasBtn
            ]),
            msgInput,
            el('div', { className: 'awf-field-meta' }, [
              el('span', { textContent: 'Opens Dec ' + selectedDay + ' for ' + (cal.displayName || 'your friend') }),
              charCounter
            ])
          ]),
          ideasDrawer,
          el('div', { style: 'padding-top:4px;border-top:1px solid var(--paper-border);' }, [viralRow]),
          alertBox,
          pillsWrap
        ]);

        var cancelBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-secondary',
          textContent: 'Cancel',
          onClick: closeModal
        });
        var submitDoorBtn = el('button', {
          type: 'button',
          className: 'awf-btn awf-btn-paper-primary',
          textContent: 'Light Window #' + selectedDay
        });

        var modalRefs = openModal('Light Window #' + selectedDay, formWrap, [cancelBtn, submitDoorBtn]);

        function updateModalDay(newDay) {
          selectedDay = Number(newDay);
          if (modalRefs && modalRefs.headerTitle) {
            modalRefs.headerTitle.textContent = 'Light Window #' + selectedDay;
          }
          submitDoorBtn.textContent = 'Light Window #' + selectedDay;
          var metaSpan = formWrap.querySelector('.awf-field-meta span');
          if (metaSpan) metaSpan.textContent = 'Opens Dec ' + selectedDay + ' for ' + (cal.displayName || 'your friend');
        }

        function submitDoorNote() {
          alertBox.hidden = true;
          var isAnonymous = Boolean(anonCheckbox.checked);
          var senderName = isAnonymous ? 'Anonymous' : fromInput.value.trim();
          var message = msgInput.value.trim();

          if (!isAnonymous && !senderName) {
            alertBox.textContent = 'Please add your name in the From field (or tick Hide my name).';
            alertBox.hidden = false;
            fromInput.focus();
            return;
          }
          if (!message) {
            alertBox.textContent = 'Please write a short note before lighting this window.';
            alertBox.hidden = false;
            msgInput.focus();
            return;
          }

          var totalCost = getSelectedCost();
          var creditKey = totalCost > 0
            ? 'door:' + cal.shareId + ':d' + selectedDay + ':' + Date.now().toString(36)
            : '';

          submitDoorBtn.disabled = true;
          submitDoorBtn.textContent = totalCost > 0 ? 'Spending credits…' : 'Lighting window…';

          spendGfCredits(creditKey, totalCost, 'Window #' + selectedDay + ' (' + selectedStyle + (attachedPhotoData ? '+photo' : '') + ')')
            .then(function () {
              submitDoorBtn.textContent = 'Lighting window…';
              return fetch('/api/calendars/' + encodeURIComponent(cal.shareId) + '/doors/' + selectedDay, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  senderName: senderName,
                  isAnonymous: isAnonymous,
                  message: message,
                  silhouetteIndex: selectedIcon,
                  doorStyle: selectedStyle,
                  photoData: attachedPhotoData,
                  creditKey: creditKey
                })
              });
            })
            .then(function (res) {
              return res.json().catch(function () { return {}; }).then(function (data) {
                return { status: res.status, ok: res.ok, data: data };
              });
            })
            .then(function (resp) {
              if (resp.status === 409 && (resp.data.error === 'DOOR_TAKEN' || resp.data.code === 'DOOR_TAKEN' || Array.isArray(resp.data.emptyDays))) {
                var emptyDays = Array.isArray(resp.data.emptyDays) && resp.data.emptyDays.length
                  ? resp.data.emptyDays
                  : doors.filter(function (d) { return d.state === 'empty' && d.day !== selectedDay; }).map(function (d) { return d.day; });

                alertBox.className = 'awf-alert awf-alert-warn';
                alertBox.textContent = emptyDays.length
                  ? 'Window #' + selectedDay + ' was just lit! Pick another dark window below, or choose a paid style above to share this window:'
                  : 'Window #' + selectedDay + ' is already lit—choose a paid style above to share it!';
                alertBox.hidden = false;

                pillsWrap.innerHTML = '';
                if (emptyDays.length) {
                  pillsWrap.hidden = false;
                  emptyDays.forEach(function (dNum) {
                    var pill = el('button', {
                      type: 'button',
                      className: 'awf-day-pill',
                      textContent: '#' + dNum,
                      onClick: function () {
                        pillsWrap.querySelectorAll('.awf-day-pill').forEach(function (p) {
                          p.classList.remove('is-selected');
                        });
                        pill.classList.add('is-selected');
                        updateModalDay(dNum);
                        alertBox.className = 'awf-alert awf-alert-info';
                        alertBox.textContent = 'Switched to Window #' + dNum + ' — click Light Window #' + dNum + ' to send your note.';
                      }
                    });
                    pillsWrap.appendChild(pill);
                  });
                }
                submitDoorBtn.disabled = false;
                refreshSubmitLabel();
                return;
              }

              if (!resp.ok) {
                throw new Error(humanizeApiError(resp.data.error || resp.data.message, 'Could not light this window.'));
              }

              trackEvent('door_filled', { day: selectedDay, theme: theme, used_idea_drawer: usedIdeaDrawer });
              relayBannerState = { day: selectedDay };
              var wantsViral = Boolean(viralCheckbox.checked);
              closeModal();

              if (wantsViral) {
                var myName = isAnonymous ? 'My' : senderName;
                fetch('/api/calendars', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    displayName: myName.slice(0, MAX_DISPLAY_NAME),
                    theme: theme,
                    timezone: cal.timezone || 'UTC'
                  })
                })
                  .then(function (r) { return r.json(); })
                  .then(function (created) {
                    if (created && created.shareId) {
                      try {
                        if (created.recoveryCode) {
                          sessionStorage.setItem('awf_new_recovery_' + created.shareId, created.recoveryCode);
                        }
                      } catch (_) {}
                      window.location.href = '/calendar?t=' + encodeURIComponent(created.shareId);
                    } else {
                      loadCalendar();
                    }
                  })
                  .catch(function () { loadCalendar(); });
                return;
              }

              loadCalendar();

              var successBody = el('div', { style: 'display:flex;flex-direction:column;gap:12px;' }, [
                el('p', {
                  style: 'margin:0;font-size:0.98rem;line-height:1.5;',
                  textContent: tRuntime(
                    'noteSuccessBody',
                    'Window #{day} is now glowing! Want friends to fill 24 windows for you too? Create your own free winter house in 30 seconds.',
                    { day: selectedDay }
                  )
                })
              ]);
              var backCalBtn = el('button', {
                type: 'button',
                className: 'awf-btn awf-btn-secondary',
                textContent: tRuntime('backToCalendarBtn', 'Back to calendar'),
                onClick: closeModal
              });
              var makeMineBtn = el('a', {
                className: 'awf-btn awf-btn-paper-primary',
                href: getLocaleHomeHref(),
                textContent: tRuntime('makeOwnBtn', 'Make my own calendar'),
                onClick: function () {
                  trackEvent('referred_create_click', { from_day: selectedDay });
                }
              });
              openModal(tRuntime('noteSuccessTitle', 'Your note is in!'), successBody, [backCalBtn, makeMineBtn]);
            })
            .catch(function (err) {
              alertBox.className = 'awf-alert awf-alert-error';
              alertBox.textContent = err.message || 'Could not send note. Please try again.';
              alertBox.hidden = false;
              submitDoorBtn.disabled = false;
              submitDoorBtn.textContent = 'Light Window #' + selectedDay;
            });
        }

        submitDoorBtn.addEventListener('click', submitDoorNote);
        formWrap.addEventListener('submit', function (e) {
          e.preventDefault();
          submitDoorNote();
        });
      }
    }

    loadCalendar();
  }

  function renderCalendarStateCard(root, cfg) {
    var card = el('div', { className: 'awf-center-card', style: 'text-align:center;' }, [
      el('h1', { textContent: cfg.title, style: 'font-size:1.65rem;margin-bottom:10px;' }),
      el('p', { textContent: cfg.message, style: 'color:var(--paper-ink-muted);margin:0 0 20px;' })
    ]);

    var btnRow = el('div', { style: 'display:flex;flex-wrap:wrap;justify-content:center;gap:10px;' });
    if (cfg.retry) {
      btnRow.appendChild(el('button', {
        type: 'button',
        className: 'awf-btn awf-btn-paper-primary',
        textContent: 'Try again',
        onClick: cfg.retry
      }));
    }
    if (cfg.actions) {
      cfg.actions.forEach(function (act) {
        btnRow.appendChild(el('a', {
          href: act.href,
          className: 'awf-btn ' + (act.primary ? 'awf-btn-paper-primary' : 'awf-btn-secondary'),
          textContent: act.label
        }));
      });
    }
    card.appendChild(btnRow);

    root.innerHTML = '';
    root.appendChild(el('div', { className: 'awf-container awf-paper-section' }, [card]));
  }

  /* ========================================================================
     MODE 3: CODE
     ======================================================================== */
  function renderCodeMode(root) {
    var card = el('div', { className: 'awf-center-card' });
    card.appendChild(el('h1', { textContent: 'Open a Winter House', style: 'font-size:1.75rem;margin-bottom:8px;text-align:center;' }));
    card.appendChild(el('p', {
      textContent: 'Enter the 10-character code shared with you to light a window or check your calendar.',
      style: 'text-align:center;color:var(--paper-ink-muted);margin:0 0 20px;'
    }));

    var input = el('input', {
      id: 'awf-code-field',
      type: 'text',
      className: 'awf-input awf-code-input',
      placeholder: 'ABCD 1234 XY',
      maxlength: 14,
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: 'false'
    });

    var errorBox = el('div', { className: 'awf-alert awf-alert-error', hidden: true });
    var submitBtn = el('button', {
      type: 'submit',
      className: 'awf-btn awf-btn-paper-primary',
      textContent: 'Open winter house'
    });

    var form = el('form', { className: 'awf-form-stack', novalidate: true }, [
      el('div', null, [
        el('label', { className: 'awf-label', for: 'awf-code-field', textContent: '10-character calendar code' }),
        input
      ]),
      errorBox,
      submitBtn
    ]);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorBox.hidden = true;
      var clean = normalizeShareCode(input.value);
      if (!isValidShareCode(clean)) {
        errorBox.textContent = 'Please enter a valid 10-character calendar code (for example, ABCD 1234 XY).';
        errorBox.hidden = false;
        input.focus();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Checking code…';

      fetch('/api/calendars/' + encodeURIComponent(clean))
        .then(function (res) {
          if (res.ok) {
            window.location.href = appendLangParam('/calendar?t=' + encodeURIComponent(clean));
            return;
          }
          if (res.status === 410) throw new Error('This calendar was deleted by its owner.');
          if (res.status === 429) throw new Error('Too many attempts — wait a moment and try again.');
          throw new Error('We could not find a winter house with that code. Check for typos and try again.');
        })
        .catch(function (err) {
          errorBox.textContent = err.message || 'Could not open that code.';
          errorBox.hidden = false;
          submitBtn.disabled = false;
          submitBtn.textContent = 'Open winter house';
        });
    });

    card.appendChild(form);
    card.appendChild(el('div', {
      style: 'display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:18px;font-size:0.88rem;'
    }, [
      el('a', { href: '/', textContent: 'Create a new winter house' }),
      el('a', { href: '/recover', textContent: 'Recover owner access' })
    ]));

    root.innerHTML = '';
    root.appendChild(el('div', { className: 'awf-container awf-paper-section' }, [card]));
  }

  /* ========================================================================
     MODE 4: RECOVER
     ======================================================================== */
  function renderRecoverMode(root) {
    var params = new URLSearchParams(window.location.search);
    var prefill = normalizeShareCode(params.get('t') || '');

    var card = el('div', { className: 'awf-center-card' });
    card.appendChild(el('h1', { textContent: 'Recover Owner Access', style: 'font-size:1.75rem;margin-bottom:8px;text-align:center;' }));
    card.appendChild(el('p', {
      textContent: 'Cleared your browser or switched devices? Enter your calendar code and private recovery phrase to restore owner access.',
      style: 'text-align:center;color:var(--paper-ink-muted);margin:0 0 20px;'
    }));

    var codeInput = el('input', {
      id: 'awf-recover-code',
      type: 'text',
      className: 'awf-input awf-code-input',
      value: prefill ? formatShareCode(prefill) : '',
      placeholder: 'ABCD 1234 XY',
      maxlength: 14,
      autocomplete: 'off',
      autocapitalize: 'characters'
    });

    var phraseInput = el('input', {
      id: 'awf-recover-phrase',
      type: 'text',
      className: 'awf-input awf-mono',
      placeholder: 'CEDAR-LAMP-4829',
      autocomplete: 'off',
      autocapitalize: 'characters'
    });

    var errorBox = el('div', { className: 'awf-alert awf-alert-error', hidden: true });
    var submitBtn = el('button', {
      type: 'submit',
      className: 'awf-btn awf-btn-paper-primary',
      textContent: 'Restore owner access'
    });

    var form = el('form', { className: 'awf-form-stack', novalidate: true }, [
      el('div', null, [
        el('label', { className: 'awf-label', for: 'awf-recover-code', textContent: 'Calendar code' }),
        codeInput
      ]),
      el('div', null, [
        el('label', { className: 'awf-label', for: 'awf-recover-phrase', textContent: 'Private recovery code' }),
        phraseInput
      ]),
      errorBox,
      submitBtn
    ]);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorBox.hidden = true;

      var cleanCode = normalizeShareCode(codeInput.value);
      var recoveryCode = phraseInput.value.trim().toUpperCase();

      if (!isValidShareCode(cleanCode)) {
        errorBox.textContent = 'Please enter a valid 10-character calendar code.';
        errorBox.hidden = false;
        codeInput.focus();
        return;
      }
      if (!recoveryCode) {
        errorBox.textContent = 'Please enter your private recovery phrase.';
        errorBox.hidden = false;
        phraseInput.focus();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying…';

      fetch('/api/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: cleanCode,
          recoveryCode: recoveryCode
        })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { status: res.status, ok: res.ok, data: data };
          });
        })
        .then(function (resp) {
          if (resp.status === 401) {
            throw new Error("Code or recovery phrase didn't match");
          }
          if (resp.status === 429) {
            throw new Error('Too many attempts — wait a bit');
          }
          if (resp.status === 410) {
            throw new Error('This calendar was deleted by its owner.');
          }
          if (!resp.ok) {
            throw new Error(resp.data.error || resp.data.message || 'Recovery failed. Please check your details.');
          }
          trackEvent('owner_recovered', {});
          window.location.href = appendLangParam('/calendar?t=' + encodeURIComponent(resp.data.shareId || cleanCode));
        })
        .catch(function (err) {
          errorBox.textContent = err.message || 'Recovery failed.';
          errorBox.hidden = false;
          submitBtn.disabled = false;
          submitBtn.textContent = 'Restore owner access';
        });
    });

    card.appendChild(form);
    card.appendChild(el('div', {
      style: 'display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:18px;font-size:0.88rem;'
    }, [
      el('a', { href: '/code', textContent: 'Back to Open with Code' }),
      el('a', { href: '/', textContent: 'Create a new winter house' })
    ]));

    root.innerHTML = '';
    root.appendChild(el('div', { className: 'awf-container awf-paper-section' }, [card]));
  }

  /* ========================================================================
     Public Entry Point
     ======================================================================== */
  globalThis.AdventRuntime = function (root, mode) {
    if (!root) return;
    if (root.dataset.awfMounted === '1') return;
    root.dataset.awfMounted = '1';

    var activeMode = mode || root.getAttribute('data-gf-mode') || 'home';
    if (activeMode === 'home') {
      renderHomeMode(root);
    } else if (activeMode === 'calendar') {
      renderCalendarMode(root);
    } else if (activeMode === 'code') {
      renderCodeMode(root);
    } else if (activeMode === 'recover') {
      renderRecoverMode(root);
    }
  };

  window.dispatchEvent(new Event('awf:runtime-ready'));
})();
