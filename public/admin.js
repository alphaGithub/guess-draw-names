const view = document.getElementById('view');
let event = null;
let users = [];

/** Runs an admin API call, then reloads; errors become toasts. Returns true on success. */
async function act(fn, successMsg, button) {
  const run = async () => {
    try {
      await fn();
      if (successMsg) UI.success(successMsg);
      await load();
      return true;
    } catch (err) {
      if (err.status === 401) location.href = '/';
      UI.error(err.message);
      return false;
    }
  };
  return button ? withLoading(button, run) : run();
}

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
function validateUser({ name, username, password }, { requirePassword = true } = {}) {
  if (name !== undefined && !name.trim()) return 'Name is required.';
  if (username !== undefined && !USERNAME_RE.test(username.trim().toLowerCase())) {
    return 'Username: 3–32 characters, letters, numbers, . _ -';
  }
  if (password !== undefined && (requirePassword || password) && password.length < 4) {
    return 'Password must be at least 4 characters.';
  }
  return null;
}

async function addUser() {
  const values = await UI.prompt({
    title: 'Add a player', icon: '🧑‍🎄', confirmText: 'Add player',
    fields: [
      { name: 'name', label: 'Name', placeholder: 'e.g. Priya Sharma' },
      { name: 'username', label: 'Username', placeholder: 'e.g. priya' },
      { name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password' },
    ],
    validate: (v) => validateUser(v),
  });
  if (!values) return;
  await act(() => api('/api/admin/users', { method: 'POST', body: values }), `${values.name.trim()} added 🎉`);
}

async function editUser(u) {
  const values = await UI.prompt({
    title: `Edit ${u.name}`, icon: '✏️', confirmText: 'Save',
    message: `Username: ${u.username}. Leave the password empty to keep it.`,
    fields: [
      { name: 'name', label: 'Name', value: u.name },
      { name: 'password', label: 'New password (optional)', type: 'password', autocomplete: 'new-password' },
    ],
    validate: (v) => validateUser(v, { requirePassword: false }),
  });
  if (!values) return;
  const body = { name: values.name };
  if (values.password) body.password = values.password;
  await act(() => api(`/api/admin/users/${u.id}`, { method: 'PATCH', body }), 'Saved');
}

async function deleteUser(u) {
  const ok = await UI.confirm({
    title: `Delete ${u.name}?`, message: 'Their account and any guesses will be removed. This can’t be undone.',
    confirmText: 'Delete', tone: 'danger', icon: '🗑️',
  });
  if (ok) await act(() => api(`/api/admin/users/${u.id}`, { method: 'DELETE' }), `${u.name} deleted`);
}

async function eventAction(kind, button) {
  const dialogs = {
    start: {
      title: 'Start the game?', icon: '🚀', confirmText: 'Start',
      message: `${users.filter((u) => u.enabled).length} enabled players will be locked in and can start guessing.`,
    },
    close: {
      title: 'Close guessing?', icon: '🔒', confirmText: 'Close', tone: 'danger',
      message: 'Nobody can submit after this. Players who haven’t submitted will score 0.',
    },
    reset: {
      title: 'Reset the event?', icon: '♻️', confirmText: 'Reset everything', tone: 'danger',
      message: 'All guesses and the final result will be deleted. Users stay.',
    },
  };
  const msgs = { start: 'Game started! 🎄', close: 'Guessing closed', reset: 'Event reset' };
  if (!(await UI.confirm(dialogs[kind]))) return;
  await act(() => api(`/api/admin/event/${kind}`, { method: 'POST' }), msgs[kind], button);
}

function eventCard() {
  const n = event.participants.length;
  const submitted = users.filter((u) => u.participant && u.submitted).length;
  const enabled = users.filter((u) => u.enabled).length;
  const info = {
    setup: 'Add players, choose who’s in, then start the game.',
    open: 'Players are guessing. Close guessing when everyone’s done.',
    closed: 'Guessing is closed. Enter the real pairs below to publish scores.',
    published: 'Scores are live. Share the leaderboard!',
  }[event.status];

  const buttons = [];
  const btn = (label, kind, cls) => {
    const b = el('button', { class: cls });
    b.textContent = label;
    b.addEventListener('click', () => eventAction(kind, b));
    return b;
  };
  if (event.status === 'setup') buttons.push(btn('🚀 Start game', 'start', 'green'));
  if (event.status === 'open') buttons.push(btn('🔒 Close guessing', 'close', ''));
  if (event.status !== 'setup') buttons.push(btn('Reset event', 'reset', 'danger-ghost'));

  const link = `${location.origin}/leaderboard`;
  const copy = el('button', { class: 'small green' }, 'Copy link');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
      UI.success('Leaderboard link copied');
    } catch {
      UI.info(link);
    }
  });

  const stats = event.status === 'setup'
    ? [['Players enabled', enabled], ['Total users', users.length]]
    : [['Players', n], ['Submitted', `${submitted} / ${n}`], ['Waiting on', n - submitted]];

  return el('section', { class: 'card' },
    el('div', { class: 'row' }, el('span', { class: 'eyebrow' }, 'Event'), el('span', { class: 'spacer' }), statusPill(event.status)),
    el('h2', { style: 'margin-top:8px' }, 'Christmas draw'),
    el('p', { class: 'sub', style: 'margin-bottom:0' }, info),
    el('div', { class: 'stats' }, stats.map(([label, value]) =>
      el('div', { class: 'stat' }, el('div', { class: 'label' }, label), el('div', { class: 'value' }, value)))),
    el('div', { class: 'row' }, buttons),
    el('div', { class: 'share' }, el('span', {}, '🏆'), el('code', {}, link), copy));
}

