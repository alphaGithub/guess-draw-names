// Sleigh Run: a small endless-runner mini-game.
// Usage: const game = SleighRun.mount(containerEl); ... game.destroy();
// Controls: Space / ↑ / W / tap to jump (hold for a higher jump), Enter or R to restart.
const SleighRun = (() => {
  const H = 240;            // logical height; width follows the container's aspect ratio
  const GROUND = 204;       // y of the snow surface
  const GRAVITY = 2300;
  const JUMP_V = -690;
  const HOLD_GRAVITY = 0.5; // gravity multiplier while the jump key is held (rising)
  const MAX_HOLD = 0.24;    // seconds a held jump keeps reduced gravity
  const START_SPEED = 320;
  const MAX_SPEED = 860;
  const BEST_KEY = 'sleighRunBest';

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function readBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
  }
  function saveBest(v) {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* storage unavailable */ }
  }

  /* ---------------- drawing helpers ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSleigh(ctx, x, y, t, airborne) {
    // (x, y) = top-left of a ~62×38 box
    const bob = airborne ? 0 : Math.sin(t * 18) * 0.8;
    ctx.save();
    ctx.translate(x, y + bob);
    // sack
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath(); ctx.arc(14, 14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ade9a'; ctx.fillRect(7, 3, 6, 6);
    ctx.fillStyle = '#ffc857'; ctx.fillRect(14, 2, 5, 7);
    // santa body
    ctx.fillStyle = '#d7263d';
    ctx.beginPath(); ctx.arc(34, 15, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d1d1d'; ctx.fillRect(26, 16, 16, 3);
    ctx.fillStyle = '#ffc857'; ctx.fillRect(32, 15.5, 4, 4);
    // arm holding reins
    ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(40, 12); ctx.lineTo(49, 17); ctx.stroke();
    // head, beard, hat
    ctx.fillStyle = '#f2c6a0';
    ctx.beginPath(); ctx.arc(37, 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(32, 3); ctx.quadraticCurveTo(37, 13, 42, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d7263d';
    ctx.beginPath(); ctx.moveTo(31, 0); ctx.quadraticCurveTo(36, -10, 45, -6); ctx.lineTo(42, -1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(45.5, -6, 2.2, 0, Math.PI * 2); ctx.fill();
    roundRect(ctx, 30.5, -2, 12, 3, 1.5); ctx.fill();
    // sleigh body
    ctx.fillStyle = '#c62f3e';
    ctx.beginPath();
    ctx.moveTo(2, 30); ctx.quadraticCurveTo(0, 18, 10, 19);
    ctx.lineTo(52, 19); ctx.quadraticCurveTo(57, 19, 56, 24);
    ctx.lineTo(53, 33); ctx.lineTo(8, 33); ctx.quadraticCurveTo(2, 33, 2, 30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(4, 24); ctx.lineTo(55, 24); ctx.stroke();
    // runners
    ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(12, 33); ctx.lineTo(13, 37); ctx.moveTo(46, 33); ctx.lineTo(45, 37); ctx.stroke();
    ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-3, 34); ctx.quadraticCurveTo(-2, 38, 5, 38); ctx.lineTo(56, 38);
    ctx.quadraticCurveTo(64, 38, 62, 31); ctx.stroke();
    ctx.restore();
  }

  function drawTree(ctx, o) {
    const { x, w, h } = o;
    const cx = x + w / 2, base = GROUND;
    ctx.fillStyle = '#3a2618'; ctx.fillRect(cx - 3, base - 7, 6, 7);
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const tw = w / 2 * (1 - i * 0.22);
      const top = base - 6 - (h - 6) * ((i + 1) / tiers) - 4;
      const bottom = base - 6 - (h - 6) * (i / tiers) * 0.85;
      ctx.fillStyle = ['#0f3b2c', '#124634', '#155240'][i];
      ctx.beginPath(); ctx.moveTo(cx - tw, bottom); ctx.lineTo(cx, top); ctx.lineTo(cx + tw, bottom); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#eef6fb';
    ctx.beginPath(); ctx.moveTo(cx - w * 0.18, base - h + 10); ctx.lineTo(cx, base - h); ctx.lineTo(cx + w * 0.18, base - h + 10); ctx.closePath(); ctx.fill();
    // ornaments
    const cols = ['#ff5a6e', '#ffc857', '#7cd4ff'];
    o.orn ||= [[-0.22, 0.45], [0.2, 0.6], [-0.05, 0.75], [0.12, 0.3]].map(([dx, dy], i) => ({ dx, dy, c: cols[i % 3] }));
    for (const b of o.orn) {
      ctx.fillStyle = b.c;
      ctx.beginPath(); ctx.arc(cx + b.dx * w, base - h * b.dy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawSnowman(ctx, o) {
    const cx = o.x + o.w / 2, base = GROUND;
    ctx.fillStyle = '#f4f9fd';
    ctx.beginPath(); ctx.arc(cx, base - 10, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, base - 26, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, base - 38, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d2430';
    ctx.fillRect(cx - 5, base - 50, 10, 7); ctx.fillRect(cx - 8, base - 44, 16, 2);
    ctx.beginPath(); ctx.arc(cx - 2, base - 39, 1, 0, 7); ctx.arc(cx + 2, base - 39, 1, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath(); ctx.moveTo(cx, base - 37); ctx.lineTo(cx - 7, base - 36); ctx.lineTo(cx, base - 35.5); ctx.fill();
    ctx.fillStyle = '#ff5a6e'; ctx.fillRect(cx - 7, base - 33, 14, 3);
    ctx.strokeStyle = '#5a3a26'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(cx - 7, base - 27); ctx.lineTo(cx - 16, base - 33); ctx.moveTo(cx + 7, base - 27); ctx.lineTo(cx + 16, base - 34); ctx.stroke();
  }

  function drawGifts(ctx, o) {
    // a little stack of presents
    o.boxes ||= (() => {
      const cols = [['#ff5a6e', '#ffc857'], ['#4ade9a', '#ff5a6e'], ['#7cd4ff', '#fff'], ['#a594ff', '#ffc857']];
      const out = [];
      let x = o.x;
      const n = Math.max(1, Math.round(o.w / 16));
      const bw = o.w / n;
      for (let i = 0; i < n; i++) {
        const h = rand(o.h * 0.55, o.h * 0.75);
        out.push({ x, w: bw - 1, h, c: pick(cols) });
        x += bw;
      }
      if (n > 1) out.push({ x: o.x + o.w * 0.25, w: o.w * 0.5, h: o.h * 0.4, top: true, c: pick(cols) });
      return out;
    })();
    for (const b of o.boxes) {
      const baseY = b.top ? GROUND - Math.max(...o.boxes.filter((q) => !q.top).map((q) => q.h)) : GROUND;
      const y = baseY - b.h;
      ctx.fillStyle = b.c[0]; ctx.fillRect(b.x, y, b.w, b.h);
      ctx.fillStyle = b.c[1];
      ctx.fillRect(b.x + b.w / 2 - 1.5, y, 3, b.h); ctx.fillRect(b.x, y + b.h / 2 - 1.5, b.w, 3);
      ctx.strokeStyle = b.c[1]; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(b.x + b.w / 2 - 3, y - 2, 3, 0, 7); ctx.arc(b.x + b.w / 2 + 3, y - 2, 3, 0, 7); ctx.stroke();
    }
  }

  function drawPresent(ctx, p, t) {
    const y = p.y + Math.sin(t * 4 + p.x * 0.05) * 3;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 200, 87, 0.8)'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffc857'; ctx.fillRect(p.x, y, 16, 14);
    ctx.restore();
    ctx.fillStyle = '#ff5a6e';
    ctx.fillRect(p.x + 6.5, y, 3, 14); ctx.fillRect(p.x, y + 5.5, 16, 3);
    ctx.strokeStyle = '#ff5a6e'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x + 5, y - 2, 2.6, 0, 7); ctx.arc(p.x + 11, y - 2, 2.6, 0, 7); ctx.stroke();
  }

  /* ---------------- game ---------------- */
  function mount(container) {
    const wrap = document.createElement('div');
    wrap.className = 'sr-wrap';
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'application');
    wrap.setAttribute('aria-label', 'Sleigh Run game. Press space or tap to jump.');
    const canvas = document.createElement('canvas');
    canvas.className = 'sr-canvas';
    const overlay = document.createElement('div');
    overlay.className = 'sr-overlay';
    wrap.append(canvas, overlay);
    container.append(wrap);
    const ctx = canvas.getContext('2d');

    let W = 600, scale = 1, dpr = 1;
    let state = 'ready'; // ready | running | over
    let raf = 0, last = 0, time = 0;
    let speed, distance, bonus, best = readBest(), newBest = false;
    let player, obstacles, presents, particles, nextGap, nextPresentAt, flash;
    let holding = false;

    const stars = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random() * 0.55, r: rand(0.4, 1.3), p: rand(0, 6) }));
    const flakes = Array.from({ length: 45 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.6, 1.8), v: rand(18, 45) }));
    const hills = Array.from({ length: 8 }, (_, i) => ({ x: i * 160 + rand(-30, 30), w: rand(160, 260), h: rand(30, 60) }));
    const bgTrees = Array.from({ length: 14 }, (_, i) => ({ x: i * 70 + rand(-20, 20), h: rand(18, 34) }));

    function resize() {
      const cssW = wrap.clientWidth || 600;
      const cssH = Math.round(Math.min(280, Math.max(190, cssW * 0.38)));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      scale = cssH / H;
      W = cssW / scale;
      if (state !== 'running') draw();
    }

    function reset() {
      speed = START_SPEED;
      distance = 0;
      bonus = 0;
      newBest = false;
      flash = 0;
      player = { x: 46, y: GROUND - 38, w: 62, h: 38, vy: 0, onGround: true, hold: 0 };
      obstacles = [];
      presents = [];
      particles = [];
      nextGap = 380;
      nextPresentAt = rand(600, 1100);
    }

    const score = () => Math.floor(distance / 12) + bonus;

    function jump() {
      if (state !== 'running') return start();
      if (player.onGround) {
        player.vy = JUMP_V;
        player.onGround = false;
        player.hold = 0;
        for (let i = 0; i < 8; i++) {
          particles.push({ x: player.x + rand(0, 50), y: GROUND, vx: rand(-80, 20), vy: rand(-120, -40), life: rand(0.3, 0.6), c: '#eef6fb' });
        }
      }
    }

    function start() {
      if (state === 'running') return;
      reset();
      state = 'running';
      overlay.replaceChildren();
      overlay.classList.add('hidden');
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      wrap.focus({ preventScroll: true });
    }

    function gameOver() {
      state = 'over';
      const s = score();
      if (s > best) { best = s; newBest = true; saveBest(best); }
      draw();
      showOverlay();
    }

    function showOverlay() {
      overlay.classList.remove('hidden');
      const btn = document.createElement('button');
      btn.className = 'green';
      btn.type = 'button';
      if (state === 'ready') {
        overlay.innerHTML = `<div class="sr-title">🛷 Sleigh Run</div>
          <p>Help Santa dodge trees, snowmen and gift piles.<br>Grab floating presents for <b>+25</b>!</p>`;
        btn.textContent = '▶ Play';
      } else {
        overlay.innerHTML = `<div class="sr-title">${newBest ? '🏆 New best!' : '💥 Crash!'}</div>
          <div class="sr-score">${score()}</div>
          <p>Best: <b>${best}</b></p>`;
        btn.textContent = '↻ Play again';
      }
      btn.addEventListener('click', (e) => { e.stopPropagation(); start(); });
      const hint = document.createElement('p');
      hint.className = 'sr-hint';
      hint.textContent = state === 'ready' ? 'Space / ↑ / tap to jump · hold to jump higher' : 'Press Enter or Space to restart';
      overlay.append(btn, hint);
    }

    function spawnObstacle() {
      const s = score();
      const types = ['tree', 'tree', 'snowman', 'gifts'];
      if (s > 150) types.push('bigtree', 'wide');
      const t = pick(types);
      let o;
      if (t === 'tree') o = { type: 'tree', w: rand(20, 26), h: rand(34, 44) };
      else if (t === 'bigtree') o = { type: 'tree', w: 30, h: rand(50, 58) };
      else if (t === 'snowman') o = { type: 'snowman', w: 24, h: 50 };
      else if (t === 'gifts') o = { type: 'gifts', w: rand(18, 34), h: rand(22, 30) };
      else o = { type: 'gifts', w: rand(44, 56), h: rand(22, 28) };
      o.x = W + 10;
      obstacles.push(o);
      // gap scales with speed so jumps stay possible
      nextGap = speed * rand(0.75, 1.35) + rand(80, 220);
    }

    function hit(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function update(dt) {
      time += dt;
      speed = Math.min(MAX_SPEED, speed + dt * 9);
      const dx = speed * dt;
      distance += dx;

      // player physics
      let g = GRAVITY;
      if (holding && player.vy < 0 && player.hold < MAX_HOLD) { g *= HOLD_GRAVITY; player.hold += dt; }
      player.vy += g * dt;
      player.y += player.vy * dt;
      if (player.y >= GROUND - player.h) {
        if (!player.onGround) {
          for (let i = 0; i < 5; i++) particles.push({ x: player.x + rand(0, 55), y: GROUND, vx: rand(-60, 60), vy: rand(-80, -20), life: rand(0.2, 0.4), c: '#eef6fb' });
        }
        player.y = GROUND - player.h; player.vy = 0; player.onGround = true;
      }
      // sparkle trail
      if (Math.random() < 0.6) particles.push({ x: player.x - 2, y: player.y + 34, vx: -speed * 0.4, vy: rand(-20, 20), life: rand(0.25, 0.5), c: '#ffc857' });

      // obstacles
      nextGap -= dx;
      if (nextGap <= 0) spawnObstacle();
      for (const o of obstacles) {
        o.x -= dx;
        if (o.boxes) for (const b of o.boxes) b.x -= dx;
      }
      obstacles = obstacles.filter((o) => o.x + o.w > -20);

      // presents
      nextPresentAt -= dx;
      if (nextPresentAt <= 0) {
        presents.push({ x: W + 10, y: GROUND - rand(78, 118) });
        nextPresentAt = rand(700, 1500);
      }
      for (const p of presents) p.x -= dx;
      presents = presents.filter((p) => p.x > -20 && !p.taken);

      // collisions (hitboxes a bit smaller than the art, to feel fair)
      const pb = { x: player.x + 6, y: player.y + 8, w: player.w - 12, h: player.h - 10 };
      for (const o of obstacles) {
        const ob = { x: o.x + 3, y: GROUND - o.h + 4, w: o.w - 6, h: o.h - 4 };
        if (hit(pb, ob)) return gameOver();
      }
      for (const p of presents) {
        if (hit({ x: player.x, y: player.y - 6, w: player.w, h: player.h + 6 }, { x: p.x, y: p.y, w: 16, h: 14 })) {
          p.taken = true;
          bonus += 25;
          flash = 0.6;
          for (let i = 0; i < 14; i++) particles.push({ x: p.x + 8, y: p.y + 7, vx: rand(-140, 140), vy: rand(-140, 80), life: rand(0.4, 0.8), c: pick(['#ffc857', '#ff5a6e', '#4ade9a']) });
        }
      }
      if (flash > 0) flash -= dt;

      for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 300 * dt; pt.life -= dt; }
      particles = particles.filter((pt) => pt.life > 0);
    }

    function draw() {
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#071624'); sky.addColorStop(0.7, '#13314a'); sky.addColorStop(1, '#1b3d57');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      for (const s of stars) {
        ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(time * 1.5 + s.p));
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // moon
      ctx.save();
      ctx.shadowColor = 'rgba(255,248,220,0.6)'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#f6f0d4';
      ctx.beginPath(); ctx.arc(W - Math.min(170, W * 0.4), 44, 16, 0, 7); ctx.fill();
      ctx.restore();

      // parallax hills & trees
      const off1 = (distance * 0.15) % 1280;
      ctx.fillStyle = '#1d3d57';
      for (const h of hills) {
        for (const k of [0, 1280]) {
          const x = ((h.x - off1 + k) % 1280 + 1280) % 1280 - 160;
          ctx.beginPath(); ctx.ellipse(x + h.w / 2, GROUND, h.w / 2, h.h, 0, Math.PI, 0); ctx.fill();
        }
      }
      const off2 = (distance * 0.35) % 980;
      ctx.fillStyle = '#122c40';
      for (const t of bgTrees) {
        const x = ((t.x - off2) % 980 + 980) % 980 - 20;
        ctx.beginPath(); ctx.moveTo(x - t.h * 0.3, GROUND); ctx.lineTo(x, GROUND - t.h); ctx.lineTo(x + t.h * 0.3, GROUND); ctx.fill();
      }

      // ground
      const gg = ctx.createLinearGradient(0, GROUND, 0, H);
      gg.addColorStop(0, '#e6f2fa'); gg.addColorStop(1, '#a9c6db');
      ctx.fillStyle = gg; ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = 'rgba(120,160,190,0.45)';
      const off3 = distance % 60;
      for (let x = -off3; x < W; x += 60) ctx.fillRect(x, GROUND + 12, 18, 1.5);
      for (let x = -((distance * 1.0 + 30) % 90); x < W; x += 90) ctx.fillRect(x, GROUND + 24, 10, 1.5);

      // obstacles & presents
      for (const o of obstacles) {
        if (o.type === 'tree') drawTree(ctx, o);
        else if (o.type === 'snowman') drawSnowman(ctx, o);
        else drawGifts(ctx, o);
      }
      for (const p of presents) drawPresent(ctx, p, time);

      // particles
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2));
        ctx.fillStyle = pt.c;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.6, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // player
      if (player) {
        ctx.fillStyle = 'rgba(30,60,90,0.25)';
        const shadowW = 30 * (1 - Math.min(0.6, (GROUND - player.h - player.y) / 160));
        ctx.beginPath(); ctx.ellipse(player.x + 30, GROUND + 2, shadowW, 3, 0, 0, 7); ctx.fill();
        drawSleigh(ctx, player.x, player.y, time, !player.onGround);
      } else {
        drawSleigh(ctx, 46, GROUND - 38, 0, false);
      }

      // falling snow
      ctx.fillStyle = 'rgba(240,248,255,0.8)';
      for (const f of flakes) {
        const y = ((f.y * H + time * f.v) % H);
        const x = ((f.x * W - distance * 0.05 + Math.sin(time + f.y * 10) * 6) % W + W) % W;
        ctx.beginPath(); ctx.arc(x, y, f.r, 0, 7); ctx.fill();
      }

      // HUD
      if (state !== 'ready') {
        ctx.font = '600 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(195,214,226,0.75)';
        ctx.fillText(`BEST ${String(best).padStart(5, '0')}`, W - 14, 22);
        ctx.fillStyle = flash > 0 ? '#ffc857' : '#eef6fb';
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillText(String(score()).padStart(5, '0'), W - 14, 42);
        if (flash > 0) {
          ctx.font = '700 13px "Space Grotesk", sans-serif';
          ctx.fillStyle = `rgba(255,200,87,${Math.min(1, flash * 2)})`;
          ctx.fillText('+25 🎁', W - 14, 60);
        }
        ctx.textAlign = 'left';
      }
    }

    function loop(now) {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (state === 'running') {
        update(dt);
        draw();
        if (state === 'running') raf = requestAnimationFrame(loop);
      }
    }

    /* ---------- input ---------- */
    const JUMP_KEYS = new Set([' ', 'Spacebar', 'ArrowUp', 'w', 'W']);
    function typing() {
      const el = document.activeElement;
      return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
    }
    function inView() {
      const r = wrap.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    }
    function onKeyDown(e) {
      if (typing() || document.querySelector('dialog[open]') || !inView()) return;
      if (JUMP_KEYS.has(e.key)) {
        e.preventDefault();
        if (!e.repeat) { holding = true; jump(); }
      } else if ((e.key === 'Enter' || e.key === 'r' || e.key === 'R') && state === 'over') {
        e.preventDefault();
        start();
      }
    }
    function onKeyUp(e) { if (JUMP_KEYS.has(e.key)) holding = false; }
    function onPointerDown(e) {
      if (e.target.closest('button')) return;
      e.preventDefault();
      holding = true;
      jump();
    }
    const onPointerUp = () => { holding = false; };
    function onVisibility() {
      if (document.hidden && state === 'running') {
        // pause: stop the loop and resume cleanly when visible
        cancelAnimationFrame(raf);
      } else if (!document.hidden && state === 'running') {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    }

    addEventListener('keydown', onKeyDown);
    addEventListener('keyup', onKeyUp);
    wrap.addEventListener('pointerdown', onPointerDown);
    addEventListener('pointerup', onPointerUp);
    document.addEventListener('visibilitychange', onVisibility);
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    reset();
    player = null; // draw idle sleigh on the ready screen
    resize();
    showOverlay();

    return {
      destroy() {
        cancelAnimationFrame(raf);
        state = 'destroyed';
        removeEventListener('keydown', onKeyDown);
        removeEventListener('keyup', onKeyUp);
        removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('visibilitychange', onVisibility);
        ro.disconnect();
        wrap.remove();
      },
    };
  }

  return { mount };
})();
