/* Particle Behaviour — cinematic particle photo reveal
   GOOD MORNING -> THIS IS FOR YOU SISTER -> photo forms from real image-sampled particles (3s) */
(function () {
  'use strict';

  var PHOTO_SRC = 'assets/photo.jpg';
  var FORMATION_MS = 3000;               // exact 3-second photo formation
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) FORMATION_MS = 350;
  var HOLD_MS = reducedMotion ? 800 : 3000;        // complete photo rests 3s
  var FADE_MS = reducedMotion ? 300 : 1800;        // slow fade-out of photo
  var LYRIC_MS = reducedMotion ? 900 : 1500;       // ~1.5s per lyric line

  var canvas = document.getElementById('canvas');
  var ctx = canvas.getContext('2d');
  var stage = document.getElementById('stage');
  var welcomeEl = document.getElementById('welcome');
  var textSceneEl = document.getElementById('textScene');
  var sceneTextEl = document.getElementById('sceneText');
  var sceneSubEl = document.getElementById('sceneSub');
  var finalEl = document.getElementById('finalControls');
  var countdownEl = document.getElementById('countdownScene');
  var countNumEl = document.getElementById('countNum');
  var lyricsFullEl = document.getElementById('lyricsFull');
  var lyricFullTextEl = document.getElementById('lyricFullText');
  var startBtn = document.getElementById('startBtn');
  var replayBtn = document.getElementById('replayBtn');
  var soundBtn = document.getElementById('soundBtn');
  var soundFloat = document.getElementById('soundFloat');
  var fallbackEl = document.getElementById('fallback');

  var W = 0, H = 0, DPR = 1;
  var particles = [];
  var dust = [];
  var imgW = 0, imgH = 0;
  var phase = 'welcome';                 // welcome|morning|foryou|forming|formed
  var formationStart = 0;
  var fadeStart = 0;
  var runId = 0;
  var pointerParallax = { x: 0, y: 0, tx: 0, ty: 0 };
  var imgReady = false;

  window.__pbPhase = phase;
  function setPhase(p) { phase = p; window.__pbPhase = p; }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ---------- sizing ---------- */
  function resize() {
    var rect = stage.getBoundingClientRect();
    W = Math.max(280, rect.width);
    H = Math.max(420, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (imgReady) buildTargets(false);
  }

  /* ---------- photo sampling -> particle targets ---------- */
  // Silver monochrome shades (no colour) — the photo's brightness map
  // becomes a field of white/silver dust particles on black.
  var SHADE_STYLES = [];
  for (var s = 0; s < 12; s++) {
    var shade = Math.round(168 + s * 7.9);            // 168..255 silver-white
    var alpha = 0.5 + s * 0.045;                       // 0.50..0.995
    SHADE_STYLES.push('rgba(' + shade + ',' + shade + ',' + (shade + 4 > 255 ? 255 : shade + 4) + ',' + alpha.toFixed(2) + ')');
  }

  function photoRect() {
    // Leave room at the bottom for the synced lyrics + final controls.
    var availH = H - 104, availW = W - 8;
    var scale = Math.min(availW / imgW, availH / imgH);
    var w = imgW * scale, h = imgH * scale;
    return { x: (W - w) / 2, y: Math.max(6, (availH - h) / 2 + 6), w: w, h: h, scale: scale };
  }

  function buildTargets(randomizeStarts) {
    var rect = photoRect();
    var sizeScale = clamp(W / 400, 0.8, 1.5);
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.tx = rect.x + p.ix * rect.scale;
      p.ty = rect.y + p.iy * rect.scale;
      p.size = p.baseSize * sizeScale;
      if (randomizeStarts) scatterStart(p);
    }
  }

  function scatterStart(p) {
    var cx = W / 2, cy = H / 2;
    if (Math.random() < 0.55) {
      // Arrive from outside the frame, from many directions.
      var ang = Math.random() * Math.PI * 2;
      var dist = Math.max(W, H) * rand(0.55, 1.05);
      p.sx = cx + Math.cos(ang) * dist;
      p.sy = cy + Math.sin(ang) * dist;
    } else {
      // Scattered through the darkness of the frame.
      p.sx = rand(-20, W + 20);
      p.sy = rand(-20, H + 20);
    }
    p.bulge = rand(-1, 1) * Math.min(90, Math.hypot(p.tx - p.sx, p.ty - p.sy) * 0.16);
  }

  function samplePhoto(img) {
    imgW = img.naturalWidth; imgH = img.naturalHeight;
    var off = document.createElement('canvas');
    off.width = imgW; off.height = imgH;
    var octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(img, 0, 0);
    var data;
    try { data = octx.getImageData(0, 0, imgW, imgH).data; }
    catch (e) { return false; }

    var coarse = window.matchMedia('(pointer: coarse)').matches || W < 700;
    var desired = coarse ? 32000 : 45000;
    var step = clamp(Math.sqrt((imgW * imgH) / desired), 3, 14);
    var out = [];

    function lumAt(x, y) {
      var idx = (y * imgW + x) * 4;
      return 0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2];
    }

    for (var y = step / 2; y < imgH; y += step) {
      for (var x = step / 2; x < imgW; x += step) {
        var xi = Math.min(imgW - 1, Math.round(x)), yi = Math.min(imgH - 1, Math.round(y));
        var idx = (yi * imgW + xi) * 4;
        if (data[idx + 3] < 10) continue;
        var lum = lumAt(xi, yi);
        var xr = Math.min(imgW - 1, xi + Math.round(step));
        var yd = Math.min(imgH - 1, yi + Math.round(step));
        var grad = Math.abs(lum - lumAt(xr, yi)) + Math.abs(lum - lumAt(xi, yd));
        // Contrast stretch: dark hair/wall recedes, skin and whites lift,
        // so the face separates clearly from the background wall.
        var adj = clamp((lum - 30) / 195, 0, 1) * 255;
        // Denser where the photograph is brighter, and boosted on edges
        // (eyes, eyebrows, nose, lips, hairline) so the face stays readable.
        var prob = 0.06 + 0.94 * Math.pow(adj / 255, 0.4);
        if (grad > 34) prob = Math.min(1, prob + 0.45);
        if (Math.random() > prob) continue;

        var bucket = clamp(Math.round(Math.pow(adj / 255, 0.75) * 11), 0, 11);
        out.push({
          ix: x + rand(-step * 0.3, step * 0.3),
          iy: y + rand(-step * 0.3, step * 0.3),
          tx: 0, ty: 0, sx: 0, sy: 0,
          baseSize: (0.85 + (adj / 255) * 1.4) * rand(0.8, 1.25),
          size: 1,
          bucket: bucket,
          delay: rand(0, 0.38),
          dur: rand(0.55, 1),
          phase: rand(0, Math.PI * 2),
          depth: Math.random(),
          bulge: 0
        });
      }
    }
    particles = out;
    return particles.length > 200;
  }

  /* ---------- ambient dust ---------- */
  function seedDust() {
    dust = [];
    var n = Math.round(clamp(W * H / 14000, 60, 150));
    for (var i = 0; i < n; i++) {
      dust.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: rand(-0.08, 0.08), vy: rand(-0.12, 0.02),
        r: rand(0.4, 1.3), phase: rand(0, Math.PI * 2),
        a: rand(0.08, 0.4)
      });
    }
  }

  /* ---------- rendering ---------- */
  function draw(now) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // Ambient dust always drifts gently.
    var dustAlphaBoost = (phase === 'morning' || phase === 'foryou') ? 1.6 : 1;
    for (var d = 0; d < dust.length; d++) {
      var du = dust[d];
      // Dust drifts only during the intro scenes; once the portrait is
      // formed everything stays completely still.
      if (phase !== 'formed' && phase !== 'fading' && phase !== 'countdown' && phase !== 'lyrics' && phase !== 'done') {
        du.x += du.vx + Math.sin(now * 0.0004 + du.phase) * 0.03;
        du.y += du.vy;
        if (du.y < -4) { du.y = H + 4; du.x = Math.random() * W; }
        if (du.x < -4) du.x = W + 4; else if (du.x > W + 4) du.x = -4;
      }
      ctx.globalAlpha = clamp(du.a * dustAlphaBoost, 0, 0.75);
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath();
      ctx.arc(du.x, du.y, du.r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!particles.length) return;

    pointerParallax.x += (pointerParallax.tx - pointerParallax.x) * 0.045;
    pointerParallax.y += (pointerParallax.ty - pointerParallax.y) * 0.045;

    var t = 0;
    if (phase === 'forming' || phase === 'formed' || phase === 'fading') {
      t = clamp((now - formationStart) / FORMATION_MS, 0, 1);
    } else {
      return; // particles stay hidden during the text scenes
    }

    var formed = t >= 1;
    var lastStyle = '';
    // Once formed the portrait is completely still — no breathing,
    // no drift, no parallax. The image simply rests as particles.
    if (phase === 'fading') {
      ctx.globalAlpha = clamp(1 - (now - fadeStart) / FADE_MS, 0, 1);
    }

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var lp = clamp((t - p.delay) / Math.max(0.05, p.dur * (1 - p.delay)), 0, 1);
      var e = easeOutCubic(lp);
      var x = p.sx + (p.tx - p.sx) * e;
      var y = p.sy + (p.ty - p.sy) * e;
      if (lp > 0 && lp < 1) {
        var bulgeAmt = Math.sin(e * Math.PI) * p.bulge;
        var dx = p.tx - p.sx, dy = p.ty - p.sy;
        var len = Math.hypot(dx, dy) || 1;
        x += (-dy / len) * bulgeAmt;
        y += (dx / len) * bulgeAmt;
      }
      if (formed) { x = p.tx; y = p.ty; }
      var style = SHADE_STYLES[p.bucket];
      if (style !== lastStyle) { ctx.fillStyle = style; lastStyle = style; }
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    draw(now);
    requestAnimationFrame(frame);
  }

  /* ---------- scene sequence ---------- */
  function showText(main, sub) {
    sceneTextEl.textContent = main;
    sceneSubEl.textContent = sub || '';
    // Long lines (e.g. THIS IS FOR YOU SISTER) shrink to fit one screen.
    sceneTextEl.style.fontSize = main.length > 16 ? 'clamp(19px, 5.6vw, 30px)' : '';
    sceneTextEl.className = 'show';
    sceneSubEl.className = sub ? 'show' : '';
  }
  function fadeText() {
    sceneTextEl.className = 'fade';
    sceneSubEl.className = '';
  }

  /* ---------- synced lyrics (full-screen, one line at a time) ---------- */
  var LYRICS = [
    'Taara na disse ya chann kho jaawe',
    'Tenu sang rakhna',
    'Kuch na howe ya sab ho jaawe',
    'Tenu sang rakhna',
    'Vaddi toh vaddi koi vi foj aawe',
    'Tenu sang rakhna',
    'Taara na disse ya chann kho jaawe',
    'Tenu sang rakhna'
  ];

  function clearLyrics() {
    lyricFullTextEl.textContent = '';
    lyricFullTextEl.classList.remove('show');
  }

  async function playFullscreenLyrics(myRun) {
    clearLyrics();
    lyricsFullEl.classList.remove('hidden');
    for (var i = 0; i < LYRICS.length; i++) {
      if (myRun !== runId) { lyricsFullEl.classList.add('hidden'); return; }
      lyricFullTextEl.classList.remove('show');
      void lyricFullTextEl.offsetHeight;
      lyricFullTextEl.textContent = LYRICS[i];
      void lyricFullTextEl.offsetHeight;
      lyricFullTextEl.classList.add('show');
      setPhase('lyrics');
      await sleep(LYRIC_MS);
    }
    if (myRun !== runId) { lyricsFullEl.classList.add('hidden'); return; }
    lyricFullTextEl.classList.remove('show');
    await sleep(500);
    lyricsFullEl.classList.add('hidden');
  }

  async function afterFormation(myRun) {
    // 1) Photo rests complete and perfectly still for 3 seconds.
    setPhase('formed');
    await sleep(HOLD_MS);
    if (myRun !== runId) return;
    // 2) Photo slowly fades away (positions frozen, only opacity drops).
    setPhase('fading');
    fadeStart = performance.now();
    await sleep(FADE_MS + 120);
    if (myRun !== runId) return;
    // 3) Countdown: "Lyrics are coming." with 3-2-1 below it.
    setPhase('countdown');
    countdownEl.classList.remove('hidden');
    for (var n = 3; n >= 1; n--) {
      countNumEl.textContent = String(n);
      countNumEl.classList.remove('pop');
      void countNumEl.offsetHeight;
      countNumEl.classList.add('pop');
      await sleep(reducedMotion ? 400 : 1000);
      if (myRun !== runId) { countdownEl.classList.add('hidden'); return; }
    }
    countdownEl.classList.add('hidden');
    // 4) Lyrics run full-screen, one line at a time (~1.5s per line).
    await playFullscreenLyrics(myRun);
    if (myRun !== runId) return;
    setPhase('done');
    finalEl.classList.remove('hidden');
  }

  async function runSequence(myRun, includeText) {
    if (includeText) {
      setPhase('morning');
      textSceneEl.classList.remove('hidden');
      showText('GOOD MORNING', 'a new day begins');
      await sleep(reducedMotion ? 700 : 2400);
      if (myRun !== runId) return;
      fadeText();
      await sleep(reducedMotion ? 150 : 800);
      if (myRun !== runId) return;

      setPhase('foryou');
      showText('THIS IS FOR YOU SISTER \u2764\uFE0F', '');
      await sleep(reducedMotion ? 700 : 2000);
      if (myRun !== runId) return;
      fadeText();
      await sleep(reducedMotion ? 150 : 800);
      if (myRun !== runId) return;
    }
    textSceneEl.classList.add('hidden');

    // Fresh scatter, then the exact 3-second formation.
    buildTargets(true);
    setPhase('forming');
    formationStart = performance.now();
    await sleep(FORMATION_MS + 120);
    if (myRun !== runId) return;
    await afterFormation(myRun);
  }

  function startExperience() {
    if (phase !== 'welcome') return;
    welcomeEl.classList.add('hidden');
    soundFloat.classList.remove('hidden');
    var myRun = ++runId;
    runSequence(myRun, true);
  }

  function replay() {
    finalEl.classList.add('hidden');
    clearLyrics();
    countdownEl.classList.add('hidden');
    lyricsFullEl.classList.add('hidden');
    var myRun = ++runId;
    runSequence(myRun, false);
  }

  /* ---------- optional ambient sound (WebAudio, off by default) ---------- */
  var audioCtx = null, audioNodes = null, soundOn = false;
  function setSound(on) {
    soundOn = on;
    soundBtn.textContent = on ? 'Sound: On' : 'Sound: Off';
    soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    soundFloat.setAttribute('aria-pressed', on ? 'true' : 'false');
    soundFloat.textContent = on ? '\u266B' : '\u266A';
    if (on) {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (!audioNodes) {
          var gain = audioCtx.createGain();
          gain.gain.value = 0;
          var filter = audioCtx.createBiquadFilter();
          filter.type = 'lowpass'; filter.frequency.value = 520;
          [110, 164.81, 220, 277.18].forEach(function (f, i) {
            var osc = audioCtx.createOscillator();
            osc.type = i < 2 ? 'sine' : 'triangle';
            osc.frequency.value = f;
            var g = audioCtx.createGain();
            g.gain.value = i < 2 ? 0.05 : 0.018;
            osc.connect(g); g.connect(filter); osc.start();
          });
          var lfo = audioCtx.createOscillator();
          lfo.frequency.value = 0.07;
          var lfoGain = audioCtx.createGain(); lfoGain.gain.value = 0.012;
          lfo.connect(lfoGain); lfoGain.connect(gain.gain); lfo.start();
          filter.connect(gain); gain.connect(audioCtx.destination);
          audioNodes = { gain: gain };
        }
        audioNodes.gain.gain.linearRampToValueAtTime(0.05, audioCtx.currentTime + 1.2);
      } catch (e) { /* audio is optional; stay silent */ }
    } else if (audioNodes && audioCtx) {
      audioNodes.gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.4);
    }
  }
  function toggleSound() { setSound(!soundOn); }

  /* ---------- events ---------- */
  startBtn.addEventListener('click', startExperience);
  replayBtn.addEventListener('click', replay);
  soundBtn.addEventListener('click', toggleSound);
  soundFloat.addEventListener('click', toggleSound);

  window.addEventListener('pointermove', function (ev) {
    pointerParallax.tx = (ev.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerParallax.ty = (ev.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  }, { passive: true });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(); seedDust(); }, 120);
  });

  /* ---------- boot ---------- */
  resize();
  seedDust();
  requestAnimationFrame(frame);

  var probe = new Image();
  probe.onload = function () {
    if (samplePhoto(probe)) {
      imgReady = true;
      buildTargets(true);
      // Discreet deep-link for previews: ?stage=formed jumps to the finished portrait.
      var qs = new URLSearchParams(window.location.search);
      if (qs.get('stage') === 'formed') {
        welcomeEl.classList.add('hidden');
        soundFloat.classList.remove('hidden');
        buildTargets(false);
        setPhase('forming');
        formationStart = performance.now() - FORMATION_MS;
        setTimeout(function () {
          var previewRun = ++runId;
          afterFormation(previewRun);
        }, 60);
      }
    } else {
      fallbackEl.classList.remove('hidden');
    }
  };
  probe.onerror = function () { fallbackEl.classList.remove('hidden'); };
  probe.src = PHOTO_SRC;
})();
