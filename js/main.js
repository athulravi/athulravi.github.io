// Shared script. The site must work fully without this file.

// Work panels: every panel is position: sticky and slides over the one before it, with the
// earlier tabs peeking out (css/motion.css). This script:
//   1. measures the floating header and sets --stack-top just below its chips, so every
//      panel sticks at the same height and nothing hides behind the logo chip or nav pill;
//   2. picks the lightest size tier (.fit-1 to .fit-3 on .panel-stack, css/work.css) in
//      which the tallest panel fits between that line and the bottom of the window;
//   3. only if even the smallest tier does not fit (a very short window) leaves the panels
//      as a normal scrolling list, so content is never cut off.
// Off on phones (under 761px wide) and under reduced motion.
(function () {
  var stack = document.querySelector('.panel-stack');
  if (!stack || !stack.querySelector('.panel')) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var wide = window.matchMedia('(min-width: 47.5625rem)');
  var GAP = 12;    // space between the header chips and the stuck panel
  var BOTTOM = 16; // space kept below the stuck panel
  var TIERS = ['', 'fit-1', 'fit-2', 'fit-3'];

  function headerBottom() {
    var low = 0;
    document.querySelectorAll('.top .chip-card').forEach(function (c) {
      if (c.offsetParent === null && getComputedStyle(c).position !== 'fixed') return;
      var r = c.getBoundingClientRect();
      if (r.height) low = Math.max(low, r.bottom);
    });
    return low || 84;
  }

  function tallest() {
    var t = 0;
    stack.querySelectorAll('.panel:not([hidden])').forEach(function (p) { t = Math.max(t, p.offsetHeight); });
    return t;
  }

  function setTier(n) {
    TIERS.forEach(function (c, i) { if (c) stack.classList.toggle(c, i === n); });
  }

  function layout() {
    var allowed = wide.matches && !reduce.matches;
    setTier(0);
    root.classList.remove('stack-on');
    if (!allowed) return;

    var top = Math.ceil(headerBottom()) + GAP;
    var avail = window.innerHeight - top - BOTTOM;
    root.style.setProperty('--stack-top', top + 'px');

    for (var n = 0; n < TIERS.length; n++) {
      setTier(n);
      var t = tallest();
      if (t <= avail) {
        root.style.setProperty('--panel-h', t + 'px'); // equal heights: earlier panels never peek out below the top one
        root.classList.add('stack-on');
        return;
      }
    }
    setTier(TIERS.length - 1); // does not fit: normal flow, smallest size
  }

  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  document.addEventListener('projects:rendered', layout);
  document.addEventListener('projects:filtered', layout);
  if (reduce.addEventListener) reduce.addEventListener('change', layout);
  if (wide.addEventListener) wide.addEventListener('change', layout);
  layout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
})();