function resultCard() {
  if (event.status !== 'closed' && event.status !== 'published') return null;
  const people = event.participants;
  const current = Object.fromEntries(event.result.map((p) => [p.giver, p.receiver]));
  const selects = [];
  const rows = [];
  const refresh = () => {
    const taken = new Set(selects.map((s) => s.value).filter(Boolean));
    selects.forEach((s, i) => {
      for (const o of s.options) if (o.value) o.disabled = o.value !== s.value && taken.has(o.value);
      rows[i].classList.toggle('done', Boolean(s.value));
    });
  };
  for (const giver of people) {
    const s = el('select', { 'data-giver': giver.id, 'aria-label': `${giver.name} gave to`, onchange: refresh },
      el('option', { value: '' }, 'Pick…'),
      people.filter((p) => p.id !== giver.id).map((p) =>
        el('option', { value: p.id, selected: current[giver.id] === p.id }, p.name)));
    selects.push(s);
    rows.push(el('div', { class: 'match-row' }, el('span', { class: 'giver' }, avatar(giver.name), giver.name), el('span', { class: 'arrow' }, '🎁→'), s));
  }
  const save = el('button', { type: 'submit', class: 'green' }, event.status === 'published' ? 'Update result' : '✨ Save & publish scores');
  const form = el('form', {}, el('div', { class: 'match-list' }, rows), el('div', { class: 'row', style: 'margin-top:18px' }, save));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pairs = selects.map((s) => ({ giver: s.dataset.giver, receiver: s.value }));
    if (pairs.some((p) => !p.receiver)) {
      UI.error('Pick who everyone actually gave to.');
      return;
    }
    const ok = await UI.confirm({
      title: event.status === 'published' ? 'Update the result?' : 'Publish scores?',
      message: 'Scores are recalculated and every player can see them right away.',
      confirmText: 'Publish', icon: '🎉',
    });
    if (ok && await act(() => api('/api/admin/event/result', { method: 'POST', body: { pairs } }), 'Scores published! 🎉', save)) confetti();
  });
  setTimeout(refresh);
  return el('section', { class: 'card' },
    el('span', { class: 'eyebrow' }, 'Final result'),
    el('h2', {}, 'The big reveal'),
    el('p', { class: 'sub' }, 'Enter who actually gave to whom. You can update it later to fix mistakes.'),
    form);
}

function usersCard() {
  const locked = event.status !== 'setup';
  const rows = users.map((u) => {
    const toggle = el('input', { type: 'checkbox', checked: u.enabled, 'aria-label': `${u.name} plays` });
    toggle.addEventListener('change', () => act(
      () => api(`/api/admin/users/${u.id}`, { method: 'PATCH', body: { enabled: toggle.checked } }),
      `${u.name} ${toggle.checked ? 'is in' : 'is out'}`));
    return el('tr', {},
      el('td', {}, who(u.name)),
      el('td', { class: 'mono muted hide-sm' }, u.username),
      el('td', {}, locked ? (u.participant ? '✅' : el('span', { class: 'muted' }, 'No')) : toggle),
      locked ? el('td', {}, u.participant ? (u.submitted ? el('span', { class: 'right' }, 'Submitted') : el('span', { class: 'muted' }, 'Waiting')) : '') : null,
      event.status === 'published' ? el('td', { class: 'mono' }, u.participant ? (u.score ?? 0) : '') : null,
      el('td', {}, el('div', { class: 'row', style: 'justify-content:flex-end;flex-wrap:nowrap' },
        el('button', { class: 'ghost small', onclick: () => editUser(u) }, 'Edit'),
        el('button', { class: 'danger-ghost small', onclick: () => deleteUser(u) }, 'Delete'))));
  });
  const head = ['Name', 'Username', 'Plays', locked && 'Status', event.status === 'published' && 'Score', ''].filter((h) => h !== false);
  return el('section', { class: 'card' },
    el('div', { class: 'row' },
      el('div', {}, el('span', { class: 'eyebrow' }, 'People'), el('h2', { style: 'margin-top:4px' }, `Players (${users.length})`)),
      el('span', { class: 'spacer' }),
      el('button', { class: 'green small', onclick: addUser }, '+ Add player')),
    locked ? el('p', { class: 'sub', style: 'margin-top:8px' }, 'The player list is locked while the game is running.') : null,
    users.length
      ? el('div', { class: 'table-wrap', style: 'margin-top:12px' }, el('table', {},
        el('thead', {}, el('tr', {}, head.map((h) => el('th', { class: h === 'Username' ? 'hide-sm' : null }, h)))),
        el('tbody', {}, rows)))
      : el('div', { class: 'state' }, el('div', { class: 'emoji' }, '⛄'), el('p', {}, 'No players yet. Add your first one!')));
}

async function load() {
  [event, users] = await Promise.all([api('/api/admin/event'), api('/api/admin/users')]);
  view.replaceChildren(...[eventCard(), resultCard(), usersCard()].filter(Boolean));
}

requireLogin('admin').then((me) => {
  if (!me) return;
  document.body.insertBefore(topbar(
    el('span', { class: 'pill hide-sm' }, 'Admin'),
    el('a', { class: 'btn ghost small', href: '/leaderboard', target: '_blank' }, '🏆 Leaderboard'),
    el('button', { class: 'ghost small', onclick: logout }, 'Log out')), view);
  load().catch((err) => UI.error(err.message));
});
