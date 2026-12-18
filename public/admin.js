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
      { name: 'avatar', label: 'Avatar', type: 'avatar', nameFrom: 'name' },
    ],
    validate: (v) => validateUser(v),
  });
  if (!values) return;
  await act(() => api('/api/admin/users', { method: 'POST', body: { ...values, avatar: values.avatar || null } }), `${values.name.trim()} added 🎉`);
}

async function editUser(u) {
  const values = await UI.prompt({
    title: `Edit ${u.name}`, icon: '✏️', confirmText: 'Save',
    message: `Username: ${u.username}. Leave the password empty to keep it.`,
    fields: [
      { name: 'name', label: 'Name', value: u.name },
      { name: 'password', label: 'New password (optional)', type: 'password', autocomplete: 'new-password' },
      { name: 'avatar', label: 'Avatar', type: 'avatar', nameFrom: 'name', value: u.avatar || '' },
    ],
    validate: (v) => validateUser(v, { requirePassword: false }),
  });
  if (!values) return;
  const body = { name: values.name, avatar: values.avatar || null };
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

/** Create a 15-minute one-time password reset link and show it with copy/share + countdown. */
async function shareResetLink(u) {
  let data;
  try {
    data = await api(`/api/admin/users/${u.id}/reset-link`, { method: 'POST' });
  } catch (err) {
    if (err.status === 401) location.href = '/';
    UI.error(err.message);
    return;
  }
  const link = `${location.origin}/reset.html?token=${encodeURIComponent(data.token)}`;
  const left = el('b', { class: 'mono' });
  const copy = el('button', { type: 'button', class: 'small green' }, 'Copy');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link); UI.success('Reset link copied'); }
    catch { UI.info('Select the link and copy it manually'); }
  });
  const share = navigator.share ? el('button', { type: 'button', class: 'ghost' }, '📤 Share') : null;
  share?.addEventListener('click', () => navigator.share({
    title: 'Reset your Secret Santa password',
    text: `Hi ${u.name.split(' ')[0]}! Use this link within 15 minutes to set a new password:`,
    url: link,
  }).catch(() => {}));
  const close = el('button', { type: 'button', class: 'green' }, 'Done');
  const linkBox = el('code', { tabindex: '0' }, link);
  const dialog = el('dialog', { class: 'modal' },
    el('div', { class: 'modal-body' },
      el('div', { class: 'row', style: 'gap:12px;margin-bottom:12px' }, avatar(u.name, u.avatar, 'lg'),
        el('div', {}, el('h3', { style: 'margin:0' }, 'Password reset link'), el('span', { class: 'hand muted' }, u.name))),
      el('p', { class: 'msg' }, 'Send this link to the player. It works once and expires in ', left, '. Making a new link cancels this one.'),
      el('div', { class: 'share reset-share' }, el('span', {}, '🔑'), linkBox, copy)),
    el('div', { class: 'modal-actions' }, share, el('span', { class: 'spacer' }), close));
  document.body.append(dialog);
  const end = new Date(data.expiresAt).getTime();
  const tick = () => {
    const ms = Math.max(0, end - Date.now());
    left.textContent = `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
    if (ms <= 0) { clearInterval(timer); left.textContent = 'now (expired)'; copy.disabled = true; linkBox.classList.add('expired'); }
  };
  const timer = setInterval(tick, 1000);
  tick();
  const finish = () => {
    clearInterval(timer);
    if (dialog.open) dialog.close();
    dialog.classList.add('closing');
    setTimeout(() => dialog.remove(), 180);
  };
  close.addEventListener('click', finish);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); finish(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) finish(); });
  linkBox.addEventListener('focus', () => getSelection().selectAllChildren(linkBox));
  dialog.showModal();
  copy.focus();
}

async function resetGuesses(u) {
  const ok = await UI.confirm({
    title: `Reset ${u.name}’s guesses?`,
    message: 'Their submitted guesses will be deleted so they can guess again. They’ll see the guessing form after refreshing.',
    confirmText: 'Reset guesses', tone: 'danger', icon: '↩️',
  });
  if (ok) await act(() => api(`/api/admin/users/${u.id}/submission`, { method: 'DELETE' }), `${u.name} can guess again`);
}

async function eventAction(kind, button) {
  const dialogs = {
    start: {
      title: 'Start the event?', icon: '🚀', confirmText: 'Start',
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
  const msgs = { start: 'Event started! 🎄', close: 'Guessing closed', reset: 'Event reset' };
  if (!(await UI.confirm(dialogs[kind]))) return;
  await act(() => api(`/api/admin/event/${kind}`, { method: 'POST' }), msgs[kind], button);
}

function eventCard() {
  const n = event.participants.length;
  const submitted = users.filter((u) => u.participant && u.submitted).length;
  const enabled = users.filter((u) => u.enabled).length;
  const info = {
    setup: 'Add players, choose who’s in, then start the event.',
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
  if (event.status === 'setup') buttons.push(btn('🚀 Start event', 'start', 'green'));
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
  const mf = matchForm(people, current, { verb: 'gave a gift to' });
  const save = el('button', { type: 'submit', class: 'green' }, event.status === 'published' ? 'Update result' : '✨ Save & publish scores');
  const form = el('form', {}, mf.node, el('div', { class: 'row', style: 'margin-top:18px' }, save));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pairs = mf.values();
    if (pairs.some((p) => !p.receiver)) {
      UI.error('Pick who everyone actually gave to.');
      mf.missing()?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const ok = await UI.confirm({
      title: event.status === 'published' ? 'Update the result?' : 'Publish scores?',
      message: 'Scores are recalculated and every player can see them right away.',
      confirmText: 'Publish', icon: '🎉',
    });
    if (ok && await act(() => api('/api/admin/event/result', { method: 'POST', body: { pairs } }), 'Scores published! 🎉', save)) confetti();
  });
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
      el('td', {}, who(u.name, u.avatar)),
      el('td', { class: 'mono muted hide-sm' }, u.username),
      el('td', {}, locked ? (u.participant ? '✅' : el('span', { class: 'muted' }, 'No')) : toggle),
      locked ? el('td', {}, u.participant ? (u.submitted ? el('span', { class: 'right' }, 'Submitted') : el('span', { class: 'muted' }, 'Waiting')) : '') : null,
      event.status === 'published' ? el('td', { class: 'mono' }, u.participant ? (u.score ?? 0) : '') : null,
      el('td', {}, el('div', { class: 'row', style: 'justify-content:flex-end;flex-wrap:nowrap' },
        event.status === 'open' && u.participant && u.submitted
          ? el('button', { class: 'ghost small', title: 'Let this player guess again', onclick: () => resetGuesses(u) }, '↩ Reset guesses')
          : null,
        el('button', { class: 'ghost small', title: 'Create a 15-minute password reset link', onclick: () => shareResetLink(u) }, '🔑 Reset link'),
        el('button', { class: 'ghost small', onclick: () => editUser(u) }, 'Edit'),
        el('button', { class: 'danger-ghost small', onclick: () => deleteUser(u) }, 'Delete'))));
  });
  const head = ['Name', 'Username', 'Plays', locked && 'Status', event.status === 'published' && 'Score', ''].filter((h) => h !== false);
  return el('section', { class: 'card' },
    el('div', { class: 'row' },
      el('div', {}, el('span', { class: 'eyebrow' }, 'People'), el('h2', { style: 'margin-top:4px' }, `Players (${users.length})`)),
      el('span', { class: 'spacer' }),
      el('button', { class: 'green small', onclick: addUser }, '+ Add player')),
    locked ? el('p', { class: 'sub', style: 'margin-top:8px' }, 'The player list is locked while the event is running.') : null,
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