// Reveal on scroll. Elements with [data-reveal] are hidden only after
// the html element gets .reveal-ready (below), and only when the visitor
// allows motion (see css/motion.css). Each element reveals once.
(function () {
  if (!('IntersectionObserver' in window)) return;

  var targets = document.querySelectorAll('[data-reveal]');
  if (!targets.length) return;

  var STEP_MS = 80;   // stagger between siblings entering together
  var MAX_STEPS = 6;  // cap so long groups never feel slow

  var observer = new IntersectionObserver(function (entries) {
    var entering = entries
      .filter(function (e) { return e.isIntersecting; })
      .map(function (e) { return e.target; })
      .sort(function (a, b) {
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });

    var perParent = new Map();
    entering.forEach(function (el) {
      var k = perParent.get(el.parentNode) || 0;
      perParent.set(el.parentNode, k + 1);
      el.style.setProperty('--delay', Math.min(k, MAX_STEPS) * STEP_MS + 'ms');
      el.classList.add('is-in');
      observer.unobserve(el);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 });

  document.documentElement.classList.add('reveal-ready');
  targets.forEach(function (el) { observer.observe(el); });

  // projects.js can rebuild the Work panels after this has run: watch the new ones too
  document.addEventListener('projects:rendered', function () {
    document.querySelectorAll('.panel-stack [data-reveal]').forEach(function (el) { observer.observe(el); });
  });
})();

// Text shuffle on the header links. On hover or keyboard focus the letters
// scramble for about 300ms, then settle left to right on the real word.
// Screen readers: the real text sits in a visually-hidden span; the scrambling
// copy is aria-hidden. Skipped entirely under prefers-reduced-motion.
(function () {
  var items = document.querySelectorAll('[data-shuffle]');
  if (!items.length) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var DURATION = 300;
  var STEP = 45; // letters re-roll every 45ms (smooth, not a blur)
  var CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  var built = [];

  items.forEach(function (el) {
    var text = el.textContent.trim();
    var real = document.createElement('span');
    real.className = 'visually-hidden';
    real.textContent = text;
    var vis = document.createElement('span');
    vis.className = 'shuffle-vis';
    vis.setAttribute('aria-hidden', 'true');
    vis.textContent = text;
    el.textContent = '';
    el.appendChild(real);
    el.appendChild(vis);
    built.push(vis);

    var link = el.closest('a');
    if (!link) return;
    var running = false;

    function run() {
      if (running || reduce.matches) return;
      running = true;
      var start = performance.now();
      var lastStep = -1;
      (function tick(now) {
        var t = now - start;
        var p = Math.min(1, t / DURATION);
        var step = Math.floor(t / STEP);
        if (step !== lastStep || p === 1) {
          lastStep = step;
          var out = '';
          for (var i = 0; i < text.length; i++) {
            var c = text.charAt(i);
            // letter i settles once progress passes its share of the word
            out += (c === ' ' || p >= (i + 1) / text.length)
              ? c
              : CHARS.charAt(Math.floor(Math.random() * CHARS.length));
          }
          vis.textContent = out;
        }
        if (p < 1) requestAnimationFrame(tick);
        else running = false;
      })(start);
    }

    link.addEventListener('mouseenter', run);
    link.addEventListener('focus', function () {
      if (link.matches(':focus-visible')) run(); // keyboard focus only, not mouse clicks
    });
  });

  // Lock each visible copy to its real width so scrambling never shifts the layout
  function lock() {
    built.forEach(function (v) { v.style.width = ''; });
    built.forEach(function (v) { v.style.width = v.getBoundingClientRect().width + 'px'; });
  }
  lock();
  window.addEventListener('resize', lock);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(lock);
})();

// Header ticker: rotates a short message every few seconds. It is decorative
// (aria-hidden in the HTML), pauses while the pointer or focus is on the header
// pill, and does not rotate at all under prefers-reduced-motion.
(function () {
  var box = document.querySelector('.ticker');
  if (!box) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var msgs = [
    'Hello, welcome to my desk',
    'Currently: open to L&D roles',
    'Based in India'
  ];
  var i = 0;
  var paused = false;
  var pill = box.parentNode;

  pill.addEventListener('mouseenter', function () { paused = true; });
  pill.addEventListener('mouseleave', function () { paused = false; });
  pill.addEventListener('focusin', function () { paused = true; });
  pill.addEventListener('focusout', function () { paused = false; });

  function next() {
    if (paused || reduce.matches || document.hidden) return;
    var cur = box.querySelector('span');
    var nx = document.createElement('span');
    i = (i + 1) % msgs.length;
    nx.textContent = msgs[i];
    nx.className = 'in';
    box.appendChild(nx);
    nx.getBoundingClientRect(); // commit the start position before animating
    cur.classList.add('out');
    nx.className = '';
    setTimeout(function () { cur.remove(); }, 700);
  }

  setInterval(next, 3200);
})();

// Header clock: live time in India (Asia/Kolkata). Updates the text only once
// a minute-ish and is not a live region, so screen readers are not interrupted.
(function () {
  var el = document.getElementById('clock-time');
  if (!el) return;
  function tick() {
    el.textContent = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata'
    }) + ' India';
  }
  tick();
  setInterval(tick, 15000);
})();

