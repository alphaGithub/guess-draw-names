// Shared helpers for all pages: API, DOM builder, dialogs, toasts, snow, confetti.

async function api(path, options = {}) {
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function requireLogin(role) {
  try {
    const me = await api('/api/auth/me');
    if (me.role !== role) {
      location.href = me.role === 'admin' ? '/admin.html' : '/dashboard.html';
      return null;
    }
    return me;
  } catch {
    location.href = '/';
    return null;
  }
}

async function logout() {
  const ok = await UI.confirm({ title: 'Log out?', message: 'You can log back in any time.', confirmText: 'Log out', icon: '👋' });
  if (!ok) return;
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  location.href = '/';
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

const STATUS_LABEL = { setup: 'Not started', open: 'Open', closed: 'Closed', published: 'Results out' };
function statusPill(status) {
  return el('span', { class: `pill ${status}` }, STATUS_LABEL[status] || status);
}

const AVATAR_COLORS = ['#ff5a6e', '#4ade9a', '#ffc857', '#7cd4ff', '#a594ff', '#ff9f68'];
function avatar(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return el('span', { class: 'avatar', style: `background:${AVATAR_COLORS[h % AVATAR_COLORS.length]}` }, initials || '?');
}
function who(name) {
  return el('span', { class: 'who' }, avatar(name), name);
}

/** Puts a button into a loading state while `fn` runs. */
async function withLoading(button, fn) {
  button.classList.add('loading');
  button.disabled = true;
  try {
    return await fn();
  } finally {
    button.classList.remove('loading');
    button.disabled = false;
  }
}

function passwordInput(attrs = {}) {
  const input = el('input', { type: 'password', ...attrs });
  const peek = el('button', { type: 'button', class: 'peek', 'aria-label': 'Show password' }, 'Show');
  peek.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    peek.textContent = show ? 'Hide' : 'Show';
    input.focus();
  });
  return { input, wrap: el('div', { class: 'input-wrap' }, input, peek) };
}

/* ---------------- dialogs & toasts ---------------- */
const UI = (() => {
  function closeDialog(dialog) {
    dialog.classList.add('closing');
    setTimeout(() => dialog.remove(), 180);
  }

  /**
   * Generic modal. Resolves with the confirm value, or null when cancelled.
   * opts: title, message, icon, tone ('danger'|'success'), fields, confirmText, cancelText, validate
   */
  function open(opts) {
    return new Promise((resolve) => {
      const inputs = {};
      const fieldNodes = (opts.fields || []).map((f, i) => {
        const id = `dlg-${f.name}-${Date.now()}`;
        const attrs = { id, name: f.name, placeholder: f.placeholder || '', autocomplete: f.autocomplete || 'off', value: f.value ?? '' };
        let control;
        if (f.type === 'password') {
          const p = passwordInput(attrs);
          inputs[f.name] = p.input;
          control = p.wrap;
        } else {
          control = inputs[f.name] = el('input', { type: f.type || 'text', ...attrs });
        }
        if (i === 0) control.dataset.first = '1';
        return [el('label', { for: id }, f.label), control];
      });
      const error = el('p', { class: 'field-error', role: 'alert' });
      const cancelBtn = opts.cancelText === false ? null
        : el('button', { type: 'button', class: 'ghost', value: 'cancel' }, opts.cancelText || 'Cancel');
      const okBtn = el('button', { type: 'submit', class: opts.tone === 'danger' ? '' : 'green' }, opts.confirmText || 'OK');

      const form = el('form', { method: 'dialog' },
        el('div', { class: 'modal-body' },
          opts.icon && el('div', { class: `modal-icon ${opts.tone || ''}` }, opts.icon),
          el('h3', {}, opts.title),
          opts.message && el('p', { class: 'msg' }, opts.message),
          fieldNodes,
          opts.fields?.length ? error : null),
        el('div', { class: 'modal-actions' }, cancelBtn, okBtn));

      const dialog = el('dialog', { class: 'modal', 'aria-labelledby': 'x' }, form);
      document.body.append(dialog);

      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        if (dialog.open) dialog.close();
        closeDialog(dialog);
        resolve(value);
      };

      cancelBtn?.addEventListener('click', () => finish(null));
      dialog.addEventListener('cancel', (e) => { e.preventDefault(); finish(null); });
      dialog.addEventListener('click', (e) => { if (e.target === dialog) finish(null); }); // backdrop click

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const values = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, v.value]));
        const problem = opts.validate?.(values);
        if (problem) {
          error.textContent = problem;
          form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
          return;
        }
        finish(opts.fields ? values : true);
      });

      dialog.showModal();
      (Object.values(inputs)[0] || okBtn).focus();
    });
  }

  const alert = (opts) => open({ cancelText: false, confirmText: 'Got it', ...opts });
  const confirm = (opts) => open(opts).then(Boolean);
  const prompt = (opts) => open(opts);

  let stack;
  const ICONS = { success: '✓', error: '!', info: 'i' };
  function toast(message, type = 'info', life = 4000) {
    if (!stack) {
      stack = el('div', { class: 'toasts', 'aria-live': 'polite' });
      document.body.append(stack);
    }
    const close = el('button', { class: 't-close', 'aria-label': 'Dismiss' }, '×');
    const node = el('div', { class: `toast ${type}`, role: type === 'error' ? 'alert' : 'status', style: `--life:${life}ms` },
      el('span', { class: 't-icon' }, ICONS[type] || 'i'),
      el('span', { class: 't-text' }, message),
      close);
    const remove = () => { node.classList.add('out'); setTimeout(() => node.remove(), 250); };
    close.addEventListener('click', remove);
    const timer = setTimeout(remove, life);
    node.addEventListener('mouseenter', () => clearTimeout(timer), { once: true });
    stack.append(node);
  }

  return {
    alert, confirm, prompt, toast,
    success: (m) => toast(m, 'success'),
    error: (m) => toast(m, 'error', 6000),
    info: (m) => toast(m, 'info'),
  };
})();

