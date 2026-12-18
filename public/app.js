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

/* ---------------- avatars & names ---------------- */
const AVATAR_MAP = Object.fromEntries((typeof AVATARS !== 'undefined' ? AVATARS : []).map((a) => [a.id, a]));
const INITIAL_GRADIENTS = [
  ['#ff5a6e', '#ffb36b'], ['#4ade9a', '#22b8cf'], ['#ffc857', '#ff6b9d'], ['#7cd4ff', '#a594ff'],
  ['#a594ff', '#ff6bcb'], ['#5eead4', '#4ade9a'], ['#ff9f68', '#ff5a6e'], ['#93c5fd', '#5eead4'],
];

function nameHash(name) {
  let h = 0;
  for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/**
 * Avatar bubble. Uses the user's chosen avatar, else the capitalised first letter
 * of their first name on a gradient picked from the name. size: '' | 'sm' | 'lg' | 'xl'
 */
function avatar(name, avatarId, size = '') {
  const a = AVATAR_MAP[avatarId];
  const cls = `avatar ${size}`.trim();
  if (a) {
    return el('span', { class: `${cls} av-emoji`, style: `--a1:${a.colors[0]};--a2:${a.colors[1]}`, 'aria-hidden': 'true' },
      el('span', { class: 'av-glyph' }, a.emoji));
  }
  const first = String(name || '').trim().split(/\s+/)[0] || '?';
  const [c1, c2] = INITIAL_GRADIENTS[nameHash(name) % INITIAL_GRADIENTS.length];
  return el('span', { class: `${cls} av-initial`, style: `--a1:${c1};--a2:${c2}`, 'aria-hidden': 'true' },
    first[0].toUpperCase());
}

/** Avatar + name in the hand-drawn font. */
function who(name, avatarId, size = '') {
  return el('span', { class: `who ${size}`.trim() }, avatar(name, avatarId, size), el('span', { class: 'hand' }, name));
}

/** Popup grid to pick one person. Resolves with an id, '' to clear, or null if cancelled. */
function pickPerson({ title, subtitle, people, selected, taken = new Set() }) {
  return new Promise((resolve) => {
    let done = false;
    const tiles = people.map((p) => {
      const isTaken = taken.has(p.id) && p.id !== selected;
      const t = el('button', {
        type: 'button',
        class: `person-tile${p.id === selected ? ' selected' : ''}${isTaken ? ' taken' : ''}`,
        disabled: isTaken,
        'aria-pressed': String(p.id === selected),
      }, avatar(p.name, p.avatar, 'lg'), el('span', { class: 'hand' }, p.name), isTaken ? el('span', { class: 'tag' }, 'picked') : null);
      t.addEventListener('click', () => finish(p.id));
      return t;
    });
    const clear = selected ? el('button', { type: 'button', class: 'ghost' }, 'Clear') : null;
    clear?.addEventListener('click', () => finish(''));
    const cancel = el('button', { type: 'button', class: 'ghost' }, 'Cancel');
    cancel.addEventListener('click', () => finish(null));
    const dialog = el('dialog', { class: 'modal wide' },
      el('div', { class: 'modal-body' },
        el('h3', {}, title),
        subtitle ? el('p', { class: 'msg' }, subtitle) : null,
        el('div', { class: 'person-grid' }, tiles)),
      el('div', { class: 'modal-actions' }, clear, el('span', { class: 'spacer' }), cancel));
    document.body.append(dialog);
    function finish(value) {
      if (done) return;
      done = true;
      if (dialog.open) dialog.close();
      dialog.classList.add('closing');
      setTimeout(() => dialog.remove(), 180);
      resolve(value);
    }
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); finish(null); });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) finish(null); });
    dialog.showModal();
    (dialog.querySelector('.person-tile.selected') || dialog.querySelector('.person-tile:not([disabled])') || cancel).focus();
  });
}

/**
 * Giver → receiver form rows with avatar pickers. Each person gives once, receives once,
 * never to themselves. Returns { node, rows, values(), missing(), filled() }.
 */