// Desk hero: drag the objects, "tidy up" / "mess it up", and the grid toggle.
// The objects are decorative (aria-hidden); the buttons are real buttons.
//   - Dragging is for mouse and pen on wider screens. Touch never drags (it scrolls),
//     and on phones the objects are laid out in a column instead.
//   - Under reduced motion the tidy move is instant (css kills the transitions).
(function () {
  var desk = document.getElementById('desk');
  if (!desk) return;

  var objs = desk.querySelectorAll('.obj');
  var wide = window.matchMedia('(min-width: 47.5625rem)'); // phone layout below 761px
  var z = 10;

  // Positions live in CSS (--x, --y, --r). Dragging and tidying only set those three
  // inline; removing them sends an object back to its home place for the current width.
  objs.forEach(function (o) {

    o.addEventListener('pointerdown', function (e) {
      if (!wide.matches || e.pointerType === 'touch' || e.button !== 0) return;
      e.preventDefault();
      o.setPointerCapture(e.pointerId);
      o.classList.add('dragging');
      o.style.zIndex = ++z;

      var r = desk.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, ox = o.offsetLeft, oy = o.offsetTop;

      function move(ev) {
        // keep each object at least partly on the desk
        var x = Math.min(Math.max((ox + ev.clientX - sx) / r.width * 100, -4), 96);
        var topMin = parseFloat(getComputedStyle(desk).getPropertyValue('--top-min')) || 0; // stay below the header
        var y = Math.min(Math.max((oy + ev.clientY - sy) / r.height * 100, topMin / r.height * 100), 94);
        o.style.setProperty('--x', x + '%');
        o.style.setProperty('--y', y + '%');
      }
      function up() {
        o.classList.remove('dragging');
        o.removeEventListener('pointermove', move);
        o.removeEventListener('pointerup', up);
        o.removeEventListener('pointercancel', up);
      }
      o.addEventListener('pointermove', move);
      o.addEventListener('pointerup', up);
      o.addEventListener('pointercancel', up);
    });
  });

  // Tidy up / mess it up
  var tidyBtn = document.getElementById('tidy-toggle');
  var tidy = false;
  if (tidyBtn) {
    tidyBtn.addEventListener('click', function () {
      tidy = !tidy;
      tidyBtn.textContent = tidy ? 'mess it up' : 'tidy up';
      var full = window.matchMedia('(min-width: 75rem)').matches; // all seven objects shown
      objs.forEach(function (o) {
        if (tidy) {
          if (full) {
            var t = o.dataset.tidy.split(',');
            o.style.setProperty('--x', t[0]);
            o.style.setProperty('--y', 'max(var(--top-min), ' + t[1] + ')');
          } else {
            o.style.removeProperty('--x'); // mid widths: three objects, just straighten them
            o.style.removeProperty('--y');
          }
          o.style.setProperty('--r', '0deg');
        } else {
          o.style.removeProperty('--x'); // back to the home place set in css/desk.css
          o.style.removeProperty('--y');
          o.style.removeProperty('--r');
        }
      });
    });
  }

  // Grid on/off (the grid is body::before, see css/base.css)
  var gridBtn = document.getElementById('grid-toggle');
  if (gridBtn) {
    gridBtn.addEventListener('click', function () {
      var off = document.body.classList.toggle('no-grid');
      gridBtn.setAttribute('aria-pressed', off ? 'false' : 'true');
    });
  }
})();

