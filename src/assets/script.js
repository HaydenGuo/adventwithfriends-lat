(function () {
  'use strict';

  function copyText(text) {
    if (!text) return Promise.reject(new Error('Nothing to copy'));
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('Copy command failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function initMobileNav() {
    var headers = document.querySelectorAll('.site-header, .awf-header');
    headers.forEach(function (header) {
      var existingToggle = header.querySelector('[data-nav-toggle], .nav-toggle, .menu-toggle, .awf-nav-toggle');
      var nav = header.querySelector('.site-nav, .awf-nav, [data-nav-menu], nav');
      if (!existingToggle && nav && nav.parentNode) {
        if (!nav.id) nav.id = 'awf-site-nav';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nav-toggle';
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', nav.id);
        btn.setAttribute('aria-label', 'Toggle navigation menu');
        btn.textContent = 'Menu';
        nav.parentNode.insertBefore(btn, nav);
      }
    });

    var toggles = document.querySelectorAll('[data-nav-toggle], .nav-toggle, .menu-toggle, .awf-nav-toggle');
    toggles.forEach(function (btn) {
      if (btn.dataset.awfNavBound === '1') return;
      btn.dataset.awfNavBound = '1';

      var targetId = btn.getAttribute('aria-controls');
      var nav = targetId
        ? document.getElementById(targetId)
        : (btn.closest('header') || document).querySelector('.site-nav, .awf-nav, [data-nav-menu], nav');

      if (!nav) return;

      function setOpen(open) {
        nav.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      }

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var isOpen = nav.classList.contains('is-open');
        setOpen(!isOpen);
      });

      nav.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () {
          setOpen(false);
        });
      });

      document.addEventListener('click', function (e) {
        if (!nav.classList.contains('is-open')) return;
        if (nav.contains(e.target) || btn.contains(e.target)) return;
        setOpen(false);
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('is-open')) {
          setOpen(false);
          btn.focus();
        }
      });
    });
  }

  function initCopyButtons() {
    if (document.documentElement.dataset.awfCopyBound === '1') return;
    document.documentElement.dataset.awfCopyBound = '1';

    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-copy-text]') : null;
      if (!btn) return;
      var text = btn.getAttribute('data-copy-text');
      if (!text) return;

      if (!btn.dataset.awfOriginalLabel) {
        btn.dataset.awfOriginalLabel = btn.textContent;
      }

      copyText(text).then(function () {
        btn.textContent = btn.getAttribute('data-copied-label') || 'Copied!';
        btn.dataset.copied = '1';
        clearTimeout(Number(btn.dataset.awfCopyTimer || 0));
        var timer = setTimeout(function () {
          btn.textContent = btn.dataset.awfOriginalLabel || 'Copy';
          delete btn.dataset.copied;
        }, 1800);
        btn.dataset.awfCopyTimer = String(timer);
      }).catch(function () {});
    });
  }

  function initLanguageSwitcher() {
    var pickers = document.querySelectorAll('[data-awf-lang-picker]');
    pickers.forEach(function (picker) {
      if (picker.dataset.awfLangBound === '1') return;
      picker.dataset.awfLangBound = '1';
      var btn = picker.querySelector('.awf-lang-btn');
      var menu = picker.querySelector('.awf-lang-menu');
      if (!btn || !menu) return;

      function setOpen(open) {
        menu.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      }

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(menu.hidden);
      });

      document.addEventListener('click', function (e) {
        if (!menu.hidden && !picker.contains(e.target)) {
          setOpen(false);
        }
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !menu.hidden) {
          setOpen(false);
          btn.focus();
        }
      });
    });

    if (document.documentElement.dataset.awfLangLinksBound !== '1') {
      document.documentElement.dataset.awfLangLinksBound = '1';
      document.addEventListener('click', function (e) {
        var link = e.target && e.target.closest ? e.target.closest('[data-awf-set-lang]') : null;
        if (!link) return;
        var code = link.getAttribute('data-awf-set-lang');
        if (code) {
          try { localStorage.setItem('awf_lang', code); } catch (_) {}
        }
      });
    }
  }

  // Suggest the page in the browser's preferred language on all localized content pages.
  // Never redirects: crawlers and shared links keep their URL; user choice is stored in awf_lang.
  var LANG_SUGGEST = {
    en: { name: 'English', prefix: '', allPages: true, text: 'This page is also available in English.', go: 'Switch to English', stay: 'Stay here' },
    it: { name: 'Italiano', prefix: '/it', allPages: true, text: 'Questa pagina è disponibile anche in italiano.', go: 'Passa all’italiano', stay: 'Resta qui' },
    fr: { name: 'Français', prefix: '/fr', allPages: false, text: 'Cette page est aussi disponible en français.', go: 'Passer en français', stay: 'Rester ici' },
    de: { name: 'Deutsch', prefix: '/de', allPages: false, text: 'Diese Seite ist auch auf Deutsch verfügbar.', go: 'Auf Deutsch wechseln', stay: 'Hier bleiben' },
    es: { name: 'Español', prefix: '/es', allPages: false, text: 'Esta página también está disponible en español.', go: 'Cambiar a español', stay: 'Quedarme aquí' }
  };

  function initLanguageSuggestion() {
    var path = (window.location && window.location.pathname) || '/';
    var m = /^\/(it|fr|de|es)(\/.*)?$/.exec(path);
    var current = m ? m[1] : 'en';
    var rest = m ? (m[2] || '/') : path;
    if (!/^\/((advent-calendar-messages|blog(\/[a-z0-9-]+)?|privacy-policy|terms)\/?)?$/.test(rest)) return;
    if (document.querySelector('.awf-lang-suggest')) return;

    try {
      if (localStorage.getItem('awf_lang')) return;
      if (sessionStorage.getItem('awf_lang_suggest_dismissed') === '1') return;
    } catch (_) {}

    var prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    var target = '';
    for (var i = 0; i < prefs.length; i++) {
      var short = String(prefs[i] || '').toLowerCase().split('-')[0];
      if (LANG_SUGGEST[short]) { target = short; break; }
    }
    if (!target || target === current) return;

    var cfg = LANG_SUGGEST[target];
    var isHomeOrMsg = /^\/(advent-calendar-messages\/?)?$/.test(rest);
    if (!cfg.allPages && !isHomeOrMsg) return;
    var href = cfg.prefix + (rest === '/' ? (cfg.prefix ? '' : '/') : rest.replace(/\/$/, ''));
    href = href || '/';

    var banner = document.createElement('div');
    banner.className = 'awf-lang-suggest';
    banner.setAttribute('role', 'region');
    banner.setAttribute('lang', target);
    banner.setAttribute('aria-label', cfg.name);

    var text = document.createElement('span');
    text.textContent = cfg.text;

    var actions = document.createElement('span');
    actions.className = 'awf-lang-suggest-actions';

    var go = document.createElement('a');
    go.className = 'awf-btn awf-btn-paper-primary awf-btn-sm';
    go.href = href;
    go.setAttribute('hreflang', target);
    go.setAttribute('data-awf-set-lang', target);
    go.textContent = cfg.go;

    var stay = document.createElement('button');
    stay.type = 'button';
    stay.className = 'awf-btn awf-btn-sm';
    stay.textContent = cfg.stay;
    stay.addEventListener('click', function () {
      try { sessionStorage.setItem('awf_lang_suggest_dismissed', '1'); } catch (_) {}
      banner.remove();
    });

    actions.appendChild(go);
    actions.appendChild(stay);
    banner.appendChild(text);
    banner.appendChild(actions);

    var main = document.querySelector('main') || document.body;
    var container = main.querySelector('.container, .awf-container');
    if (container) container.insertBefore(banner, container.firstChild);
    else main.insertBefore(banner, main.firstChild);
  }

  function initMessagesReturnBanner() {
    var path = (window.location && window.location.pathname) || '';
    if (!/^(\/(it|fr|es|de|ja|sv|zh))?\/advent-calendar-messages(?:\/|$)/.test(path)) return;

    var raw = '';
    try {
      raw = sessionStorage.getItem('awf_return_calendar') || '';
    } catch (_) {
      return;
    }
    if (!raw) return;

    var shareId = raw;
    var doorNum = '';
    try {
      if (raw.charAt(0) === '{') {
        var parsed = JSON.parse(raw);
        shareId = parsed.shareId || '';
        if (parsed.day) doorNum = String(parsed.day);
      } else {
        doorNum = sessionStorage.getItem('awf_return_door') || '';
      }
    } catch (_) {}

    shareId = String(shareId || '').replace(/[\s-]+/g, '').toUpperCase();
    if (!shareId) return;
    if (document.querySelector('.awf-return-banner')) return;

    var main = document.querySelector('main') || document.body;
    var banner = document.createElement('div');
    banner.className = 'awf-return-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Return to your calendar window');

    var text = document.createElement('span');
    text.textContent = doorNum
      ? 'Ready to finish lighting Window #' + doorNum + '?'
      : 'Ready to return to your winter house?';

    var link = document.createElement('a');
    link.className = 'awf-btn awf-btn-paper-primary awf-btn-sm';
    link.href = '/calendar?t=' + encodeURIComponent(shareId);
    link.textContent = 'Back to your window';

    banner.appendChild(text);
    banner.appendChild(link);

    var container = main.querySelector('.container, .awf-container');
    if (container) {
      container.insertBefore(banner, container.firstChild);
    } else {
      main.insertBefore(banner, main.firstChild);
    }
  }

  function mountAppContainers() {
    if (typeof globalThis.AdventRuntime !== 'function') return;
    var containers = document.querySelectorAll('.app-container[data-gf-mode]');
    containers.forEach(function (el) {
      if (el.dataset.awfMounted === '1') return;
      var mode = el.getAttribute('data-gf-mode');
      if (!mode) return;
      globalThis.AdventRuntime(el, mode);
    });
  }

  function initBackgroundMusic() {
    if (document.documentElement.dataset.awfBgmBound === '1') return;
    document.documentElement.dataset.awfBgmBound = '1';

    var STORAGE_KEY = 'awf_bgm_muted';
    var TARGET_GAIN = 0.16;
    var BPM = 76;
    var BEAT_SEC = 60 / BPM;
    var STEP_SEC = BEAT_SEC / 2; // eighth-note grid

    // Original cozy F-major winter music-box loop (16 bars of 3/4 waltz, 96 eighth-note steps)
    // Frequencies in Hz; 0 = rest.
    var NOTE = {
      F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08, C4: 261.63, D4: 293.66, E4: 329.63,
      F4: 349.23, G4: 392.00, A4: 440.00, Bb4: 466.16, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46
    };

    // 16 bars x 6 eighth-notes = 96 steps
    var MELODY = [
      // Bar 1 (F)        Bar 2 (C/E)        Bar 3 (Dm)         Bar 4 (Bb)
      NOTE.A4, 0, NOTE.C5, 0, NOTE.F5, 0,
      NOTE.E5, 0, NOTE.C5, 0, NOTE.G4, 0,
      NOTE.A4, 0, NOTE.D5, 0, NOTE.C5, NOTE.A4,
      NOTE.Bb4, 0, NOTE.G4, 0, 0, 0,
      // Bar 5 (F)        Bar 6 (Bb)         Bar 7 (C7)         Bar 8 (F)
      NOTE.C5, 0, NOTE.A4, 0, NOTE.F4, 0,
      NOTE.D5, 0, NOTE.Bb4, 0, NOTE.G4, 0,
      NOTE.A4, NOTE.G4, NOTE.F4, 0, NOTE.E4, 0,
      NOTE.F4, 0, 0, 0, 0, 0,
      // Bar 9 (Dm)       Bar 10 (Am)        Bar 11 (Bb)        Bar 12 (F/C)
      NOTE.D5, 0, NOTE.A4, 0, NOTE.F4, 0,
      NOTE.C5, 0, NOTE.A4, 0, NOTE.E4, 0,
      NOTE.Bb4, 0, NOTE.D5, 0, NOTE.C5, NOTE.Bb4,
      NOTE.A4, 0, NOTE.C5, 0, 0, 0,
      // Bar 13 (Gm)      Bar 14 (C)         Bar 15 (Bb -> C)   Bar 16 (F)
      NOTE.G4, 0, NOTE.Bb4, 0, NOTE.D5, 0,
      NOTE.C5, 0, NOTE.G4, 0, NOTE.E4, 0,
      NOTE.F4, 0, NOTE.A4, 0, NOTE.G4, NOTE.E4,
      NOTE.F4, 0, 0, 0, 0, 0
    ];

    var BASS_BARS = [
      NOTE.F3, NOTE.E4, NOTE.D4, NOTE.Bb3,
      NOTE.A3, NOTE.Bb3, NOTE.C4, NOTE.F3,
      NOTE.D4, NOTE.C4, NOTE.Bb3, NOTE.F3,
      NOTE.G3, NOTE.C4, NOTE.Bb3, NOTE.F3
    ];

    var CHORD_TOP = [
      NOTE.C4, NOTE.G4, NOTE.A4, NOTE.F4,
      NOTE.C4, NOTE.D4, NOTE.G4, NOTE.C4,
      NOTE.A4, NOTE.E4, NOTE.F4, NOTE.A3,
      NOTE.D4, NOTE.G4, NOTE.E4, NOTE.C4
    ];

    function readMuted() {
      try {
        return localStorage.getItem(STORAGE_KEY) === '1';
      } catch (_) {
        return false;
      }
    }

    function writeMuted(muted) {
      try {
        localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
      } catch (_) {}
    }

    var ctx = null;
    var masterGain = null;
    var filterNode = null;
    var schedulerTimer = null;
    var nextNoteTime = 0;
    var stepIndex = 0;
    var isPlaying = false;
    var isWaitingGesture = false;
    var gestureBound = false;
    var btnEl = null;

    function getAudioCtor() {
      return window.AudioContext || window.webkitAudioContext || null;
    }

    function ensureAudioGraph() {
      if (ctx) return ctx;
      var AudioCtor = getAudioCtor();
      if (!AudioCtor) return null;
      ctx = new AudioCtor();
      filterNode = ctx.createBiquadFilter();
      filterNode.type = 'lowpass';
      filterNode.frequency.value = 2400;
      filterNode.Q.value = 0.7;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      filterNode.connect(masterGain);
      masterGain.connect(ctx.destination);
      return ctx;
    }

    function playBellNote(freq, startTime, durationSec, peakGain, harmonicGain) {
      if (!ctx || !filterNode || !freq) return;
      var osc = ctx.createOscillator();
      var overtone = ctx.createOscillator();
      var env = ctx.createGain();
      var overGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, startTime);
      overGain.gain.setValueAtTime(harmonicGain, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      env.connect(filterNode);

      osc.start(startTime);
      overtone.start(startTime);
      osc.stop(startTime + durationSec + 0.03);
      overtone.stop(startTime + durationSec + 0.03);
    }

    function playWarmPad(freq, startTime, durationSec, peakGain) {
      if (!ctx || !filterNode || !freq) return;
      var osc = ctx.createOscillator();
      var env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

      osc.connect(env);
      env.connect(filterNode);
      osc.start(startTime);
      osc.stop(startTime + durationSec + 0.04);
    }

    function scheduleStep(idx, when) {
      var melodyFreq = MELODY[idx];
      if (melodyFreq) {
        playBellNote(melodyFreq, when, STEP_SEC * 2.8, 0.24, 0.14);
      }
      var barStep = idx % 6;
      var barIdx = Math.floor(idx / 6);
      if (barStep === 0) {
        playWarmPad(BASS_BARS[barIdx], when, STEP_SEC * 5.2, 0.14);
      } else if (barStep === 2 || barStep === 4) {
        playWarmPad(CHORD_TOP[barIdx], when, STEP_SEC * 2.2, 0.075);
      }
    }

    function schedulerTick() {
      if (!ctx || !isPlaying || ctx.state !== 'running') return;
      var horizon = ctx.currentTime + 0.25;
      if (nextNoteTime < ctx.currentTime) {
        nextNoteTime = ctx.currentTime + 0.04;
      }
      while (nextNoteTime < horizon) {
        scheduleStep(stepIndex, nextNoteTime);
        nextNoteTime += STEP_SEC;
        stepIndex = (stepIndex + 1) % MELODY.length;
      }
    }

    function startScheduler() {
      if (!ctx || isPlaying) return;
      isPlaying = true;
      isWaitingGesture = false;
      nextNoteTime = ctx.currentTime + 0.05;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(TARGET_GAIN, ctx.currentTime + 0.5);
      schedulerTick();
      schedulerTimer = setInterval(schedulerTick, 100);
      updateButtonUI();
    }

    function stopScheduler() {
      isPlaying = false;
      if (schedulerTimer) {
        clearInterval(schedulerTimer);
        schedulerTimer = null;
      }
      if (ctx && masterGain) {
        var now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
      }
      updateButtonUI();
    }

    function removeGestureUnlock() {
      if (!gestureBound) return;
      gestureBound = false;
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('touchstart', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    }

    function onFirstGesture(e) {
      if (btnEl && e && e.target && btnEl.contains(e.target)) return;
      if (readMuted()) {
        removeGestureUnlock();
        return;
      }
      attemptStart(true);
    }

    function bindGestureUnlock() {
      if (gestureBound || readMuted()) return;
      gestureBound = true;
      window.addEventListener('pointerdown', onFirstGesture, true);
      window.addEventListener('touchstart', onFirstGesture, true);
      window.addEventListener('keydown', onFirstGesture, true);
    }

    function attemptStart(fromGesture) {
      if (readMuted()) {
        isWaitingGesture = false;
        stopScheduler();
        return Promise.resolve(false);
      }
      var audio = ensureAudioGraph();
      if (!audio) {
        updateButtonUI();
        return Promise.resolve(false);
      }
      if (audio.state === 'running') {
        removeGestureUnlock();
        startScheduler();
        return Promise.resolve(true);
      }
      return audio.resume().then(function () {
        if (readMuted()) {
          stopScheduler();
          return false;
        }
        if (audio.state === 'running') {
          removeGestureUnlock();
          startScheduler();
          return true;
        }
        isWaitingGesture = true;
        if (!fromGesture) bindGestureUnlock();
        updateButtonUI();
        return false;
      }).catch(function () {
        if (!readMuted()) {
          isWaitingGesture = true;
          bindGestureUnlock();
        }
        updateButtonUI();
        return false;
      });
    }

    function getState() {
      if (readMuted()) return 'muted';
      if (isPlaying) return 'playing';
      if (isWaitingGesture) return 'waiting';
      return 'playing';
    }

    function updateButtonUI() {
      if (!btnEl) return;
      var st = getState();
      btnEl.setAttribute('data-bgm-state', st);
      btnEl.setAttribute('aria-pressed', st === 'muted' ? 'false' : 'true');
      var labelEl = btnEl.querySelector('.awf-bgm-label');
      if (st === 'muted') {
        btnEl.setAttribute('aria-label', 'Turn on winter background music');
        btnEl.title = 'Background music is off — click to play';
        if (labelEl) labelEl.textContent = 'Off';
      } else if (st === 'waiting') {
        btnEl.setAttribute('aria-label', 'Play or mute winter background music');
        btnEl.title = 'Winter music ready — tap anywhere or click here to play';
        if (labelEl) labelEl.textContent = 'On';
      } else {
        btnEl.setAttribute('aria-label', 'Mute winter background music');
        btnEl.title = 'Winter music playing — click to mute';
        if (labelEl) labelEl.textContent = 'On';
      }
    }

    function createToggleButton() {
      var headerInner = document.querySelector('.site-header-inner, .awf-header-inner');
      if (!headerInner || headerInner.querySelector('.awf-bgm-toggle')) return;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'awf-bgm-toggle';

      var svgNS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 20 20');
      svg.setAttribute('width', '16');
      svg.setAttribute('height', '16');
      svg.setAttribute('aria-hidden', 'true');
      var path = document.createElementNS(svgNS, 'path');
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('d', 'M14 3.2v9.1a2.7 2.7 0 1 1-1.5-2.4V5.6l-5 1.3v6.4a2.7 2.7 0 1 1-1.5-2.4V5.4c0-.5.3-.9.8-1l6.2-1.7c.5-.1 1 .2 1 .5z');
      svg.appendChild(path);

      var label = document.createElement('span');
      label.className = 'awf-bgm-label';
      label.textContent = 'On';

      btn.appendChild(svg);
      btn.appendChild(label);

      btn.addEventListener('click', function () {
        if (readMuted()) {
          writeMuted(false);
          attemptStart(true);
        } else if (isWaitingGesture || !isPlaying) {
          writeMuted(false);
          attemptStart(true);
        } else {
          writeMuted(true);
          isWaitingGesture = false;
          removeGestureUnlock();
          stopScheduler();
        }
      });

      headerInner.appendChild(btn);

      btnEl = btn;
      updateButtonUI();
    }

    createToggleButton();

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (isPlaying) stopScheduler();
      } else if (!readMuted()) {
        attemptStart(false);
      }
    });

    if (!readMuted() && !document.hidden) {
      attemptStart(false);
    }

    globalThis.__awfBgm = {
      play: function () {
        writeMuted(false);
        return attemptStart(true);
      },
      pause: function () {
        writeMuted(true);
        isWaitingGesture = false;
        removeGestureUnlock();
        stopScheduler();
      },
      toggle: function () {
        if (btnEl) btnEl.click();
      },
      isMuted: readMuted,
      getState: getState
    };
  }

  function initGoogleLogin() {
    if (document.documentElement.dataset.awfLoginBound === '1') return;
    document.documentElement.dataset.awfLoginBound = '1';

    var activeBackdrop = null;
    var authSession = null;
    var THEME_SWATCH = {
      brick: '#6E352C',
      pine: '#2F4D3F',
      frost: '#4B5666'
    };

    function showToast(text) {
      if (!text || !document.body) return;
      var existing = document.querySelector('.awf-sync-toast');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      var toast = document.createElement('div');
      toast.className = 'awf-sync-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.textContent = text;
      document.body.appendChild(toast);
      setTimeout(function () {
        toast.classList.add('is-leaving');
        setTimeout(function () {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 280);
      }, 4200);
    }

    function syncAnonymousAssets(session) {
      if (!session || !session.logged_in) return Promise.resolve(null);
      var member = session.member || {};
      var syncKey = 'awf_synced_' + (member.id || member.email || 'member');
      try {
        if (sessionStorage.getItem(syncKey) === '1') {
          return Promise.resolve(null);
        }
      } catch (_) {}

      return fetch('/api/account/sync', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: '{}'
      })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (!data || !data.ok) return null;
          try { sessionStorage.setItem(syncKey, '1'); } catch (_) {}
          var c = Number(data.claimedCalendars || 0);
          var n = Number(data.claimedNotes || 0);
          if (c > 0 || n > 0) {
            var parts = [];
            if (c > 0) parts.push(c + (c === 1 ? ' winter house' : ' winter houses'));
            if (n > 0) parts.push(n + (n === 1 ? ' note' : ' notes'));
            showToast('Synced ' + parts.join(' and ') + ' from this browser to your Google account.');
            try {
              window.dispatchEvent(new CustomEvent('awf:auth-synced', { detail: { session: session, sync: data } }));
            } catch (_) {}
          }
          return data;
        })
        .catch(function () { return null; });
    }

    function prefillOwnerName(session) {
      if (!session || !session.logged_in || !session.member || !session.member.name) return;
      var input = document.querySelector('#awf-owner-name, input[name="displayName"]');
      if (input && !input.value) {
        input.value = String(session.member.name).slice(0, 60);
      }
    }

    function readAuthSession() {
      var auth = window.GF;
      if (!auth || typeof auth.me !== 'function') return Promise.resolve(null);
      return Promise.resolve().then(function () {
        return auth.me();
      }).then(function (session) {
        authSession = session;
        window.__awfAuthSession = session;
        var loggedIn = Boolean(session && session.logged_in);
        document.querySelectorAll('[data-awf-login]').forEach(function (trigger) {
          var labelNode = trigger.querySelector('[data-awf-login-label]');
          if (labelNode) {
            labelNode.textContent = loggedIn ? 'Account' : 'Log in';
          } else {
            trigger.textContent = loggedIn ? 'Account' : 'Log in';
          }
          if (loggedIn) trigger.setAttribute('data-awf-signed-in', '1');
          else trigger.removeAttribute('data-awf-signed-in');
        });
        if (loggedIn) {
          prefillOwnerName(session);
          syncAnonymousAssets(session);
        }
        try {
          window.dispatchEvent(new CustomEvent('awf:auth-ready', { detail: { session: session } }));
        } catch (_) {}
        return session;
      }).catch(function () {
        return null;
      });
    }

    readAuthSession();
    window.addEventListener('load', readAuthSession, { once: true });

    function closeLoginModal() {
      if (activeBackdrop && activeBackdrop.parentNode) {
        activeBackdrop.parentNode.removeChild(activeBackdrop);
      }
      activeBackdrop = null;
      document.removeEventListener('keydown', onEscClose);
    }

    function onEscClose(e) {
      if (e.key === 'Escape') closeLoginModal();
    }

    function performLogout(btn, noticeEl) {
      var auth = window.GF;
      if (!auth || typeof auth.logout !== 'function') {
        if (noticeEl) {
          noticeEl.textContent = 'Could not sign out right now. Please try again.';
          noticeEl.hidden = false;
        }
        return;
      }
      if (btn) btn.disabled = true;
      try {
        Object.keys(sessionStorage).forEach(function (k) {
          if (k.indexOf('awf_synced_') === 0) sessionStorage.removeItem(k);
        });
      } catch (_) {}

      fetch('/api/account/logout-cleanup', {
        method: 'POST',
        credentials: 'same-origin'
      })
        .catch(function () {})
        .then(function () {
          return auth.logout();
        })
        .catch(function () {
          if (btn) btn.disabled = false;
          if (noticeEl) {
            noticeEl.textContent = 'Could not sign out. Please try again.';
            noticeEl.hidden = false;
          }
        });
    }

    function renderAccountHub(body, titleEl, session) {
      var member = session.member || {};
      titleEl.textContent = 'Your Account';

      var profileBar = document.createElement('div');
      profileBar.className = 'awf-account-profile';

      var profileInfo = document.createElement('div');
      profileInfo.className = 'awf-account-profile-info';
      var nameEl = document.createElement('div');
      nameEl.className = 'awf-account-name';
      nameEl.textContent = member.name || 'Google Member';
      var emailEl = document.createElement('div');
      emailEl.className = 'awf-account-email';
      emailEl.textContent = member.email || 'Synced across devices';
      profileInfo.appendChild(nameEl);
      profileInfo.appendChild(emailEl);

      var logoutBtn = document.createElement('button');
      logoutBtn.type = 'button';
      logoutBtn.className = 'awf-btn awf-btn-paper-secondary awf-btn-sm';
      logoutBtn.textContent = 'Log out';

      profileBar.appendChild(profileInfo);
      profileBar.appendChild(logoutBtn);

      var notice = document.createElement('div');
      notice.className = 'awf-alert awf-alert-warn';
      notice.style.marginTop = '10px';
      notice.hidden = true;

      logoutBtn.addEventListener('click', function () {
        notice.hidden = true;
        performLogout(logoutBtn, notice);
      });

      var tabsBar = document.createElement('div');
      tabsBar.className = 'awf-account-tabs';
      tabsBar.setAttribute('role', 'tablist');

      var tabHouses = document.createElement('button');
      tabHouses.type = 'button';
      tabHouses.className = 'awf-account-tab is-active';
      tabHouses.setAttribute('role', 'tab');
      tabHouses.setAttribute('aria-selected', 'true');
      tabHouses.textContent = 'My Houses';

      var tabNotes = document.createElement('button');
      tabNotes.type = 'button';
      tabNotes.className = 'awf-account-tab';
      tabNotes.setAttribute('role', 'tab');
      tabNotes.setAttribute('aria-selected', 'false');
      tabNotes.textContent = 'My Notes';

      tabsBar.appendChild(tabHouses);
      tabsBar.appendChild(tabNotes);

      var panelHouses = document.createElement('div');
      panelHouses.className = 'awf-account-panel';
      var panelNotes = document.createElement('div');
      panelNotes.className = 'awf-account-panel';
      panelNotes.hidden = true;

      function switchTab(which) {
        var isHouses = which === 'houses';
        tabHouses.classList.toggle('is-active', isHouses);
        tabHouses.setAttribute('aria-selected', isHouses ? 'true' : 'false');
        tabNotes.classList.toggle('is-active', !isHouses);
        tabNotes.setAttribute('aria-selected', !isHouses ? 'true' : 'false');
        panelHouses.hidden = !isHouses;
        panelNotes.hidden = isHouses;
      }

      tabHouses.addEventListener('click', function () { switchTab('houses'); });
      tabNotes.addEventListener('click', function () { switchTab('notes'); });

      body.appendChild(profileBar);
      body.appendChild(notice);
      body.appendChild(tabsBar);
      body.appendChild(panelHouses);
      body.appendChild(panelNotes);

      function renderHousesPanel(calendars, reloadSummary) {
        panelHouses.innerHTML = '';
        if (!calendars.length) {
          var empty = document.createElement('div');
          empty.className = 'awf-account-empty';
          var p = document.createElement('p');
          p.textContent = 'No winter houses are linked to your Google account yet.';
          var createLink = document.createElement('a');
          createLink.href = '/';
          createLink.className = 'awf-btn awf-btn-paper-primary awf-btn-sm';
          createLink.textContent = 'Create a Winter House';
          empty.appendChild(p);
          empty.appendChild(createLink);
          panelHouses.appendChild(empty);
        } else {
          var list = document.createElement('div');
          list.className = 'awf-account-list';
          calendars.forEach(function (cal) {
            var item = document.createElement('div');
            item.className = 'awf-account-item';

            var left = document.createElement('div');
            left.className = 'awf-account-item-main';
            var swatch = document.createElement('span');
            swatch.className = 'awf-account-swatch';
            swatch.style.backgroundColor = THEME_SWATCH[cal.theme] || THEME_SWATCH.brick;
            var metaWrap = document.createElement('div');
            var heading = document.createElement('div');
            heading.className = 'awf-account-item-title';
            heading.textContent = (cal.displayName || 'Winter') + "'s Winter House";
            var sub = document.createElement('div');
            sub.className = 'awf-account-item-sub';
            sub.textContent = cal.litCount + ' / 24 lit · ' + cal.year + ' · ' + cal.formattedCode;
            metaWrap.appendChild(heading);
            metaWrap.appendChild(sub);
            left.appendChild(swatch);
            left.appendChild(metaWrap);

            var actions = document.createElement('div');
            actions.className = 'awf-account-item-actions';

            var copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'awf-btn awf-btn-paper-secondary awf-btn-sm';
            copyBtn.textContent = 'Copy link';
            copyBtn.setAttribute('data-copy-text', window.location.origin + cal.shareUrl);

            var openLink = document.createElement('a');
            openLink.href = cal.shareUrl;
            openLink.className = 'awf-btn awf-btn-paper-primary awf-btn-sm';
            openLink.textContent = 'Open';

            actions.appendChild(copyBtn);
            actions.appendChild(openLink);
            item.appendChild(left);
            item.appendChild(actions);
            list.appendChild(item);
          });
          panelHouses.appendChild(list);
        }

        // Inline "Link an existing house" form using share code + recovery code
        var linkBox = document.createElement('details');
        linkBox.className = 'awf-account-claim';
        var summaryEl = document.createElement('summary');
        summaryEl.textContent = 'Link an existing house from another browser';
        linkBox.appendChild(summaryEl);

        var claimForm = document.createElement('form');
        claimForm.className = 'awf-account-claim-form';

        var codeInput = document.createElement('input');
        codeInput.type = 'text';
        codeInput.className = 'awf-input';
        codeInput.placeholder = '10-character share code (e.g. L5D5 Y8YP 6R)';
        codeInput.required = true;

        var recInput = document.createElement('input');
        recInput.type = 'text';
        recInput.className = 'awf-input';
        recInput.placeholder = 'Private recovery code (e.g. IVORY-CREST-9636)';
        recInput.required = true;

        var claimMsg = document.createElement('div');
        claimMsg.className = 'awf-account-claim-msg';
        claimMsg.hidden = true;

        var claimBtn = document.createElement('button');
        claimBtn.type = 'submit';
        claimBtn.className = 'awf-btn awf-btn-paper-primary awf-btn-sm';
        claimBtn.textContent = 'Link house to account';

        claimForm.appendChild(codeInput);
        claimForm.appendChild(recInput);
        claimForm.appendChild(claimMsg);
        claimForm.appendChild(claimBtn);
        linkBox.appendChild(claimForm);
        panelHouses.appendChild(linkBox);

        claimForm.addEventListener('submit', function (e) {
          e.preventDefault();
          claimMsg.hidden = true;
          claimBtn.disabled = true;
          fetch('/api/recover', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              shareId: codeInput.value.trim(),
              recoveryCode: recInput.value.trim()
            })
          })
            .then(function (res) {
              return res.json().then(function (data) { return { ok: res.ok, data: data }; });
            })
            .then(function (result) {
              claimBtn.disabled = false;
              if (!result.ok) {
                claimMsg.textContent = 'Code or recovery phrase did not match. Double-check both and try again.';
                claimMsg.className = 'awf-account-claim-msg is-error';
                claimMsg.hidden = false;
                return;
              }
              codeInput.value = '';
              recInput.value = '';
              showToast('House linked to your Google account.');
              reloadSummary();
            })
            .catch(function () {
              claimBtn.disabled = false;
              claimMsg.textContent = 'Network error. Please try again.';
              claimMsg.className = 'awf-account-claim-msg is-error';
              claimMsg.hidden = false;
            });
        });
      }

      function renderNotesPanel(notes, reloadSummary) {
        panelNotes.innerHTML = '';
        if (!notes.length) {
          var empty = document.createElement('div');
          empty.className = 'awf-account-empty';
          var p = document.createElement('p');
          p.textContent = 'Notes you leave in friends’ winter houses while signed in will appear here.';
          var codeLink = document.createElement('a');
          codeLink.href = '/code';
          codeLink.className = 'awf-btn awf-btn-paper-secondary awf-btn-sm';
          codeLink.textContent = 'Enter a Friend’s Code';
          empty.appendChild(p);
          empty.appendChild(codeLink);
          panelNotes.appendChild(empty);
          return;
        }

        var list = document.createElement('div');
        list.className = 'awf-account-list';
        notes.forEach(function (note) {
          var item = document.createElement('div');
          item.className = 'awf-account-note-card';

          var top = document.createElement('div');
          top.className = 'awf-account-note-top';
          var where = document.createElement('div');
          where.className = 'awf-account-item-title';
          where.textContent = note.calendarName + "'s House · Dec " + note.day;

          var badge = document.createElement('span');
          badge.className = 'awf-account-pill ' + (note.unlocked ? 'is-unlocked' : 'is-sealed');
          badge.textContent = note.unlocked ? 'Unlocked' : 'Sealed until Dec ' + note.day;
          top.appendChild(where);
          top.appendChild(badge);

          var msgText = document.createElement('p');
          msgText.className = 'awf-account-note-body';
          msgText.textContent = '“' + note.message + '” — ' + note.senderName;

          var actions = document.createElement('div');
          actions.className = 'awf-account-item-actions';

          var openLink = document.createElement('a');
          openLink.href = note.shareUrl;
          openLink.className = 'awf-btn awf-btn-paper-secondary awf-btn-sm';
          openLink.textContent = 'Open house';
          actions.appendChild(openLink);

          item.appendChild(top);
          item.appendChild(msgText);
          item.appendChild(actions);

          if (note.canEdit) {
            var editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'awf-btn awf-btn-paper-primary awf-btn-sm';
            editBtn.textContent = 'Edit note';
            actions.appendChild(editBtn);

            var editForm = document.createElement('form');
            editForm.className = 'awf-account-edit-form';
            editForm.hidden = true;

            var senderInput = document.createElement('input');
            senderInput.type = 'text';
            senderInput.className = 'awf-input';
            senderInput.maxLength = 40;
            senderInput.value = note.senderName;
            senderInput.required = true;

            var msgArea = document.createElement('textarea');
            msgArea.className = 'awf-textarea';
            msgArea.rows = 3;
            msgArea.maxLength = 200;
            msgArea.value = note.message;
            msgArea.required = true;

            var errLine = document.createElement('div');
            errLine.className = 'awf-account-claim-msg is-error';
            errLine.hidden = true;

            var editActions = document.createElement('div');
            editActions.className = 'awf-account-item-actions';
            var saveBtn = document.createElement('button');
            saveBtn.type = 'submit';
            saveBtn.className = 'awf-btn awf-btn-paper-primary awf-btn-sm';
            saveBtn.textContent = 'Save changes';
            var cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'awf-btn awf-btn-paper-secondary awf-btn-sm';
            cancelBtn.textContent = 'Cancel';
            editActions.appendChild(cancelBtn);
            editActions.appendChild(saveBtn);

            editForm.appendChild(senderInput);
            editForm.appendChild(msgArea);
            editForm.appendChild(errLine);
            editForm.appendChild(editActions);
            item.appendChild(editForm);

            editBtn.addEventListener('click', function () {
              editForm.hidden = !editForm.hidden;
              if (!editForm.hidden) msgArea.focus();
            });
            cancelBtn.addEventListener('click', function () {
              editForm.hidden = true;
              errLine.hidden = true;
            });
            editForm.addEventListener('submit', function (e) {
              e.preventDefault();
              errLine.hidden = true;
              saveBtn.disabled = true;
              fetch('/api/calendars/' + encodeURIComponent(note.shareId) + '/doors/' + encodeURIComponent(note.day), {
                method: 'PATCH',
                credentials: 'same-origin',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                  senderName: senderInput.value.trim(),
                  message: msgArea.value.trim()
                })
              })
                .then(function (res) {
                  return res.json().then(function (data) { return { ok: res.ok, data: data }; });
                })
                .then(function (result) {
                  saveBtn.disabled = false;
                  if (!result.ok) {
                    errLine.textContent = result.data && result.data.error === 'DOOR_ALREADY_UNLOCKED'
                      ? 'This window has already unlocked and can no longer be edited.'
                      : 'Could not save changes. Please check your text and try again.';
                    errLine.hidden = false;
                    return;
                  }
                  showToast('Window #' + note.day + ' note updated.');
                  reloadSummary();
                })
                .catch(function () {
                  saveBtn.disabled = false;
                  errLine.textContent = 'Network error. Please try again.';
                  errLine.hidden = false;
                });
            });
          }

          list.appendChild(item);
        });
        panelNotes.appendChild(list);
      }

      function loadSummary() {
        panelHouses.innerHTML = '<p class="awf-account-loading">Loading your winter houses…</p>';
        panelNotes.innerHTML = '<p class="awf-account-loading">Loading your notes…</p>';
        fetch('/api/account/summary', { credentials: 'same-origin' })
          .then(function (res) { return res.ok ? res.json() : null; })
          .then(function (data) {
            if (!data) {
              panelHouses.innerHTML = '<p class="awf-account-loading">Could not load account data right now.</p>';
              panelNotes.innerHTML = '<p class="awf-account-loading">Could not load account data right now.</p>';
              return;
            }
            var cals = data.calendars || [];
            var notes = data.notes || [];
            tabHouses.textContent = 'My Houses (' + cals.length + ')';
            tabNotes.textContent = 'My Notes (' + notes.length + ')';
            renderHousesPanel(cals, loadSummary);
            renderNotesPanel(notes, loadSummary);
          })
          .catch(function () {
            panelHouses.innerHTML = '<p class="awf-account-loading">Could not load account data right now.</p>';
          });
      }

      loadSummary();
    }

    function openLoginModal() {
      closeLoginModal();

      var isSignedIn = Boolean(authSession && authSession.logged_in);

      var backdrop = document.createElement('div');
      backdrop.className = 'awf-modal-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-labelledby', 'awf-login-modal-title');

      var modal = document.createElement('div');
      modal.className = 'awf-modal ' + (isSignedIn ? 'awf-account-modal' : 'awf-login-modal');

      var header = document.createElement('div');
      header.className = 'awf-modal-header';
      var title = document.createElement('h3');
      title.id = 'awf-login-modal-title';
      title.textContent = isSignedIn ? 'Your Account' : 'Sign in to Advent With Friends';
      title.style.margin = '0';

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'awf-modal-close';
      closeBtn.setAttribute('aria-label', 'Close dialog');
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', closeLoginModal);

      header.appendChild(title);
      header.appendChild(closeBtn);

      var body = document.createElement('div');
      body.className = 'awf-modal-body';

      if (isSignedIn) {
        renderAccountHub(body, title, authSession);
      } else {
        var lead = document.createElement('p');
        lead.style.margin = '0 0 16px';
        lead.style.color = 'var(--paper-ink-muted)';
        lead.textContent = 'Optional — sign in with Google to sync your winter houses across devices and review notes you wrote for friends.';

        var googleBtn = document.createElement('button');
        googleBtn.type = 'button';
        googleBtn.className = 'awf-google-btn';

        var svgNS = 'http://www.w3.org/2000/svg';
        var gSvg = document.createElementNS(svgNS, 'svg');
        gSvg.setAttribute('viewBox', '0 0 24 24');
        gSvg.setAttribute('width', '18');
        gSvg.setAttribute('height', '18');
        gSvg.setAttribute('aria-hidden', 'true');
        var paths = [
          ['#4285F4', 'M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.88c2.27-2.09 3.54-5.17 3.54-8.82z'],
          ['#34A853', 'M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z'],
          ['#FBBC05', 'M5.28 14.28c-.24-.72-.38-1.49-.38-2.28s.14-1.56.38-2.28V6.63H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.37l3.99-3.09z'],
          ['#EA4335', 'M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.63l3.99 3.09c.95-2.85 3.6-4.97 6.72-4.97z']
        ];
        paths.forEach(function (item) {
          var p = document.createElementNS(svgNS, 'path');
          p.setAttribute('fill', item[0]);
          p.setAttribute('d', item[1]);
          gSvg.appendChild(p);
        });

        var gText = document.createElement('span');
        gText.textContent = 'Continue with Google';
        googleBtn.appendChild(gSvg);
        googleBtn.appendChild(gText);

        var notice = document.createElement('div');
        notice.className = 'awf-alert awf-alert-warn';
        notice.style.marginTop = '14px';
        notice.hidden = true;

        googleBtn.addEventListener('click', function () {
          notice.hidden = true;
          var auth = window.GF;
          var cfg = window.__awfAuthConfig;
          if (cfg && cfg.googleLoginUrl) {
            var nextUrl = window.location.pathname + window.location.search;
            var sep = cfg.googleLoginUrl.indexOf('?') === -1 ? '?' : '&';
            window.location.href = cfg.googleLoginUrl + sep + 'next=' + encodeURIComponent(nextUrl);
            return;
          }
          if (!auth || typeof auth.login !== 'function') {
            notice.textContent = 'Google sign-in is unavailable right now. You can continue without an account.';
            notice.hidden = false;
            return;
          }
          googleBtn.disabled = true;
          readAuthSession().then(function (session) {
            googleBtn.disabled = false;
            if (!session || session.off) {
              notice.textContent = 'Google sign-in is unavailable right now. You can continue without an account.';
              notice.hidden = false;
              return;
            }
            if (session.logged_in) {
              openLoginModal();
              return;
            }
            auth.login();
          }).catch(function () {
            googleBtn.disabled = false;
            notice.textContent = 'Could not start Google sign-in. Please try again.';
            notice.hidden = false;
          });
        });

        var divider = document.createElement('div');
        divider.className = 'awf-login-divider';
        divider.textContent = 'or';

        var recoverRow = document.createElement('p');
        recoverRow.style.margin = '0';
        recoverRow.style.textAlign = 'center';
        recoverRow.style.fontSize = '0.92rem';
        var recoverLink = document.createElement('a');
        recoverLink.href = '/recover';
        recoverLink.textContent = 'Have a calendar recovery code? Recover owner access →';
        recoverRow.appendChild(recoverLink);

        body.appendChild(lead);
        body.appendChild(googleBtn);
        body.appendChild(notice);
        body.appendChild(divider);
        body.appendChild(recoverRow);
      }

      modal.appendChild(header);
      modal.appendChild(body);
      backdrop.appendChild(modal);

      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeLoginModal();
      });

      document.addEventListener('keydown', onEscClose);
      document.body.appendChild(backdrop);
      activeBackdrop = backdrop;
      var firstFocusable = modal.querySelector('button, a, input');
      if (firstFocusable) firstFocusable.focus();
    }

    window.__awfOpenAccountModal = openLoginModal;

    // Populate /account page credit history & order history via GF API
    function hydrateAccountPageLists() {
      var creditsBox = document.getElementById('awf-account-credits-list');
      var ordersBox = document.getElementById('awf-account-orders-list');
      if (!creditsBox && !ordersBox) return;
      if (!window.GF) return;
      if (creditsBox && typeof window.GF.credits === 'function') {
        window.GF.credits().then(function (rows) {
          if (!Array.isArray(rows) || rows.length === 0) {
            creditsBox.textContent = 'No credit transactions yet.';
            return;
          }
          creditsBox.innerHTML = rows.slice(0, 30).map(function (r) {
            var sign = Number(r.delta) > 0 ? '+' : '';
            var when = r.at ? new Date(r.at).toLocaleString() : '';
            return '<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--paper-border);"><span>' +
              String(r.label || 'Credits').replace(/</g, '&lt;') + '</span><span><strong>' + sign + r.delta + ' &#10052;</strong> <small style="color:var(--paper-ink-muted);margin-left:6px;">' + when + '</small></span></div>';
          }).join('');
        }).catch(function () {
          creditsBox.textContent = 'Sign in to view your credit history.';
        });
      }
      if (ordersBox && typeof window.GF.orders === 'function') {
        window.GF.orders().then(function (rows) {
          if (!Array.isArray(rows) || rows.length === 0) {
            ordersBox.textContent = 'No orders yet.';
            return;
          }
          ordersBox.innerHTML = rows.slice(0, 30).map(function (o) {
            var when = o.created_at ? new Date(o.created_at).toLocaleString() : '';
            return '<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--paper-border);"><span><strong>' +
              String(o.name || o.product || 'Order').replace(/</g, '&lt;') + '</strong> (' + String(o.id || '') + ')</span><span>' +
              String(o.amount_text || '') + ' &middot; ' + String(o.status || '') + ' <small style="color:var(--paper-ink-muted);margin-left:6px;">' + when + '</small></span></div>';
          }).join('');
        }).catch(function () {
          ordersBox.textContent = 'Sign in to view your orders.';
        });
      }
    }
    document.addEventListener('gf:me', hydrateAccountPageLists);
    setTimeout(hydrateAccountPageLists, 600);

    document.addEventListener('click', function (e) {
      var trigger = e.target && e.target.closest ? e.target.closest('[data-awf-login]') : null;
      if (!trigger) return;
      e.preventDefault();
      openLoginModal();
    });
  }

  function initSnowfall() {
    if (typeof window === 'undefined' || !document.body) return;
    if (document.querySelector('.awf-snow-canvas')) return;

    var canvas = document.createElement('canvas');
    canvas.className = 'awf-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var width = 0;
    var height = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var flakes = [];
    var count = 68;

    function resize() {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 720;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createFlake(randomY) {
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12 - Math.random() * 48,
        r: 2.4 + Math.random() * 3.4,
        vy: 0.65 + Math.random() * 1.15,
        vx: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        sway: 0.35 + Math.random() * 0.7,
        alpha: 0.68 + Math.random() * 0.3,
        star: Math.random() > 0.65
      };
    }

    resize();
    for (var i = 0; i < count; i++) {
      flakes.push(createFlake(true));
    }

    var rafId = 0;
    function tick() {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          f.phase += 0.018;
          f.y += f.vy;
          f.x += f.vx + Math.sin(f.phase) * f.sway;
          if (f.y > height + 14) {
            flakes[i] = createFlake(false);
            continue;
          }
          if (f.x < -14) f.x = width + 12;
          if (f.x > width + 14) f.x = -12;

          ctx.save();
          ctx.globalAlpha = f.alpha;
          ctx.shadowColor = 'rgba(92, 108, 132, 0.55)';
          ctx.shadowBlur = 5;
          if (f.star && f.r >= 3.4) {
            ctx.translate(f.x, f.y);
            ctx.rotate(f.phase * 0.4);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4;
            ctx.lineCap = 'round';
            for (var arm = 0; arm < 3; arm++) {
              ctx.beginPath();
              ctx.moveTo(-f.r, 0);
              ctx.lineTo(f.r, 0);
              ctx.stroke();
              ctx.rotate(Math.PI / 3);
            }
          } else {
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.lineWidth = 0.8;
            ctx.strokeStyle = 'rgba(130, 146, 168, 0.38)';
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      rafId = window.requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);
    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('beforeunload', function () {
      if (rafId) window.cancelAnimationFrame(rafId);
    });
  }

  function bootstrap() {
    initMobileNav();
    initLanguageSwitcher();
    initCopyButtons();
    initMessagesReturnBanner();
    initLanguageSuggestion();
    initGoogleLogin();
    initBackgroundMusic();
    initSnowfall();
    mountAppContainers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }

  window.addEventListener('awf:runtime-ready', mountAppContainers);
  globalThis.__awfCopyText = copyText;
})();
