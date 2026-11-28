/**
 * OMAR SAAD PORTFOLIO - NIGHT SKY STARFIELD BACKGROUND
 * Self-contained canvas layer: twinkling stars slowly floating across the
 * whole page
 * background, with gentle cursor parallax and a soft glow/repel near
 * the pointer. Sits behind all content (z-index: -1), never receives
 * pointer events, and adds no markup requirements beyond this script.
 *
 * Behavior contract:
 * - Dark theme (default): ivory/teal/amber stars on the midnight sky.
 * - Light theme: stars fade to faint, soft specks so text stays primary.
 * - prefers-reduced-motion: one static frame, no animation loop.
 * - Hidden tab: animation loop fully paused (visibilitychange).
 * - Mobile: lower star density, capped device pixel ratio, touch-pointer
 *   interaction via Pointer Events, negligible CPU per frame.
 */

(function () {
  'use strict';

  var reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------------------------------------------
     Canvas setup (created here so no HTML/CSS edit is required)
     ------------------------------------------------------------------ */
  var canvas = document.createElement('canvas');
  canvas.id = 'starfieldCanvas';
  canvas.setAttribute('aria-hidden', 'true');
  var cs = canvas.style;
  cs.position = 'fixed';
  cs.top = '0';
  cs.left = '0';
  cs.width = '100%';
  cs.height = '100%';
  cs.zIndex = '-1';            /* behind content, above the body background */
  cs.pointerEvents = 'none';
  cs.display = 'block';
  (document.body || document.documentElement).appendChild(canvas);

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  /* ------------------------------------------------------------------
     Tunables
     ------------------------------------------------------------------ */
  var MAX_DPR_DESKTOP = 2;
  var MAX_DPR_MOBILE = 1.5;
  var DENSITY = 11000;         /* one star per N px^2 of viewport */
  var MIN_STARS = 42;
  var MAX_STARS = 150;
  var MAX_STARS_MOBILE = 80;
  var CURSOR_RADIUS = 150;     /* px influence radius around the pointer */
  var CURSOR_GLOW = 0.55;      /* extra alpha at the cursor center */
  var CURSOR_REPEL = 9;        /* max px a star is nudged away */
  var PARALLAX = 7;            /* max px of pointer parallax at depth 1 */
  var SCROLL_DRIFT = 0.028;    /* px of vertical drift per px scrolled */
  var LIGHT_THEME_ALPHA = 0.16;/* star brightness ceiling in light theme */
  var DRIFT_MIN = 1.0;         /* px/s autonomous float speed at depth 1 */
  var DRIFT_MAX = 3.0;         /* clearly noticeable but calm */
  var WOBBLE_AMP = 3;          /* px sinusoidal sway on top of the drift */
  var WOBBLE_MIN = 0.35;       /* rad/s wobble speed range */
  var WOBBLE_MAX = 0.9;

  var DARK_PALETTE = [
    [244, 241, 234],  /* ivory */
    [244, 241, 234],
    [244, 241, 234],
    [184, 194, 204],  /* cool grey */
    [45, 212, 191],   /* electric teal */
    [245, 183, 107]   /* warm amber */
  ];
  var LIGHT_STAR = [15, 61, 62]; /* deep teal specks on ivory */

  /* ------------------------------------------------------------------
     State
     ------------------------------------------------------------------ */
  var stars = [];
  var width = 0;
  var height = 0;
  var dpr = 1;
  var isMobile = false;
  var rafId = null;
  var running = false;
  var themeMix = null;         /* 0 = dark, 1 = light; eased toward target */
  var pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  var lastTime = 0;

  function isLightTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light';
  }

  function buildStars() {
    var area = width * height;
    var count = Math.round(area / DENSITY);
    var cap = isMobile ? MAX_STARS_MOBILE : MAX_STARS;
    count = Math.max(MIN_STARS, Math.min(cap, count));

    stars = [];
    for (var i = 0; i < count; i++) {
      var depth = 0.25 + Math.random() * 0.75;
      var angle = Math.random() * Math.PI * 2;
      var speed = (DRIFT_MIN + Math.random() * (DRIFT_MAX - DRIFT_MIN)) * depth;
      stars.push({
        x: Math.random(),                 /* fractions of the viewport */
        y: Math.random(),
        r: 0.4 + Math.random() * 1.1,     /* radius in CSS px */
        baseAlpha: 0.25 + Math.random() * 0.55,
        twinkleSpeed: 0.4 + Math.random() * 1.4,  /* rad/s */
        twinklePhase: Math.random() * Math.PI * 2,
        depth: depth,                            /* parallax weight */
        vx: Math.cos(angle) * speed,             /* px/s autonomous drift */
        vy: Math.sin(angle) * speed,
        wobbleSpeed: WOBBLE_MIN + Math.random() * (WOBBLE_MAX - WOBBLE_MIN),
        wobblePhase: Math.random() * Math.PI * 2,
        color: DARK_PALETTE[Math.floor(Math.random() * DARK_PALETTE.length)]
      });
    }
  }

  function resize() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    isMobile = w < 768 || window.matchMedia('(pointer: coarse)').matches;
    dpr = Math.min(window.devicePixelRatio || 1, isMobile ? MAX_DPR_MOBILE : MAX_DPR_DESKTOP);
    width = w;
    height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    buildStars();
    if (!running) drawFrame(performance.now());
  }

  /* ------------------------------------------------------------------
     Drawing
     ------------------------------------------------------------------ */
  function drawFrame(now) {
    var t = now / 1000;
    var dt = Math.min(0.05, (now - lastTime) / 1000) || 0.016;
    lastTime = now;

    /* Ease theme cross-fade */
    var targetMix = isLightTheme() ? 1 : 0;
    if (themeMix === null) themeMix = targetMix;
    themeMix += (targetMix - themeMix) * Math.min(1, dt * 4);
    if (Math.abs(themeMix - targetMix) < 0.01) themeMix = targetMix;

    /* Ease pointer toward its target for buttery motion */
    if (pointer.active) {
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 9);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 9);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    var cx = width / 2;
    var cy = height / 2;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var still = reduceMotionQuery.matches;

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];

      /* Autonomous slow drift: stars float gently on their own, even with
         no pointer or scroll. Fractional position advances by px/s velocity
         and wraps just past the edges. */
      if (!still && width > 0 && height > 0) {
        s.x += (s.vx * dt) / width;
        s.y += (s.vy * dt) / height;
        if (s.x < -0.03) s.x += 1.06; else if (s.x > 1.03) s.x -= 1.06;
        if (s.y < -0.03) s.y += 1.06; else if (s.y > 1.03) s.y -= 1.06;
      }

      /* Base position + gentle sway + parallax from the pointer and scroll */
      var px = s.x * width;
      var py = s.y * height;
      if (!still) {
        px += Math.sin(t * s.wobbleSpeed + s.wobblePhase) * WOBBLE_AMP * s.depth;
        py += Math.cos(t * s.wobbleSpeed * 0.8 + s.wobblePhase) * WOBBLE_AMP * 0.7 * s.depth;
      }
      if (pointer.active) {
        px += ((pointer.x - cx) / cx) * PARALLAX * s.depth;
        py += ((pointer.y - cy) / cy) * PARALLAX * s.depth;
      }
      py -= (scrollY * SCROLL_DRIFT * s.depth) % (height + 40);
      if (py < -20) py += height + 40;

      /* Twinkle */
      var alpha = s.baseAlpha;
      if (!still) {
        alpha *= 0.55 + 0.45 * Math.sin(t * s.twinkleSpeed + s.twinklePhase);
      }

      /* Cursor proximity: soft glow and slight repel */
      if (pointer.active) {
        var dx = px - pointer.x;
        var dy = py - pointer.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < CURSOR_RADIUS && dist > 0.001) {
          var near = 1 - dist / CURSOR_RADIUS;
          alpha += CURSOR_GLOW * near * near;
          var push = CURSOR_REPEL * near * near;
          px += (dx / dist) * push;
          py += (dy / dist) * push;
        }
      }
      if (alpha > 1) alpha = 1;

      /* Light theme: fade to faint deep-teal specks */
      var col = s.color;
      if (themeMix > 0) {
        alpha *= 1 - themeMix * (1 - LIGHT_THEME_ALPHA);
        if (themeMix > 0.5) col = LIGHT_STAR;
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')';
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------
     Animation loop with visibility gating
     ------------------------------------------------------------------ */
  function loop(now) {
    if (!running) return;
    drawFrame(now);
    rafId = window.requestAnimationFrame(loop);
  }

  function start() {
    if (running || reduceMotionQuery.matches || document.hidden) return;
    running = true;
    lastTime = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stop();
    } else if (!reduceMotionQuery.matches) {
      lastTime = performance.now();
      start();
    }
  });

  /* Reduced motion: render one static frame, re-render on change/resize */
  function applyMotionPreference() {
    if (reduceMotionQuery.matches) {
      stop();
      drawFrame(performance.now());
    } else if (!document.hidden) {
      start();
    }
  }
  if (typeof reduceMotionQuery.addEventListener === 'function') {
    reduceMotionQuery.addEventListener('change', applyMotionPreference);
  } else if (typeof reduceMotionQuery.addListener === 'function') {
    reduceMotionQuery.addListener(applyMotionPreference);
  }

  /* ------------------------------------------------------------------
     Pointer (covers mouse + touch) and theme observation
     ------------------------------------------------------------------ */
  window.addEventListener('pointermove', function (e) {
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    if (!pointer.active) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
      pointer.active = true;
    }
    if (!running) drawFrame(performance.now());
  }, { passive: true });

  window.addEventListener('pointerleave', function () {
    pointer.active = false;
    pointer.tx = -9999;
    pointer.ty = -9999;
  }, { passive: true });

  window.addEventListener('blur', function () {
    pointer.active = false;
    pointer.tx = -9999;
    pointer.ty = -9999;
  });

  var themeObserver = new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      if (mutations[i].attributeName === 'data-theme') {
        if (!running) drawFrame(performance.now());
        break;
      }
    }
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 150);
  }, { passive: true });

  resize();
  applyMotionPreference();
})();
