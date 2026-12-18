// Animated Christmas night scene that sits behind all page content.
// Layers (back → front): sky + aurora + stars + moon → sleigh / shooting stars / gifts
// → hills with trees, cottage, snowman → snow canvas.
(function scene() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth < 640;
  const rand = (a, b) => a + Math.random() * (b - a);
  const NS = 'http://www.w3.org/2000/svg';

  const root = document.createElement('div');
  root.className = 'scene';
  root.setAttribute('aria-hidden', 'true');

  /* ---------- sky ---------- */
  root.innerHTML = `
    <div class="sky"></div>
    <div class="aurora a1"></div><div class="aurora a2"></div>
    <svg class="stars" preserveAspectRatio="none"></svg>
    <div class="moon"><span></span><span></span><span></span></div>
    <div class="fx"></div>
    ${hillsSVG()}
    <canvas class="snowfall"></canvas>`;

  const stars = root.querySelector('.stars');
  const starCount = small ? 45 : 90;
  for (let i = 0; i < starCount; i++) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', `${rand(0, 100)}%`);
    c.setAttribute('cy', `${Math.pow(Math.random(), 1.6) * 65}%`);
    c.setAttribute('r', rand(0.5, 1.6).toFixed(2));
    c.style.animationDelay = `${rand(0, 5).toFixed(2)}s`;
    c.style.animationDuration = `${rand(2.5, 5).toFixed(2)}s`;
    stars.append(c);
  }

  /* ---------- hills, trees, cottage, snowman ---------- */
  function pine(x, y, s, lights) {
    // s = scale. Three stacked tiers with snow caps.
    const t = (w, top, h) => `M${x - w * s} ${y - top * s + h * s} L${x} ${y - top * s} L${x + w * s} ${y - top * s + h * s} Z`;
    let bulbs = '';
    if (lights) {
      const colors = ['#ff5a6e', '#ffc857', '#4ade9a', '#7cd4ff'];
      [[-10, 18], [8, 26], [-4, 36], [12, 44], [-14, 50], [2, 56]].forEach(([dx, dy], i) => {
        bulbs += `<circle class="bulb" cx="${x + dx * s}" cy="${y - 66 * s + dy * s}" r="${2.2 * s}" fill="${colors[i % 4]}" style="animation-delay:${(i * 0.37).toFixed(2)}s"/>`;
      });
    }
    return `<g>
      <rect x="${x - 3 * s}" y="${y - 6 * s}" width="${6 * s}" height="${8 * s}" fill="#3a2618"/>
      <path d="${t(26, 30, 26)}" fill="#0f3b2c"/>
      <path d="${t(21, 48, 22)}" fill="#124634"/>
      <path d="${t(15, 66, 20)}" fill="#155240"/>
      <path d="M${x - 9 * s} ${y - 58 * s} L${x} ${y - 66 * s} L${x + 9 * s} ${y - 58 * s} Q${x} ${y - 61 * s} ${x - 9 * s} ${y - 58 * s}Z" fill="#e9f4fb"/>
      <path d="M${x - 14 * s} ${y - 36 * s} Q${x} ${y - 42 * s} ${x + 14 * s} ${y - 36 * s} L${x + 10 * s} ${y - 40 * s} L${x} ${y - 48 * s} L${x - 10 * s} ${y - 40 * s}Z" fill="#e9f4fb" opacity=".85"/>
      ${bulbs}
      ${lights ? `<path class="star-top" d="M${x} ${y - 74 * s} l${2 * s} ${5 * s} ${5 * s} 0 -${4 * s} ${3 * s} ${1.5 * s} ${5 * s} -${4.5 * s} -${3 * s} -${4.5 * s} ${3 * s} ${1.5 * s} -${5 * s} -${4 * s} -${3 * s} ${5 * s} 0Z" fill="#ffc857"/>` : ''}
    </g>`;
  }

  function hillsSVG() {
    const pos = small
      ? { cottage: 860, snowman: 500, snowY: 222, deco: [[455, 270, 0.75], [1000, 264, 0.75]], plain: [[600, 234, 0.45], [760, 222, 0.4]] }
      : { cottage: 1040, snowman: 330, snowY: 214, deco: [[70, 278, 1.15], [1320, 268, 1.2]], plain: [[140, 286, 0.8], [1395, 272, 0.85], [560, 236, 0.55], [600, 232, 0.45], [880, 218, 0.5]] };
    const farTrees = [];
    for (let x = 40; x < 1440; x += rand(38, 70)) {
      const y = 168 - 18 * Math.sin(x / 230) + rand(-4, 4);
      farTrees.push(`<path d="M${x - 7} ${y} L${x} ${y - 22} L${x + 7} ${y}Z" fill="#14324a"/>`);
    }
    return `
    <svg class="hills" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="gFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#284c69"/><stop offset="1" stop-color="#173149"/></linearGradient>
        <linearGradient id="gMid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d86a6"/><stop offset="1" stop-color="#2d5373"/></linearGradient>
        <linearGradient id="gNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f2fa"/><stop offset="1" stop-color="#a9c6db"/></linearGradient>
        <radialGradient id="gWin"><stop offset="0" stop-color="#ffe7a3"/><stop offset="1" stop-color="#ffb347"/></radialGradient>
        <radialGradient id="gGlow"><stop offset="0" stop-color="rgba(255,200,87,.45)"/><stop offset="1" stop-color="rgba(255,200,87,0)"/></radialGradient>
      </defs>
      <path d="M0 175 C 200 130 420 165 640 145 C 880 120 1120 170 1440 135 L1440 320 L0 320Z" fill="url(#gFar)"/>
      ${farTrees.join('')}
      <path d="M0 238 C 280 190 520 232 780 206 C 1020 182 1240 222 1440 198 L1440 320 L0 320Z" fill="url(#gMid)"/>

      <!-- cottage -->
      <g transform="translate(${pos.cottage} ${small ? 176 : 168})">
        <circle cx="34" cy="30" r="70" fill="url(#gGlow)"/>
        <rect x="0" y="12" width="68" height="40" fill="#5a3a26"/>
        <rect x="46" y="-14" width="10" height="22" fill="#4a2f1f"/>
        <rect x="44" y="-17" width="14" height="5" rx="2" fill="#e9f4fb"/>
        <path d="M-8 14 L34 -14 L76 14 Z" fill="#7a2d2d"/>
        <path d="M-10 15 L34 -16 L78 15 L72 17 L34 -9 L-4 17Z" fill="#eef6fb"/>
        <rect class="win" x="8" y="22" width="14" height="12" rx="1.5" fill="url(#gWin)"/>
        <rect class="win w2" x="46" y="22" width="14" height="12" rx="1.5" fill="url(#gWin)"/>
        <rect x="27" y="30" width="13" height="22" rx="1.5" fill="#3b2416"/>
        <circle cx="37" cy="42" r="1.2" fill="#ffc857"/>
        <circle cx="33.5" cy="24" r="5" fill="none" stroke="#2f7d4f" stroke-width="2.5"/>
        <circle cx="33.5" cy="19.5" r="1.6" fill="#ff5a6e"/>
        <g class="smoke"><circle cx="51" cy="-20" r="4"/><circle cx="51" cy="-20" r="4"/><circle cx="51" cy="-20" r="4"/></g>
      </g>

      <!-- snowman -->
      <g transform="translate(${pos.snowman} ${pos.snowY})" class="snowman">
        <ellipse cx="0" cy="18" rx="17" ry="4" fill="#2d5373" opacity=".5"/>
        <circle cx="0" cy="6" r="14" fill="#f4f9fd"/>
        <circle cx="0" cy="-14" r="10" fill="#f4f9fd"/>
        <circle cx="0" cy="-30" r="7.5" fill="#f4f9fd"/>
        <rect x="-7" y="-44" width="14" height="9" fill="#1d2430"/>
        <rect x="-10" y="-36" width="20" height="2.5" fill="#1d2430"/>
        <path d="M-7 -24 Q0 -20 7 -24 L8 -21 Q0 -17 -8 -21Z" fill="#ff5a6e"/>
        <path d="M4 -22 L6 -12 L9 -12 L7 -22Z" fill="#ff5a6e"/>
        <circle cx="-2.6" cy="-31" r="1.1" fill="#1d2430"/><circle cx="2.6" cy="-31" r="1.1" fill="#1d2430"/>
        <path d="M0 -29 L8 -27.5 L0 -27Z" fill="#ff9f43"/>
        <circle cx="0" cy="-12" r="1.2" fill="#1d2430"/><circle cx="0" cy="-7" r="1.2" fill="#1d2430"/>
        <path d="M-9 -15 L-24 -24 M-20 -22 L-24 -28" stroke="#5a3a26" stroke-width="2" stroke-linecap="round"/>
        <g class="wave"><path d="M9 -15 L22 -26 M19 -23 L24 -21" stroke="#5a3a26" stroke-width="2" stroke-linecap="round"/></g>
      </g>

      <path d="M0 285 C 300 248 640 296 960 268 C 1180 250 1320 276 1440 262 L1440 320 L0 320Z" fill="url(#gNear)"/>
      ${pos.deco.map(([x, y, sc]) => pine(x, y, sc, true)).join('')}
      ${pos.plain.map(([x, y, sc]) => pine(x, y, sc, false)).join('')}
    </svg>`;
  }

  /* ---------- sleigh ---------- */
  function reindeer(x, y, lead, delay) {
    return `<g transform="translate(${x} ${y})"><g class="deer" style="animation-delay:${delay}s">
      <path d="M12 4 L22 13 L27 11 M8 5 L14 16 M-12 4 L-25 9 L-29 7 M-8 5 L-15 15" stroke="#6b4428" stroke-width="3.4" stroke-linecap="round" fill="none"/>
      <ellipse cx="0" cy="0" rx="19" ry="8" fill="#7d5132"/>
      <ellipse cx="2" cy="3" rx="12" ry="4" fill="#a67c58" opacity=".55"/>
      <path d="M12 -4 L22 -17 L27 -14 L19 2Z" fill="#7d5132"/>
      <ellipse cx="28" cy="-17" rx="7.5" ry="4.6" fill="#7d5132" transform="rotate(12 28 -17)"/>
      <path d="M21 -20 L18 -31 M19.5 -26 L14 -29 M24 -21 L26 -32 M25 -27 L30 -30" stroke="#d9b38c" stroke-width="2" stroke-linecap="round"/>
      <circle cx="-19" cy="-3" r="3" fill="#e9d6c3"/>
      <circle cx="29.5" cy="-18.5" r="1" fill="#1b1b1b"/>
      <circle cx="35.5" cy="-15" r="${lead ? 2.8 : 2}" fill="${lead ? '#ff3b4f' : '#3b2416'}" ${lead ? 'class="nose"' : ''}/>
      <path d="M-6 -6 L14 -6" stroke="#ffc857" stroke-width="1.6" opacity=".9"/>
    </g></g>`;
  }

  const sleigh = document.createElement('div');
  sleigh.className = 'sleigh';
  sleigh.innerHTML = `
    <svg viewBox="0 0 330 110" width="330" height="110">
      <path d="M100 58 C 140 52 170 60 210 52 C 240 47 260 56 288 50" stroke="#c9a46a" stroke-width="1.4" fill="none"/>
      ${reindeer(150, 62, false, 0)}${reindeer(215, 56, false, 0.25)}${reindeer(282, 50, true, 0.5)}
      <g class="sled">
        <circle cx="44" cy="40" r="17" fill="#8b5a2b"/>
        <path d="M34 27 Q44 18 54 27" stroke="#6b4423" stroke-width="3" fill="none"/>
        <rect x="36" y="22" width="9" height="9" rx="1" fill="#4ade9a"/><rect x="47" y="20" width="8" height="10" rx="1" fill="#ffc857"/>
        <circle cx="76" cy="40" r="13" fill="#d7263d"/>
        <rect x="64" y="42" width="24" height="4" fill="#1d1d1d"/><rect x="73" y="41.5" width="6" height="5" fill="#ffc857"/>
        <circle cx="80" cy="23" r="7.5" fill="#f2c6a0"/>
        <path d="M73 25 Q80 38 87 25 Q80 29 73 25Z" fill="#fff"/>
        <path d="M72 21 Q80 6 92 12 L88 20Z" fill="#d7263d"/><circle cx="93" cy="12" r="3" fill="#fff"/>
        <rect x="71" y="18.5" width="17" height="4" rx="2" fill="#fff"/>
        <path d="M84 36 L98 46" stroke="#d7263d" stroke-width="5" stroke-linecap="round"/>
        <path d="M18 62 Q16 40 34 42 L100 42 Q108 42 106 52 L102 70 L30 70 Q18 70 18 62Z" fill="#c62f3e"/>
        <path d="M22 50 L104 50" stroke="#ffc857" stroke-width="2.2"/>
        <path d="M30 70 L32 80 M92 70 L90 80" stroke="#c9a46a" stroke-width="2.5"/>
        <path d="M6 76 Q8 82 20 82 L104 82 Q118 82 116 70" stroke="#ffc857" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      </g>
    </svg>`;
  const fx = root.querySelector('.fx');

  /* ---------- snow + sparkles canvas ---------- */
  const canvas = root.querySelector('.snowfall');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, flakes = [], sparks = [];

  function makeFlake(spawnTop) {
    const layer = Math.random();
    const depth = layer < 0.55 ? 0 : layer < 0.88 ? 1 : 2; // far, mid, near
    const size = [rand(0.8, 1.6), rand(1.6, 2.8), rand(3.5, 6)][depth];
    return {
      x: rand(0, W), y: spawnTop ? rand(-40, -5) : rand(0, H),
      r: size * dpr, depth,
      vy: [rand(0.25, 0.5), rand(0.5, 0.9), rand(0.9, 1.5)][depth] * dpr,
      sway: rand(0, Math.PI * 2), swaySpeed: rand(0.005, 0.02),
      rot: rand(0, Math.PI), vr: rand(-0.01, 0.01),
      a: [rand(0.35, 0.6), rand(0.55, 0.8), rand(0.75, 0.95)][depth],
      crystal: depth === 2 || (depth === 1 && Math.random() < 0.35),
    };
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.width = innerWidth * dpr;
    H = canvas.height = innerHeight * dpr;
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    const n = reduced ? 0 : Math.min(small ? 70 : 150, Math.round(innerWidth / (small ? 6 : 9)));
    flakes = Array.from({ length: n }, () => makeFlake(false));
  }

  function drawCrystal(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.strokeStyle = `rgba(240,248,255,${f.a})`;
    ctx.lineWidth = Math.max(1, f.r / 4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i;
      const cx = Math.cos(ang), sy = Math.sin(ang);
      ctx.moveTo(0, 0);
      ctx.lineTo(cx * f.r, sy * f.r);
      // little branches
      const bx = cx * f.r * 0.55, by = sy * f.r * 0.55, b = f.r * 0.3;
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ang + 0.7) * b, by + Math.sin(ang + 0.7) * b);
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ang - 0.7) * b, by + Math.sin(ang - 0.7) * b);
    }
    ctx.stroke();
    ctx.restore();
  }

  let wind = 0;
  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    wind = Math.sin(t / 7000) * 0.6 + Math.sin(t / 2300) * 0.2;

    for (const f of flakes) {
      f.sway += f.swaySpeed;
      f.y += f.vy;
      f.x += (Math.sin(f.sway) * 0.4 + wind * (0.4 + f.depth * 0.4)) * dpr;
      f.rot += f.vr;
      if (f.y > H + 10 || f.x < -20 || f.x > W + 20) Object.assign(f, makeFlake(true), { x: rand(0, W) });
      if (f.crystal) drawCrystal(f);
      else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240,248,255,${f.a})`;
        ctx.fill();
      }
    }

    updateSleigh(t);

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= 0.016;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx; s.y += s.vy; s.vy += 0.01 * dpr;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, ${190 + Math.round(60 * s.life)}, 120, ${s.life})`;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  /* ---------- sleigh flight (JS-driven so we can trail sparkles & drop gifts) ---------- */
  let flight = null;
  function scheduleFlight(delay) {
    setTimeout(() => {
      if (document.hidden) return scheduleFlight(4000);
      const dir = flight?.dir === 1 ? -1 : 1;
      flight = {
        start: performance.now(), dur: small ? 11000 : 16000, dir,
        y: small ? rand(innerHeight * 0.42, innerHeight * 0.6) : rand(innerHeight * 0.08, innerHeight * 0.24),
        dropAt: rand(0.35, 0.65), dropped: false,
      };
      sleigh.style.transform = '';
      sleigh.classList.toggle('flip', dir === -1);
      sleigh.classList.add('flying');
    }, delay);
  }

  function updateSleigh(t) {
    if (!flight) return;
    const p = (t - flight.start) / flight.dur;
    if (p >= 1) {
      sleigh.classList.remove('flying');
      flight = { dir: flight.dir, done: true };
      scheduleFlight(rand(9000, 18000));
      return;
    }
    if (flight.done || p < 0) return;
    const w = 330 * (small ? 0.6 : 0.85);
    const travel = innerWidth + w * 2;
    const x = flight.dir === 1 ? -w + travel * p : innerWidth + w - travel * p - w;
    const y = flight.y + Math.sin(p * Math.PI * 3) * 14 - Math.sin(p * Math.PI) * 30;
    sleigh.style.transform = `translate(${x}px, ${y}px)`;

    // sparkle trail from the sleigh runners
    const rearX = (flight.dir === 1 ? x + 10 : x + w - 10) * dpr;
    const rearY = (y + w * 0.24) * dpr;
    for (let i = 0; i < 2; i++) {
      sparks.push({
        x: rearX + rand(-4, 4) * dpr, y: rearY + rand(-4, 4) * dpr,
        vx: -flight.dir * rand(0.2, 1) * dpr, vy: rand(-0.3, 0.4) * dpr,
        r: rand(1.2, 2.6) * dpr, life: 1,
      });
    }

    if (!flight.dropped && p > flight.dropAt) {
      flight.dropped = true;
      dropGift(x + w * 0.2, y + w * 0.2);
    }
  }

  function dropGift(x, y) {
    const colors = [['#ff5a6e', '#ffc857'], ['#4ade9a', '#ff5a6e'], ['#7cd4ff', '#ffffff'], ['#ffc857', '#c62f3e']];
    const [box, ribbon] = colors[Math.floor(Math.random() * colors.length)];
    const g = document.createElement('div');
    g.className = 'gift-drop';
    g.style.left = `${x}px`;
    g.style.top = `${y}px`;
    g.style.setProperty('--fall', `${innerHeight * 0.8 - y}px`);
    g.innerHTML = `<svg viewBox="0 0 40 60" width="34" height="51">
      <path d="M2 18 Q20 -6 38 18 Z" fill="#f4f9fd" opacity=".95"/>
      <path d="M2 18 Q11 10 20 18 Q29 10 38 18" fill="none" stroke="#c9d9e6" stroke-width="1"/>
      <path d="M3 18 L14 40 M37 18 L26 40 M20 18 L20 40" stroke="#c9d9e6" stroke-width=".8"/>
      <rect x="11" y="40" width="18" height="16" rx="2" fill="${box}"/>
      <rect x="18" y="40" width="4" height="16" fill="${ribbon}"/><rect x="11" y="46" width="18" height="3.5" fill="${ribbon}"/>
      <path d="M20 40 Q14 34 16 40 M20 40 Q26 34 24 40" stroke="${ribbon}" stroke-width="2" fill="none"/>
    </svg>`;
    fx.append(g);
    g.addEventListener('animationend', () => g.remove());
  }

  /* ---------- shooting stars ---------- */
  function shootingStar() {
    if (!document.hidden) {
      const s = document.createElement('div');
      s.className = 'shooting-star';
      s.style.left = `${rand(20, 90)}vw`;
      s.style.top = `${rand(2, 30)}vh`;
      fx.append(s);
      s.addEventListener('animationend', () => s.remove());
    }
    setTimeout(shootingStar, rand(5000, 12000));
  }

  /* ---------- mount ---------- */
  function mount() {
    document.body.prepend(root);
    resize();
    addEventListener('resize', resize);
    if (reduced) return;
    fx.append(sleigh);
    requestAnimationFrame(frame);
    scheduleFlight(2500);
    setTimeout(shootingStar, 3500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

/** A string of twinkling Christmas lights (used under the top bar). */
function christmasLights() {
  const wrap = document.createElement('div');
  wrap.className = 'lights';
  wrap.setAttribute('aria-hidden', 'true');
  const colors = ['#ff5a6e', '#ffc857', '#4ade9a', '#7cd4ff', '#a594ff'];
  const build = () => {
    const n = Math.max(8, Math.round(innerWidth / 52));
    const step = innerWidth / n;
    let wire = `M0 2`;
    let bulbs = '';
    for (let i = 0; i < n; i++) {
      const x0 = i * step, x1 = x0 + step;
      wire += ` Q${x0 + step / 2} 18 ${x1} 2`;
      const bx = x0 + step / 2, by = 10;
      const c = colors[i % colors.length];
      bulbs += `<g class="bl" style="--c:${c};animation-delay:${((i * 0.29) % 2.4).toFixed(2)}s">
        <rect x="${bx - 2.5}" y="${by - 1}" width="5" height="5" rx="1" fill="#2b3a44"/>
        <ellipse cx="${bx}" cy="${by + 10}" rx="4.6" ry="7" fill="${c}"/>
        <ellipse cx="${bx - 1.4}" cy="${by + 7}" rx="1.2" ry="2.2" fill="#fff" opacity=".55"/>
      </g>`;
    }
    wrap.innerHTML = `<svg width="100%" height="30" viewBox="0 0 ${innerWidth} 30" preserveAspectRatio="none">
      <path d="${wire}" stroke="#1d2a33" stroke-width="1.6" fill="none"/>${bulbs}</svg>`;
  };
  build();
  addEventListener('resize', build);
  return wrap;
}