// Dark mode: two switches (the "dark" pill on the desk, and a moon button in the header on
// phones, where the desk buttons are hidden) share one state. <html data-theme> is set before
// first paint by the inline script in <head>; this wires the buttons, saves the choice in
// localStorage (private-mode safe) and follows the system setting until the visitor chooses.
(function () {
  var root = document.documentElement;
  var btns = document.querySelectorAll('#theme-toggle, .theme-btn');
  var meta = document.querySelector('meta[name="theme-color"]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var system = window.matchMedia('(prefers-color-scheme: dark)');
  var fadeTimer;

  function saved() {
    try { var t = localStorage.getItem('theme'); return t === 'dark' || t === 'light' ? t : null; } catch (e) { return null; }
  }

  function apply(theme, fade) {
    if (fade && !reduce.matches) {
      root.classList.add('theme-fading');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(function () { root.classList.remove('theme-fading'); }, 350);
    }
    root.setAttribute('data-theme', theme);
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B1220' : '#2450F0');
    btns.forEach(function (b) { b.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false'); });
  }

  apply(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', false);

  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next, true);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  });

  var onSystem = function (e) { if (!saved()) apply(e.matches ? 'dark' : 'light', true); };
  if (system.addEventListener) system.addEventListener('change', onSystem);
})();

// Hint arrow: a pencil arrow that curls up from the end of "psst, everything here is
// draggable" and points at the first draggable object above it that is visible and has a
// clear path: the folders on wide screens; the polaroid, then the sketch sheet, where the
// folders are hidden. Each candidate path
// is checked against the headline, lede, kicker and buttons; one that would cross them is
// skipped, and if none is clear the arrow is simply not drawn.
(function () {
  var desk = document.getElementById('desk');
  var hint = desk && desk.querySelector('.hint');
  var svg = desk && desk.querySelector('.hint-arrow');
  if (!hint || !svg) return;
  var path = svg.querySelector('path');
  var textEl = hint.querySelector('.hint-text');
  var candidates = ['.o-folders', '.o-polaroid', '.o-sheet']; // in order of preference

  function shown(el) {
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && el.getBoundingClientRect().width > 0;
  }

  function bez(p, t) {
    var u = 1 - t;
    return {
      x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
      y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y
    };
  }

  function hits(p, rects) {
    for (var i = 0; i <= 40; i++) {
      var q = bez(p, i / 40);
      for (var k = 0; k < rects.length; k++) {
        var r = rects[k];
        if (q.x > r.left - 10 && q.x < r.right + 10 && q.y > r.top - 10 && q.y < r.bottom + 10) return true;
      }
    }
    return false;
  }

  function draw() {
    hint.classList.remove('hint--aimed');
    hint.classList.add('hint--none'); // no clear path: no arrow at all (never point at the text)
    path.setAttribute('d', '');
    if (!shown(hint)) return;

    var d = svg.getBoundingClientRect(); // all coordinates are relative to the arrow's own svg
    var t = textEl.getBoundingClientRect();
    var S = { x: t.right + 8 - d.left, y: t.top + t.height * 0.35 - d.top };

    var avoid = [];
    // Text blocks can be much wider than their words, so measure the actual lines of text
    desk.querySelectorAll('.hero-copy h1, .hero-copy .lede, .hero-copy .kicker, .hero-copy .btn').forEach(function (el) {
      var range = document.createRange();
      range.selectNodeContents(el);
      var rs = el.classList.contains('btn') ? [el.getBoundingClientRect()] : range.getClientRects();
      for (var i = 0; i < rs.length; i++) {
        var r = rs[i];
        if (r.width < 2) continue;
        avoid.push({ left: r.left - d.left, right: r.right - d.left, top: r.top - d.top, bottom: r.bottom - d.top });
      }
    });

    var options = [];
    candidates.forEach(function (sel) {
      var el = desk.querySelector(sel);
      if (!el || !shown(el)) return;
      var r = el.getBoundingClientRect();
      var box = { left: r.left - d.left, right: r.right - d.left, top: r.top - d.top, bottom: r.bottom - d.top };
      if (box.bottom > S.y - 40) return; // only things above the hint
      // Aim at the bottom edge, as close to straight above the arrow start as the box allows
      var tx = Math.min(Math.max(S.x - 30, box.left + 14), box.right - 14);
      var T = { x: tx, y: box.bottom + 24 };
      options.push({ T: T, dist: Math.hypot(T.x - S.x, T.y - S.y) });
    });

    for (var i = 0; i < options.length; i++) {
      var T = options[i].T, dy = S.y - T.y, dx = T.x - S.x;
      // starts going up, bends toward the target, arrives heading along the last stretch
      // Try a gentle curl first, then curls that lean toward the target sooner.
      var P = null, leans = [0.05, 0.4, 0.75, 1];
      for (var k = 0; k < leans.length && !P; k++) {
        var cand = [S, { x: S.x + dx * leans[k], y: S.y - dy * 0.5 }, { x: T.x - dx * 0.1, y: T.y + dy * 0.35 }, T];
        if (!hits(cand, avoid)) P = cand;
      }
      if (!P) continue;
      var a = Math.atan2(T.y - P[2].y, T.x - P[2].x), L = 11, sp = 0.5;
      var h1 = { x: T.x - L * Math.cos(a - sp), y: T.y - L * Math.sin(a - sp) };
      var h2 = { x: T.x - L * Math.cos(a + sp), y: T.y - L * Math.sin(a + sp) };
      path.setAttribute('d', 'M' + S.x.toFixed(1) + ' ' + S.y.toFixed(1) +
        ' C' + P[1].x.toFixed(1) + ' ' + P[1].y.toFixed(1) + ' ' + P[2].x.toFixed(1) + ' ' + P[2].y.toFixed(1) + ' ' + T.x.toFixed(1) + ' ' + T.y.toFixed(1) +
        ' M' + h1.x.toFixed(1) + ' ' + h1.y.toFixed(1) + ' L' + T.x.toFixed(1) + ' ' + T.y.toFixed(1) + ' L' + h2.x.toFixed(1) + ' ' + h2.y.toFixed(1));
      hint.classList.add('hint--aimed');
      hint.classList.remove('hint--none');
      return;
    }
  }

  var timer;
  function later() { clearTimeout(timer); timer = setTimeout(draw, 120); }
  window.addEventListener('resize', later);
  window.addEventListener('load', later);
  var tidy = document.getElementById('tidy-toggle');
  if (tidy) tidy.addEventListener('click', function () { setTimeout(draw, 900); });
  desk.addEventListener('pointerup', function () { setTimeout(draw, 150); }); // after an object is dropped somewhere else
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  draw();
})();

// Work filter chips: aria-pressed buttons. Panels that don't match fade out and are then
// hidden; matching ones are un-hidden and fade in. Under reduced motion it is instant.
(function () {
  var chips = document.querySelectorAll('.fchip');
  var status = document.getElementById('filter-status');
  if (!chips.length) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var OUT_MS = 350;
  var timers = new WeakMap();

  function apply(key) {
    var panels = document.querySelectorAll('.panel-stack .panel');
    var shown = 0;
    panels.forEach(function (p) {
      var match = key === 'all' || p.getAttribute('data-filter') === key;
      if (match) shown++;
      clearTimeout(timers.get(p));

      if (reduce.matches) { p.hidden = !match; p.classList.remove('is-leaving'); return; }

      if (match) {
        if (p.hidden) {
          p.hidden = false;
          p.classList.add('is-leaving');   // start from the faded state...
          p.getBoundingClientRect();       // ...commit it...
        }
        p.classList.remove('is-leaving');  // ...then fade in
      } else if (!p.hidden) {
        p.classList.add('is-leaving');
        timers.set(p, setTimeout(function () { p.hidden = true; }, OUT_MS));
      }
    });
    if (status) {
      status.textContent = 'Showing ' + shown + ' of ' + panels.length + ' projects';
    }
    document.dispatchEvent(new CustomEvent('projects:filtered'));
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      apply(chip.getAttribute('data-filter'));
    });
  });
})();

