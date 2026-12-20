/* Animated invitation, guest greetings, music and RSVP. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const html = document.documentElement;
  const body = document.body;
  const T = window.INVITATION;
  const config = window.WEDDING;
  const WEDDING_AT = Date.parse(config.weddingAt);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const theme = body.dataset.theme || 'mahal';
  // No music on local test pages or with ?quiet — only a guest's tap on the live site starts it.
  const QUIET = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || new URLSearchParams(location.search).has('quiet');

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  /* ---------- Guest + language ---------- */

  const params = new URLSearchParams(location.search);
  const guest = (params.get('to') || '').replace(/[<>{}"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  let lang = params.get('lang') === 'hi' || params.get('lang') === 'en' ? params.get('lang') : (store.get('invite-lang') || 'en');
  if (!T[lang]) lang = 'en';

  const t = (key) => (T[lang] && T[lang][key] != null ? T[lang][key] : T.en[key] || '');

  function applyLang() {
    html.lang = lang;
    $$('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    $$('[data-guest-line]').forEach((el) => {
      el.hidden = !guest;
      if (guest) el.textContent = t(el.dataset.guestLine).replace('{name}', () => guest);
    });
    document.title = guest ? t('guestTitle').replace('{name}', () => guest) : t('docTitle');
    const toggle = $('#langBtn');
    if (toggle) {
      toggle.innerHTML = `<span class="${lang === 'en' ? 'hi' : ''}">${t('langToggle')}</span>`;
      toggle.setAttribute('aria-label', t('langToggleAria'));
    }
    Music.render();
    if (thanksShown) showThanks(thanksShown);
    syncSide();
    requestAnimationFrame(() => { layoutIntro(); fitLines(); });
  }

  function setLang(next) {
    lang = next;
    store.set('invite-lang', lang);
    const u = new URL(location.href);
    if (lang === 'hi') u.searchParams.set('lang', 'hi'); else u.searchParams.delete('lang');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    applyLang();
  }

  /* ---------- Music ---------- */

  const Music = (() => {
    const bgm = $('#bgm');
    const btn = $('#musicBtn');
    let wanted = false;
    function render() {
      if (!btn || !bgm) return;
      const on = !bgm.paused;
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? t('musicPause') : t('musicPlay'));
    }
    function play() {
      if (!bgm) return;
      try { bgm.volume = 0.7; } catch (e) { /* iOS */ }
      Promise.resolve(bgm.play()).then(() => { wanted = true; render(); }).catch(() => { wanted = false; render(); });
    }
    function pause() { if (!bgm) return; wanted = false; bgm.pause(); render(); }
    if (bgm) { bgm.addEventListener('play', render); bgm.addEventListener('pause', render); }
    if (btn) btn.addEventListener('click', () => { if (bgm.paused) play(); else pause(); });
    document.addEventListener('visibilitychange', () => {
      if (!bgm) return;
      if (document.hidden) { if (!bgm.paused) bgm.pause(); } else if (wanted) play();
    });
    return { play, render };
  })();

  /* ---------- Particles: glowing motes + petals over the stage ---------- */

  const FX = (() => {
    const canvas = $('#fx');
    const noop = { burst() {}, setMode() {}, setMotes() {}, setAmbient() {}, pause() {}, resume() {} };
    if (!canvas || !canvas.getContext || reduceMotion) return noop;
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0, running = true;
    let mode = 'motes';
    const motes = [];
    const petals = [];
    const MOTE = { mahal: [255, 226, 160], utsav: [255, 190, 90], bagh: [255, 236, 214] }[theme] || [255, 226, 160];

    const lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
    let lastW = 0;
    function resize() {
      if (window.innerWidth === lastW) return;   // ignore mobile URL-bar height changes
      lastW = window.innerWidth;
      dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2);
      W = window.innerWidth;
      H = Math.max(window.innerHeight, (window.screen && window.screen.height) || 0);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }
    resize();
    window.addEventListener('resize', resize);
    // Petals live "in the page": scrolling nudges them, so they feel like they fall across the whole scroll.
    let lastScroll = window.scrollY;
    let scrollShift = 0;
    window.addEventListener('scroll', () => { scrollShift += window.scrollY - lastScroll; lastScroll = window.scrollY; }, { passive: true });
    let motesOn = true;
    let ambient = 0;

    function sprite(draw, size) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const x = c.getContext('2d');
      x.translate(size / 2, size / 2);
      draw(x, size / 2 - 2);
      return c;
    }
    const petal = (c1, c2) => (x, r) => {
      const g = x.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, r * 0.88);
      x.bezierCurveTo(r * 0.95, r * 0.35, r * 0.8, -r * 0.8, 0, -r * 0.55);
      x.bezierCurveTo(-r * 0.8, -r * 0.8, -r * 0.95, r * 0.35, 0, r * 0.88);
      x.fill();
      x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 1.1;
      x.beginPath(); x.moveTo(0, r * 0.7); x.quadraticCurveTo(r * 0.05, 0, 0, -r * 0.4); x.stroke();
    };
    const PALETTES = {
      mahal: [['#ffd23f', '#f08a0c'], ['#ffb52e', '#e2620a'], ['#ef5470', '#9e1230'], ['#fff6e6', '#f1dcc0']],
      utsav: [['#ffcf3a', '#e8740c'], ['#ff9f2e', '#d24f0a'], ['#e23a55', '#7d0a1f'], ['#ffd766', '#c9892a']],
      bagh: [['#ffd1dc', '#e88aa3'], ['#ffe9ef', '#f3b3c3'], ['#fff8f2', '#ecdccf'], ['#ffc9a8', '#ef9d6e']],
      chaadar: [['#ffd23f', '#f08a0c'], ['#ffd1dc', '#e88aa3'], ['#ef5470', '#9e1230'], ['#fff6e6', '#f1dcc0'], ['#ffb52e', '#e2620a']],
    };
    const mix = theme === 'mahal' && body.classList.contains('skin-floral') ? 'chaadar' : theme;   // 1A: marigold + rose
    const SPR = (PALETTES[mix] || PALETTES.mahal).map((p) => sprite(petal(p[0], p[1]), 64));
    const GLOW = sprite((x, r) => {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(${MOTE[0]},${MOTE[1]},${MOTE[2]},1)`);
      g.addColorStop(0.35, `rgba(${MOTE[0]},${MOTE[1]},${MOTE[2]},.45)`);
      g.addColorStop(1, `rgba(${MOTE[0]},${MOTE[1]},${MOTE[2]},0)`);
      x.fillStyle = g;
      x.fillRect(-r, -r, r * 2, r * 2);
    }, 48);

    function mote() {
      return { x: Math.random() * W, y: H * (0.2 + Math.random() * 0.9), r: 0.6 + Math.random() * 1.9, vx: (Math.random() - 0.5) * 0.12, vy: -(0.08 + Math.random() * 0.28), a: 0, max: 0.35 + Math.random() * 0.55, life: 0, span: 260 + Math.random() * 420 };
    }
    for (let i = 0; i < 46; i++) { const m = mote(); m.life = Math.random() * m.span; motes.push(m); }

    function makePetal(x, y, vx, vy) {
      return { x, y, vx, vy, img: SPR[(Math.random() * SPR.length) | 0], s: 12 + Math.random() * 12, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.08, flip: Math.random() * 6.28, vf: 0.03 + Math.random() * 0.05, sway: 0.3 + Math.random() * 0.8, ph: Math.random() * 6.28, term: 0.8 + Math.random() * 1.1 };
    }

    function frame(time) {
      raf = 0;
      if (!running) return;
      const dt = last ? Math.min(3, (time - last) / 16.67) : 1;
      last = time;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (motesOn) for (const m of motes) {
        m.life += dt;
        if (m.life > m.span || m.y < -10) Object.assign(m, mote(), { y: H + 10 });
        const p = m.life / m.span;
        m.a = m.max * Math.sin(Math.PI * Math.min(1, p));
        m.x += m.vx * dt + Math.sin((m.life + m.r * 50) / 60) * 0.12;
        m.y += m.vy * dt * (mode === 'embers' ? 1.8 : 1);
        const r = m.r * 3.2;
        ctx.globalAlpha = m.a;
        ctx.drawImage(GLOW, m.x - r, m.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      if (ambient && petals.length < ambient && Math.random() < 0.035 * dt) petals.push(makePetal(Math.random() * W, -24, (Math.random() - 0.5) * 0.3, 0.4));
      const shift = Math.max(-40, Math.min(40, scrollShift)) * 0.35;
      scrollShift = 0;
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.vx *= Math.pow(0.978, dt);
        p.vy = Math.min(p.vy + 0.12 * dt, p.term * 1.6);
        p.ph += 0.03 * dt;
        p.x += (p.vx + Math.sin(p.ph) * p.sway) * dt;
        p.y += p.vy * dt - shift;
        p.rot += p.vr * dt; p.flip += p.vf * dt;
        if (p.y < -60 && shift > 0) { p.y = H + 20; continue; }
        if (p.y > H + 30 || p.x < -40 || p.x > W + 40) { petals.splice(i, 1); continue; }
        const c = Math.cos(p.rot) * dpr, s = Math.sin(p.rot) * dpr, fx = Math.cos(p.flip);
        ctx.setTransform(c * fx, s * fx, -s, c, p.x * dpr, p.y * dpr);
        ctx.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s);
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return {
      burst(n, x, y) {
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6;
          const sp = 3 + Math.random() * 9;
          petals.push(makePetal(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 60, Math.cos(a) * sp, Math.sin(a) * sp));
        }
      },
      setMode(m) { mode = m; },
      setMotes(on) { motesOn = on; },
      setAmbient(n) { ambient = lowEnd ? Math.round(n * 0.6) : n; },
      pause() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
      resume() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); } },
    };
  })();

  /* ---------- Door geometry helpers ---------- */

  const art = $('#art');
  const geo = () => {
    const cs = getComputedStyle(body);
    const n = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
    return { L: n('--L'), R: n('--R'), T: n('--T'), B: n('--B'), S: n('--S'), KY: n('--ky'), KD: n('--kd') };
  };

  // Keep the words on the doors, whatever the screen shape: with brass knockers, the invocation sits
  // above them and the names below; otherwise both stack on the upper doors. The hint goes last.
  function layoutIntro() {
    if (!art || !art.isConnected) return;
    fitNames();
    const g = geo();
    const stage = $('#viewport').getBoundingClientRect();
    const a = art.getBoundingClientRect();
    const doorTop = a.top + a.height * g.T / 100 - stage.top;
    const doorH = a.height * (g.B - g.T) / 100;
    const top = $('#introTop');
    const main = $('#introMain');
    const tap = $('#tap');
    if (!top || !main) return;
    if (g.KY) {
      const kTop = doorTop + doorH * (g.KY - g.KD / 2) / 100;
      const kBottom = doorTop + doorH * (g.KY + g.KD / 2) / 100;
      top.style.top = `${Math.max(56, kTop - top.offsetHeight - 6)}px`;
      main.style.top = `${kBottom + 8}px`;
    } else {
      top.style.top = `${Math.max(56, doorTop + doorH * 0.12)}px`;
      main.style.top = `${top.offsetTop + top.offsetHeight + 4}px`;
    }
    if (tap) tap.style.top = `${Math.min(stage.height - tap.offsetHeight - 8, Math.max(main.offsetTop + main.offsetHeight + 10, doorTop + doorH * 0.84))}px`;
  }
  window.addEventListener('resize', () => { layoutIntro(); fitLines(); });

  // Event dates stay on one line: shrink the type a little on narrow phones instead of wrapping.
  function fitNames() {
    $$('.intro__names,.rise__names,.intro__dear,.person__name').forEach((el) => {
      if (!el.clientWidth) return;
      el.style.fontSize = '';
      el.style.whiteSpace = 'nowrap';
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 1 && size > 20) el.style.fontSize = (--size) + 'px';
      if (el.scrollWidth > el.clientWidth + 1) el.style.whiteSpace = 'normal';
    });
  }

  function fitLines() {
    $$('.event__day').forEach((el) => {
      el.style.fontSize = '';
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 1 && size > 15) { size -= 1; el.style.fontSize = `${size}px`; }
    });
  }

  /* ---------- Loader ---------- */

  const loader = $('#loader');
  const imgReady = (src) => new Promise((res) => { const i = new Image(); i.onload = i.onerror = res; i.src = src; });
  const cssUrl = (v) => (getComputedStyle(body).getPropertyValue(v).match(/url\(["']?([^"')]+)/) || [])[1];
  Promise.race([
    Promise.all([
      document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => {}) : null,
      imgReady(cssUrl('--doors') || ''),
      new Promise((r) => setTimeout(r, 700)),
    ]),
    new Promise((r) => setTimeout(r, 5000)),
  ]).then(() => {
    layoutIntro();
    fitLines();
    if (loader) { loader.classList.add('is-done'); setTimeout(() => loader.remove(), 1000); }
    setTimeout(() => Live.warm(), 400);
  });

  /* ---------- Opening ---------- */

  const stage = $('#stage');
  const paper = $('#paper');
  let opened = false;

  // The scene behind the doors is a looping video (muted, inline). It starts on the guest's tap,
  // pauses whenever it is off screen, and quietly stays a still on Save-Data / 2G / reduced motion.
  // The paper panorama drifts slower than the cards (layered depth); --sp runs 0 → 1 through the paper.
  (() => {
    const sc = $('.scenery');
    if (!sc || !paper || reduceMotion) return;
    let queued = false;
    const update = () => {
      queued = false;
      const r = paper.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      sc.style.setProperty('--sp', p.toFixed(4));
    };
    window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  })();

  const Live = (() => {
    const v = $('#sceneVideo');
    if (!v) return { warm() {}, start() {} };
    const wide = v.dataset.srcWide && v.dataset.wideMq ? window.matchMedia(v.dataset.wideMq) : null;
    const pick = () => (wide && wide.matches ? { src: v.dataset.srcWide, poster: v.dataset.posterWide } : { src: v.dataset.src, poster: v.dataset.poster });
    v.poster = pick().poster;
    const conn = navigator.connection || {};
    const still = reduceMotion || conn.saveData || /2g/.test(conn.effectiveType || '');
    if (wide) wide.addEventListener('change', () => { v.poster = pick().poster; if (!still && v.getAttribute('src')) { v.src = pick().src; play(); } });
    if (still) return { warm() {}, start() {} };
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    let wanted = false;
    let onScreen = true;
    function play() {
      if (!wanted || !onScreen || document.hidden) return;
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    }
    const warm = () => { if (!v.getAttribute('src')) { v.preload = 'auto'; v.src = pick().src; } };
    if (stage && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) play(); else v.pause(); }).observe(stage);
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? v.pause() : play()));
    return { warm, start() { wanted = true; warm(); play(); } };
  })();
  const sceneMedia = $('#scene .scene__media');
  const ZOOM = sceneMedia && sceneMedia.tagName === 'VIDEO' ? [1.04, 1.1] : [1.08, 1.18];

  // Smooth scroll to a position; the guest can take over at any moment.
  function glideTo(y) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    y = Math.max(0, Math.min(y, max));
    if (reduceMotion || !window.gsap) { window.scrollTo(0, y); return; }
    let stop = false;
    const quit = () => { stop = true; };
    ['wheel', 'touchstart', 'keydown'].forEach((type) => window.addEventListener(type, quit, { passive: true, once: true }));
    const pos = { y: window.scrollY };
    window.gsap.to(pos, {
      y,
      duration: Math.min(1.6, 0.55 + Math.abs(y - pos.y) / 2600),
      ease: 'power2.inOut',
      onUpdate() { if (stop) this.kill(); else window.scrollTo(0, pos.y); },
    });
  }

  // Section pill (idea from Rare UI's scroll progress): once the cards are on screen, a small pill at the top
  // shows where you are with a ring that fills as you read; tap it for the sections and glide to one.
  const Waypoint = (() => {
    const nav = $('#waypoint');
    if (!nav || !paper) return { enable() {} };
    nav.inert = true;
    const btn = $('#waypointBtn');
    const label = $('#waypointLabel');
    const fill = $('.waypoint__fill', nav);
    const links = $$('.waypoint__menu a', nav);
    const spots = links.map((a) => ({ a, el: document.querySelector(a.getAttribute('href')), key: a.dataset.nav })).filter((x) => x.el);
    let enabled = false;
    let current = '';
    let ticking = false;
    const setOpen = (on) => { nav.classList.toggle('is-open', on); btn.setAttribute('aria-expanded', String(on)); };
    function swap(key) {
      label.dataset.i18n = key;   // keeps the label right when the language changes
      if (reduceMotion) { label.textContent = t(key); return; }
      label.classList.add('is-swapping');
      setTimeout(() => { label.textContent = t(label.dataset.i18n); label.classList.remove('is-swapping'); }, 180);
    }
    function update() {
      ticking = false;
      if (!enabled) return;
      const vh = window.innerHeight;
      const top = paper.getBoundingClientRect().top;
      const show = top < vh * 0.35;
      nav.inert = !show;
      nav.classList.toggle('is-on', show);
      if (!show) setOpen(false);
      const p = Math.min(1, Math.max(0, -top / Math.max(1, paper.offsetHeight - vh)));
      fill.style.strokeDashoffset = String(100 - p * 100);
      let here = spots[0];
      spots.forEach((x) => { if (x.el.getBoundingClientRect().top < vh * 0.42) here = x; });
      if (here && here.key !== current) {
        current = here.key;
        links.forEach((a) => a.setAttribute('aria-current', String(a === here.a)));
        swap(current);
      }
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    btn.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    links.forEach((a) => a.addEventListener('click', (e) => {
      const target = document.querySelector(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      setOpen(false);
      glideTo(target.getBoundingClientRect().top + window.scrollY - 64);
    }));
    document.addEventListener('click', (e) => { if (!nav.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    return { enable() { enabled = true; update(); } };
  })();

  if (paper) { paper.inert = true; paper.setAttribute('aria-hidden', 'true'); }
  if (window.gsap) window.gsap.set('#rise > *', { y: 26, autoAlpha: 0 });

  function showRise() {
    const rise = $('#rise');
    rise.style.transform = 'none';
    rise.style.visibility = 'visible';
    $('.stage__shade').style.opacity = '1';
    stage.classList.add('is-open');
  }

  function finish() {
    html.classList.remove('is-locked');
    stage.classList.add('is-open');
    for (const el of [$('#intro'), $('#tap')]) if(el) el.hidden = true;
    if (paper) { paper.inert = false; paper.removeAttribute('aria-hidden'); }
    FX.setMode('embers');
    FX.setAmbient(window.innerWidth < 640 ? 16 : 26);
    if (sceneMedia && !reduceMotion) sceneMedia.animate([{ transform: `scale(${ZOOM[0]})` }, { transform: `scale(${ZOOM[1]}) translateY(-1.5%)` }], { duration: 26000, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
    setTimeout(loadWishes, 0);   // after the whole script has run (?peek calls finish() early)
    Waypoint.enable();
  }

  // A little after the doors open, glide the page down a touch so guests see there is more below.
  // Runs once; skipped if they already scrolled, or touch / click / press a key first.
  function nudgeScroll() {
    let stop = false;
    const quit = () => { stop = true; };
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, quit, { passive: true, once: true }));
    setTimeout(() => {
      if (stop || window.scrollY > 8 || document.hidden || !window.gsap) return;
      const pos = { y: window.scrollY };
      window.gsap.to(pos, {
        y: Math.round(Math.min(200, Math.max(110, window.innerHeight * 0.18))),
        duration: 2,
        ease: 'sine.inOut',
        onUpdate() { if (stop) this.kill(); else window.scrollTo(0, pos.y); },
      });
    }, 2600);
  }

  function open() {
    if (opened) return;
    opened = true;
    Live.start();
    if (!QUIET) Music.play();
    const gsap = window.gsap;
    if (!gsap || reduceMotion) {
      $('#art').style.opacity = '0';
      $('#intro').style.opacity = '0';
      $('#tap').style.display = 'none';
      if (gsap) gsap.set('#rise > *', { clearProps: 'all' });
      showRise();
      finish();
      return;
    }
    const g = geo();
    const v = $('#viewport').getBoundingClientRect();
    const a = art.getBoundingClientRect();
    const cx = a.left - v.left + a.width * g.S / 100;
    const cy = a.top - v.top + a.height * (g.T + g.B) / 200;
    // Fly far enough through the doorway to fill the screen (a narrow door on a wide screen needs more).
    const doorW = a.width * (g.R - g.L) / 100;
    const doorH = a.height * (g.B - g.T) / 100;
    const zoom = Math.min(9, Math.max(2.8, 1.2 * Math.max(v.width / doorW, v.height / doorH)));
    gsap.timeline({ onComplete: () => { finish(); nudgeScroll(); } })
      .to('#intro, #tap', { autoAlpha: 0, y: -16, duration: 0.6, ease: 'power2.in' }, 0)
      .to('.art__glow', { opacity: 0.95, duration: 0.9, ease: 'power2.out' }, 0.3)
      .to('.art__leaf--l', { rotateY: 104, duration: 2.5, ease: 'power3.inOut' }, 0.45)
      .to('.art__leaf--r', { rotateY: -104, duration: 2.5, ease: 'power3.inOut' }, 0.45)
      .to('.art__shade', { opacity: 1, duration: 2.1, ease: 'power2.in' }, 0.6)
      .to('.art__glow', { opacity: 0, duration: 1.3, ease: 'power1.out' }, 1.4)
      .add(() => FX.burst(window.innerWidth < 640 ? 70 : 100, cx, cy), 1.15)
      .fromTo('#scene .scene__media', { scale: 1 }, { scale: ZOOM[0], duration: 3.6, ease: 'power1.inOut' }, 0.8)
      .to('#art', { scale: zoom, transformOrigin: `${g.S}% ${(g.T + g.B) / 2}%`, duration: 2.2, ease: 'power2.in' }, 1.55)
      .to('#art', { autoAlpha: 0, duration: 0.7, ease: 'power1.in' }, 3.05)
      .set('#rise', { visibility: 'visible' }, 3.1)
      .to('.stage__shade', { opacity: 1, duration: 1.6, ease: 'power1.out' }, 3.0)
      .to('#rise > *', { y: 0, autoAlpha: 1, duration: 1.1, stagger: 0.16, ease: 'power3.out' }, 3.25);
  }

  const tapBtn = $('#tap');
  if (tapBtn) tapBtn.addEventListener('click', open);
  if (art) art.addEventListener('click', open);

  // ?peek — skip the doors and jump to the card (for comparing designs; never starts music).
  if (params.has('peek')) {
    opened = true;
    $('#art').style.opacity = '0';
    $('#intro').style.opacity = '0';
    $('#tap').style.display = 'none';
    if (window.gsap) window.gsap.set('#rise > *', { clearProps: 'all' });
    showRise();
    finish();
    Live.start();
    const jump = () => {
      const c = $('.card--inv') || $('#invitation');
      if (c) window.scrollTo({ top: c.getBoundingClientRect().top + window.scrollY - 110, behavior: 'instant' });
      requestAnimationFrame(() => window.scrollBy(0, 1));   // make sure a fresh frame is painted
    };
    if (params.get('peek') === 'card') {          // thumbnails: show the card without scrolling
      $('#stage').style.display = 'none';
      const bar = $('.topbar');
      if (bar) bar.style.display = 'none';
      const g = $('#invocation');
      if (g) g.style.display = 'none';
      $$('.reveal').forEach((el) => { el.style.transition = 'none'; el.classList.add('is-in'); });
    } else {
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(jump, 150));
    }
  }

  // Glowing motes belong to the door scene; petals keep falling over the whole page.
  if (stage && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => { es.forEach((e) => FX.setMotes(e.isIntersecting)); }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? FX.pause() : FX.resume()));

  // Decorative animations run only while their element is on screen (keeps scrolling smooth).
  if ('IntersectionObserver' in window) {
    const live = new IntersectionObserver((es) => { es.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting)); }, { rootMargin: '80px 0px' });
    $$('[data-anim]').forEach((el) => live.observe(el));
  } else {
    $$('[data-anim]').forEach((el) => el.classList.add('in-view'));
  }

  // Scroll reveals for the paper sections.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach((el) => io.observe(el));
    // Safety net for fast flicks and jumps: anything already above the bottom of the screen is shown.
    let queued = false;
    window.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        $$('.reveal:not(.is-in)').forEach((el) => { if (el.getBoundingClientRect().top < window.innerHeight) { el.classList.add('is-in'); io.unobserve(el); } });
      });
    }, { passive: true });
  } else {
    $$('.reveal').forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Jaimala scene near the end ---------- */

  // Loads as the guest scrolls close, plays only while on screen, and stays a still on Save-Data / 2G / reduced motion.
  (() => {
    const v = $('#finaleVideo');
    if (!v) return;
    const conn = navigator.connection || {};
    const still = reduceMotion || conn.saveData || /2g/.test(conn.effectiveType || '');
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    const near = () => {
      if (!v.getAttribute('poster')) v.poster = v.dataset.poster;
      if (!still && !v.getAttribute('src')) { v.preload = 'auto'; v.src = v.dataset.src; }
    };
    if (!('IntersectionObserver' in window)) { near(); return; }
    new IntersectionObserver(([e]) => { if (e.isIntersecting) near(); }, { rootMargin: '900px 0px' }).observe(v);
    if (still) return;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !document.hidden) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
    }, { threshold: 0.2 }).observe(v);
    document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); });
  })();

  // A soft shower of petals the first time the invitation card and the closing card come into view.
  if ('IntersectionObserver' in window && !reduceMotion) {
    const shower = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const r = e.target.getBoundingClientRect();
      FX.burst(window.innerWidth < 640 ? 34 : 52, r.left + r.width / 2, Math.max(40, r.top + 40));
      shower.unobserve(e.target);
    }), { threshold: 0.35 });
    $$('.compact .card--inv, .compact .card--closing').forEach((el) => shower.observe(el));
  }

  /* ---------- Countdown ---------- */

  const cd = { d: $('[data-cd="d"]'), h: $('[data-cd="h"]'), m: $('[data-cd="m"]'), s: $('[data-cd="s"]') };
  const pad = (n) => String(n).padStart(2, '0');

  // Each digit sits on a little wheel of 0–9 that rolls to its next face, fading at the edges of its window
  // (an odometer; the idea comes from Rare UI's animated counter). Wheels take the shorter way round.
  function wheels(el) {
    const cols = [];
    const sr = document.createElement('span');
    sr.className = 'odo-sr';
    const put = (col, pos, roll) => {
      col.strip.style.transition = roll ? '' : 'none';
      col.strip.style.transform = `translateY(${-1.4 * pos}em)`;
      col.pos = pos;
      if (!roll) void col.strip.offsetHeight;   // apply a jump before any next roll
    };
    const face = (pos) => ((pos % 10) + 10) % 10;
    const build = () => {
      const wrap = document.createElement('span');
      wrap.className = 'odo';
      wrap.setAttribute('aria-hidden', 'true');
      const strip = document.createElement('span');
      strip.className = 'odo__strip';
      for (let i = 0; i < 30; i += 1) { const c = document.createElement('span'); c.textContent = String(i % 10); strip.append(c); }
      wrap.append(strip);
      el.append(wrap);
      const col = { strip, pos: -1 };
      strip.addEventListener('transitionend', () => { if (col.pos < 10 || col.pos > 19) put(col, 10 + face(col.pos), false); });
      return col;
    };
    return (text) => {
      if (el.dataset.v === text) return;
      el.dataset.v = text;
      while (cols.length > text.length) cols.pop().strip.parentNode.remove();
      if (!cols.length) { el.textContent = ''; el.append(sr); }
      sr.textContent = text;
      while (cols.length < text.length) cols.push(build());
      [...text].forEach((ch, i) => {
        const col = cols[i];
        const d = Number(ch);
        if (col.pos < 0) { put(col, 10 + d, false); return; }
        if (col.pos < 5 || col.pos > 24) put(col, 10 + face(col.pos), false);
        let step = (((d - col.pos) % 10) + 10) % 10;
        if (step > 5) step -= 10;
        if (step) put(col, col.pos + step, !reduceMotion);
      });
    };
  }
  const roll = {};
  Object.keys(cd).forEach((k) => { if (cd[k]) roll[k] = wheels(cd[k]); });
  let cdTimer = 0;
  function tick() {
    let diff = WEDDING_AT - Date.now();
    if (diff <= 0) {
      Object.values(roll).forEach((r) => r('00'));
      const note = $('#countNote');
      if (note) { note.dataset.i18n = 'countDone'; note.innerHTML = t('countDone'); note.hidden = false; }
      clearInterval(cdTimer);
      return;
    }
    const d = Math.floor(diff / 864e5); diff -= d * 864e5;
    const h = Math.floor(diff / 36e5); diff -= h * 36e5;
    const m = Math.floor(diff / 6e4); diff -= m * 6e4;
    const s = Math.floor(diff / 1e3);
    [['d', pad(d)], ['h', pad(h)], ['m', pad(m)], ['s', pad(s)]].forEach(([k, v]) => { if (roll[k]) roll[k](v); });
  }
  if (cd.d) { cdTimer = setInterval(tick, 1000); tick(); }

  /* ---------- Calendar ---------- */

  document.addEventListener('click', (ev) => { $$('details.cal[open]').forEach((d) => { if (!d.contains(ev.target)) d.open = false; }); });

  /* ---------- RSVP ---------- */

  const form = $('#rsvpForm');
  const statusEl = $('#rsvpStatus');
  const thanks = $('#rsvpThanks');
  let thanksShown = null;
  const hosts = $('#hosts');
  function syncSide() {
    if (!hosts || !form) return;
    const side = form.elements.side.value;
    const i = side === 'a' ? 0 : 1;
    hosts.dataset.side = side && (config.contacts[i] || (lang === 'hi' && config.contactsHi[i])) ? side : '';
  }

  function showThanks(data) {
    thanksShown = data;
    const nm = data.name ? ', ' + data.name : '';
    $('#thanksText').textContent = t(data.attending === 'yes' ? 'thanksYes' : 'thanksNo').replace('{name}', () => nm);
    form.hidden = true;
    thanks.hidden = false;
  }

  if (form) {
    const syncAttending = () => { const yes = form.elements.attending.value === 'yes'; $$('[data-when-attending]', form).forEach((el) => { el.hidden = !yes; }); };
    // Choosing a family shows whom to reply to (#hosts; the names cross-fade in CSS).
    form.addEventListener('change', (e) => { if (e.target.name === 'attending') syncAttending(); if (e.target.name === 'side') syncSide(); });
    syncAttending();
    syncSide();
    if (guest && !form.elements.name.value) form.elements.name.value = guest;
    const guestsInput = form.elements.guests;
    $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => {
      guestsInput.value = String(Math.min(30, Math.max(1, (parseInt(guestsInput.value, 10) || 1) + Number(b.dataset.step))));
    }));
    $('#rsvpAgain').addEventListener('click', () => { thanks.hidden = true; form.hidden = false; thanksShown = null; form.reset(); syncSide(); syncAttending(); form.elements.name.focus(); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      statusEl.classList.remove('is-error');
      const f = form.elements;
      const payload = {
        name: f.name.value.trim(), attending: f.attending.value, events: f.attending.value === 'yes' ? new FormData(form).getAll('events') : [],
        guests: Number(f.guests.value), phone: f.phone.value.trim(), message: f.message.value.trim(),
        public: f.public.checked, website: f.website.value, invitedAs: guest, side: (f.side && f.side.value) || '',
      };
      if (!payload.name) { statusEl.textContent = t('errName'); statusEl.classList.add('is-error'); f.name.focus(); return; }
      if (payload.attending === 'yes' && (!Number.isInteger(payload.guests) || payload.guests<1 || payload.guests>30)) { statusEl.textContent=t('errGuests'); statusEl.classList.add('is-error'); f.guests.focus(); return; }
      if (!payload.side) { statusEl.textContent = t('errSide'); statusEl.classList.add('is-error'); $('#fSide').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (payload.attending === 'yes' && !payload.events.length) { statusEl.textContent = t('errEvent'); statusEl.classList.add('is-error'); return; }
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      statusEl.textContent = t('sending');
      try {
        const res = await fetch('/api/rsvp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || t('errGeneric'));
        statusEl.textContent = '';
        showThanks(payload);
        thanks.focus({ preventScroll: true });
        thanks.scrollIntoView({ behavior: 'instant', block: 'center' });
        if (payload.attending === 'yes') {
          const r = thanks.getBoundingClientRect();
          FX.burst(window.innerWidth < 640 ? 60 : 90, r.left + r.width / 2, r.top + Math.min(r.height / 2, 120));
        }
        loadWishes();
      } catch (err) {
        statusEl.textContent = err.message || t('errGeneric');
        statusEl.classList.add('is-error');
      } finally {
        submit.disabled = false;
      }
    });
  }

  /* ---------- Blessings ---------- */

  const track = $('#wishes');
  async function loadWishes() {
    if (!track) return;
    try {
      const data = await (await fetch('/api/wishes')).json();
      const wishes = (data && data.wishes) || [];
      if (!wishes.length) return;
      track.textContent = '';
      wishes.forEach((w) => {
        const fig = document.createElement('figure');
        fig.className = 'wish';
        const q = document.createElement('blockquote');
        q.textContent = w.message;
        const cap = document.createElement('figcaption');
        cap.textContent = '— ' + w.name;
        fig.append(q, cap);
        track.append(fig);
      });
    } catch (e) { /* keep the placeholder */ }
  }

  /* ---------- Language ---------- */

  const langBtn = $('#langBtn');
  if (langBtn) langBtn.addEventListener('click', () => setLang(lang === 'en' ? 'hi' : 'en'));

  applyLang();
})();
