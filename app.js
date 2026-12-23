(function () {
  'use strict';
  var D = window.FERA.D, EMAIL = window.FERA.email;
  var root = document.documentElement;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var smooth = function (x) { return x * x * (3 - 2 * x); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var lang = 'pt';

  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- language ---------- */
  function get(L, p) { return p.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, L); }
  function mailto(L) { return 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(L.contact.subject) + '&body=' + encodeURIComponent(L.contact.body); }
  function setLang(code, save) {
    if (!D[code]) code = 'pt';
    lang = code;
    var L = D[code];
    root.lang = L.htmlLang;
    document.title = L.meta.title;
    var md = $('meta[name="description"]'); if (md) md.content = L.meta.description;
    $$('[data-k]').forEach(function (el) {
      var v = get(L, el.dataset.k);
      if (v == null) return;
      var n = +el.dataset.split || 0;
      if (el.dataset.k === 'a11y.newTab') v = ' (' + v + ')';
      if (n) {
        var w = String(v).split(' ');
        el.innerHTML = w.length > n ? esc(w.slice(0, -n).join(' ')) + ' <em>' + esc(w.slice(-n).join(' ')) + '</em>' : esc(v);
      } else el.textContent = v;
    });
    $$('[data-ka]').forEach(function (el) {
      el.dataset.ka.split(';').forEach(function (pair) {
        var i = pair.indexOf(':'); var v = get(L, pair.slice(i + 1));
        if (v != null) el.setAttribute(pair.slice(0, i), v);
      });
    });
    $$('[data-list]').forEach(function (ul) {
      var v = get(L, ul.dataset.list) || [];
      ul.innerHTML = v.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    });
    $$('[data-mail]').forEach(function (a) { a.href = mailto(L); });
    $$('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === code)); });
    syncMenuLabel();
    if (save) try { localStorage.setItem('fera-lang', code); } catch (e) {}
    root.classList.remove('lang-pending');
  }
  $$('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { setLang(b.dataset.lang, true); }); });

  /* ---------- header + menu ---------- */
  var hd = $('.hd'), menuBtn = $('.hd-menu'), mnav = $('#mnav'), main = $('#main'), ft = $('.ft');
  function onScrollHeader() { hd.classList.toggle('solid', scrollY > 24 || mnav.classList.contains('open')); }
  addEventListener('scroll', onScrollHeader, { passive: true });
  function syncMenuLabel() {
    var open = mnav.classList.contains('open');
    menuBtn.setAttribute('aria-label', D[lang].a11y[open ? 'closeMenu' : 'openMenu']);
  }
  function setMenu(open, returnFocus) {
    mnav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    if (open) { mnav.removeAttribute('inert'); main.setAttribute('inert', ''); ft.setAttribute('inert', ''); }
    else { mnav.setAttribute('inert', ''); main.removeAttribute('inert'); ft.removeAttribute('inert'); }
    document.body.style.overflow = open ? 'hidden' : '';
    syncMenuLabel(); onScrollHeader();
    if (open) $('a', mnav).focus();
    else if (returnFocus) menuBtn.focus();
  }
  menuBtn.addEventListener('click', function () { setMenu(!mnav.classList.contains('open'), true); });
  $$('a', mnav).forEach(function (a) { a.addEventListener('click', function () { setMenu(false, false); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && mnav.classList.contains('open')) setMenu(false, true); });
  matchMedia('(min-width: 1024px)').addEventListener('change', function (m) { if (m.matches && mnav.classList.contains('open')) setMenu(false, false); });

  // Current section in the nav.
  var navMap = {};
  $$('.hd-nav a').forEach(function (a) { navMap[a.getAttribute('href').slice(1)] = a; });
  var secIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { var a = navMap[e.target.id]; if (a) { if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } });
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(navMap).forEach(function (id) { var s = document.getElementById(id); if (s) secIO.observe(s); });

  /* ---------- reveal ---------- */
  var rvIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rvIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' });
  $$('.exp-head, .note, .sec-head, .svc-list, .svc-cta, .about .h1x, .about-cols, .ai, .contact-in, .work-more').forEach(function (el) { el.classList.add('rv'); rvIO.observe(el); });
  $$('.figures').forEach(function (el) { rvIO.observe(el); });

  /* figures count up from zero the first time they come into view ("7+", "30+"; words stay as they are) */
  var figIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      figIO.unobserve(e.target);
      if (reduced.matches) return;
      $$('.fig-v', e.target).forEach(function (v) {
        var m = /^(\d+)(.*)$/.exec(v.textContent.trim());
        if (!m) return;
        var to = +m[1], rest = m[2], t0 = performance.now();
        v.textContent = '0' + rest;
        (function step(now) {
          if (v.textContent.replace(/^\d+/, '') !== rest) return; // language changed meanwhile: stop
          var p = Math.min(1, (now - t0) / 1400);
          v.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + rest;
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      });
    });
  }, { threshold: 0.4 });
  $$('.figures').forEach(function (el) { figIO.observe(el); });

  /* ---------- services: accordion ---------- */
  $$('.svc-item').forEach(function (li) {
    var b = $('button', li);
    b.addEventListener('click', function () {
      var open = !li.classList.contains('open');
      li.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---------- process: one bar per step ---------- */
  var steps = $$('.step'), procBars = $$('.proc-sym path');
  function setStep(i) {
    steps.forEach(function (s, j) { s.classList.toggle('on', j === i); });
    procBars.forEach(function (p, j) { p.classList.toggle('on', j === i); });
  }
  setStep(0);
  var stepIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) setStep(+e.target.dataset.step); });
  }, { rootMargin: '-42% 0px -42% 0px' });
  steps.forEach(function (s) { stepIO.observe(s); });

  /* ---------- copy e-mail ---------- */
  var copyBtn = $('[data-copy]'), copyStatus = $('[data-copy-status]'), copyTimer;
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var L = D[lang].contact, label = $('.copy-l', copyBtn);
    function done(ok) {
      copyStatus.textContent = ok ? L.copied : L.copyError;
      label.textContent = ok ? L.copiedBtn : L.copy;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { label.textContent = D[lang].contact.copy; copyStatus.textContent = ''; }, 2400);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(EMAIL).then(function () { done(true); }, function () { done(false); });
    else done(false);
  });

  /* ---------- motion loops (run only while their section is on screen) ---------- */
  function loop(el, fn) {
    var on = false, running = false, last = 0;
    function frame(now) {
      if (!on) { running = false; return; }
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      fn(dt);
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (es) {
      on = es[0].isIntersecting;
      if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    }).observe(el);
  }
  var pointer = { x: 0, y: 0 };
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });

  // Hero: the bars drift with the pointer and part as you scroll away.
  var hero = $('.hero'), heroBars = $$('.hero-sym path');
  var hx = 0;
  if (hero && !reduced.matches) loop(hero, function (dt) {
    hx += (pointer.x - hx) * (1 - Math.exp(-4 * dt));
    var s = clamp(scrollY / Math.max(1, hero.offsetHeight), 0, 1);
    heroBars.forEach(function (b, i) {
      var d = i - 1;
      b.style.translate = (hx * (i + 1) * -14 + d * s * innerWidth * 0.22).toFixed(1) + 'px ' + (s * d * 40).toFixed(1) + 'px';
    });
  });

  // Contact: the outline drifts with the pointer.
  var contact = $('.contact'), cBars = $$('.contact-sym path'), cx = 0;
  if (contact && !reduced.matches && matchMedia('(hover: hover)').matches) loop(contact, function (dt) {
    cx += (pointer.x - cx) * (1 - Math.exp(-3 * dt));
    cBars.forEach(function (b, i) { b.style.translate = (cx * (i - 1) * 36).toFixed(1) + 'px 0'; });
  });

  // Work: each bar of the symbol opens onto one project as you scroll.
  var scroller = $('.work-scroll'), lensBox = $('.lenses'), lenses = $$('.lens'), items = $$('.work-item'), now = $('.work-now');
  var n = lenses.length, f = 0, fresh = true, active = -1;
  function workTarget() {
    var r = scroller.getBoundingClientRect();
    var p = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
    var seg = p * (n - 1), i = Math.min(n - 2, Math.floor(seg)), u = seg - i;
    if (p >= 1) return n - 1;
    var t = i + smooth(clamp((u - 0.2) / 0.6, 0, 1));
    return reduced.matches ? Math.round(t) : t;
  }
  function drawWork() {
    var wide = innerWidth >= 900;
    var H = wide ? lensBox.clientHeight : Math.min(innerHeight * 0.42, lensBox.clientWidth * 0.78);
    if (!wide) lensBox.style.height = H + 'px'; else lensBox.style.height = '';
    var thin = H * 0.06, gap = H * 0.05, big = H - 2 * thin - 2 * gap;
    lenses.forEach(function (l, i) {
      var o = smooth(clamp(1 - Math.abs(f - i), 0, 1));
      l.style.setProperty('--h', (thin + (big - thin) * o).toFixed(1) + 'px');
      l.style.setProperty('--g', gap.toFixed(1) + 'px');
      l.style.setProperty('--veil', (0.92 * (1 - o)).toFixed(3));
    });
    var a = clamp(Math.round(f), 0, n - 1);
    if (a !== active) {
      active = a;
      items.forEach(function (it, i) { it.classList.toggle('on', i === a); });
      if (now) now.textContent = String(a + 1).padStart(2, '0');
    }
  }
  if (scroller) {
    drawWork();
    loop(scroller, function (dt) {
      var t = workTarget();
      if (fresh || reduced.matches) f = t; else f += (t - f) * (1 - Math.exp(-7 * dt));
      fresh = false;
      drawWork();
    });
    addEventListener('resize', drawWork);
    // Keyboard: focusing a project's link brings its window open.
    items.forEach(function (it, i) {
      it.addEventListener('focusin', function () {
        if (it.classList.contains('on')) return;
        var r = scroller.getBoundingClientRect();
        var span = r.height - innerHeight;
        var p = (i / (n - 1)) * 0.999;
        scrollTo({ top: scrollY + r.top + p * span, behavior: 'auto' });
        f = i; drawWork();
      });
    });
  }

  /* ---------- start ---------- */
  var saved = 'pt';
  try { saved = localStorage.getItem('fera-lang') || 'pt'; } catch (e) {}
  setLang(saved, false);
  onScrollHeader();
})();