// Tools marquee: pause / play button (WCAG 2.2.2). The marquee only animates when JS runs
// and motion is allowed (css/desk.css), so this button is only shown then.
(function () {
  var btn = document.querySelector('.marquee-pause');
  var box = document.querySelector('.tools');
  if (!btn || !box) return;
  btn.addEventListener('click', function () {
    var paused = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    box.classList.toggle('is-paused', paused);
    var label = btn.querySelector('.pp-text');
    if (label) label.textContent = paused ? 'play' : 'pause';
  });
})();

// Smooth scroll (Lenis). Runs only when the visitor has NOT asked for reduced
// motion. Lenis eases the mouse wheel / trackpad but still moves the real page
// scroll position, so keyboard focus, find-in-page and sticky/scroll-driven CSS
// keep working. If the CDN script fails to load, the page just scrolls natively.
(function () {
  if (!window.Lenis) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var lenis = null;
  var frame = 0;

  function loop(time) {
    lenis.raf(time);
    frame = requestAnimationFrame(loop);
  }

  function start() {
    if (lenis || reduce.matches) return;
    lenis = new Lenis();
    frame = requestAnimationFrame(loop);
  }

  function stop() {
    if (!lenis) return;
    cancelAnimationFrame(frame);
    lenis.destroy(); // also removes the .lenis classes from <html>
    lenis = null;
  }

  function sync() { reduce.matches ? stop() : start(); }

  // In-page links (#about, #contact...): with Lenis on, glide there but land
  // below the fixed header (the same gap CSS scroll-padding-top gives native
  // scrolling), then move focus to the target so keyboard/screen-reader users follow.
  document.addEventListener('click', function (e) {
    if (!lenis || e.defaultPrevented || e.button !== 0 ||
        e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest && e.target.closest('a[href^="#"]');
    if (!link || link.getAttribute('href') === '#') return;
    var target = document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
    if (!target) return;
    e.preventDefault();
    var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    lenis.scrollTo(target, { offset: -pad });
    history.pushState(null, '', link.getAttribute('href'));
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });

  if (reduce.addEventListener) reduce.addEventListener('change', sync);
  sync();
})();