function matchForm(people, initial = {}, { onChange, verb = 'gives a gift to' } = {}) {
  const value = { ...initial };
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const rows = [];
  const buttons = [];

  function paint(i) {
    const giver = people[i];
    const r = byId[value[giver.id]];
    buttons[i].replaceChildren(
      r ? who(r.name, r.avatar) : el('span', { class: 'placeholder' }, 'Pick someone…'),
      el('span', { class: 'chev' }, '▾'));
    buttons[i].classList.toggle('empty', !r);
    rows[i].classList.toggle('done', Boolean(r));
  }

  people.forEach((giver, i) => {
    const btn = el('button', { type: 'button', class: 'picker', 'aria-label': `${giver.name} ${verb}`, 'data-giver': giver.id });
    btn.addEventListener('click', async () => {
      const taken = new Set(Object.entries(value).filter(([g, r]) => g !== giver.id && r).map(([, r]) => r));
      const choice = await pickPerson({
        title: `${giver.name.split(' ')[0]} ${verb}…`,
        people: people.filter((p) => p.id !== giver.id),
        selected: value[giver.id],
        taken,
      });
      if (choice === null) return;
      if (choice) value[giver.id] = choice; else delete value[giver.id];
      paint(i);
      onChange?.();
      btn.focus();
    });
    buttons.push(btn);
    rows.push(el('div', { class: 'match-row' },
      el('span', { class: 'giver' }, who(giver.name, giver.avatar)),
      el('span', { class: 'arrow' }, '🎁→'),
      btn));
    paint(i);
  });

  return {
    node: el('div', { class: 'match-list' }, rows),
    rows,
    values: () => people.map((g) => ({ giver: g.id, receiver: value[g.id] || '' })),
    filled: () => people.filter((g) => value[g.id]).length,
    missing: () => rows.find((_, i) => !value[people[i].id]),
  };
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
        if (f.type === 'avatar') {
          const picked = el('input', { type: 'hidden', name: f.name, value: f.value ?? '' });
          inputs[f.name] = picked;
          const nameOf = () => (f.nameFrom && inputs[f.nameFrom]?.value) || f.previewName || '?';
          const tiles = [];
          const select = (tile) => {
            for (const t of tiles) t.setAttribute('aria-checked', String(t === tile));
            picked.value = tile.dataset.id;
          };
          const none = el('button', { type: 'button', class: 'av-option', role: 'radio', 'data-id': '', title: 'No avatar: first letter of their name' });
          const paintNone = () => none.replaceChildren(avatar(nameOf(), null, 'lg'));
          paintNone();
          tiles.push(none);
          for (const a of (typeof AVATARS !== 'undefined' ? AVATARS : [])) {
            tiles.push(el('button', { type: 'button', class: 'av-option', role: 'radio', 'data-id': a.id, title: a.label, 'aria-label': a.label },
              avatar('', a.id, 'lg')));
          }
          for (const t of tiles) {
            t.setAttribute('aria-checked', String(t.dataset.id === (f.value ?? '')));
            t.addEventListener('click', () => select(t));
          }
          // keep the "initials" tile in sync with the name being typed
          queueMicrotask(() => inputs[f.nameFrom]?.addEventListener('input', paintNone));
          control = el('div', {}, picked, el('div', { class: 'av-grid', role: 'radiogroup', 'aria-label': f.label }, tiles));
          return [el('label', {}, f.label), control];
        }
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

      const wide = (opts.fields || []).some((f) => f.type === 'avatar');
      const dialog = el('dialog', { class: `modal${wide ? ' wide' : ''}` }, form);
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

      const fail = (msg) => {
        error.textContent = msg;
        form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      };
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const values = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, v.value]));
        const problem = opts.validate?.(values);
        if (problem) return fail(problem);
        // optional async action: keep the dialog open and show the error if it fails
        if (opts.onSubmit) {
          error.textContent = '';
          try {
            await withLoading(okBtn, () => opts.onSubmit(values));
          } catch (err) {
            return fail(err.message || 'Something went wrong');
          }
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
  const header = el('header', { class: 'topbar' },
    el('div', { class: 'topbar-inner' },
      el('a', { class: 'brand', href: '/' }, el('span', { class: 'brand-mark' }, '🎁'), el('span', { class: 'brand-text' }, 'Secret Santa Guess')),
      el('div', { class: 'row' }, ...right)));
  if (typeof christmasLights === 'function') header.append(christmasLights());
  return header;
}