/* ---------------- ambience: snow ---------------- */
(function snow() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = el('canvas', { id: 'snow', 'aria-hidden': 'true' });
  document.addEventListener('DOMContentLoaded', () => document.body.prepend(el('div', { class: 'ambient' }), canvas));
  const ctx = canvas.getContext('2d');
  let w, h, flakes;
  const resize = () => {
    w = canvas.width = innerWidth * devicePixelRatio;
    h = canvas.height = innerHeight * devicePixelRatio;
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    const count = Math.min(90, Math.round(innerWidth / 14));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: (Math.random() * 1.8 + 0.6) * devicePixelRatio,
      vy: (Math.random() * 0.5 + 0.25) * devicePixelRatio,
      drift: Math.random() * Math.PI * 2,
      a: Math.random() * 0.5 + 0.25,
    }));
  };
  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.vy;
      f.drift += 0.01;
      f.x += Math.sin(f.drift) * 0.3 * devicePixelRatio;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(235, 246, 255, ${f.a})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(tick);
})();

/* ---------------- confetti burst ---------------- */
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = el('canvas', { style: 'position:fixed;inset:0;pointer-events:none;z-index:999' });
  document.body.append(c);
  const ctx = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const colors = ['#ff5a6e', '#4ade9a', '#ffc857', '#7cd4ff', '#ffffff'];
  const bits = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2, y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14, vy: Math.random() * -12 - 4,
    s: Math.random() * 6 + 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  let frame = 0;
  (function draw() {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const b of bits) {
      b.vy += 0.3; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.rot += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      ctx.fillStyle = b.color; ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
      ctx.restore();
    }
    if (++frame < 180) requestAnimationFrame(draw); else c.remove();
  })();
}

/** Animates a number from 0 to `to` inside `node`. */
function countUp(node, to, suffix = '') {
  const start = performance.now();
  const dur = 900;
  (function step(now) {
    const t = Math.min(1, (now - start) / dur);
    node.textContent = Math.round(to * (1 - Math.pow(1 - t, 3))) + suffix;
    if (t < 1) requestAnimationFrame(step);
  })(start);
}

/** Shared page chrome: top bar with brand + right-side content. */
function topbar(...right) {
  return el('header', { class: 'topbar' },
    el('div', { class: 'topbar-inner' },
      el('a', { class: 'brand', href: '/' }, el('span', { class: 'brand-mark' }, '🎁'), el('span', { class: 'brand-text' }, 'Secret Santa Guess')),
      el('div', { class: 'row' }, ...right)));
}
