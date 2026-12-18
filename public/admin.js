let event = null;
let users = [];

const $ = (id) => document.getElementById(id);

async function action(fn, errorEl) {
  errorEl.textContent = '';
  try {
    await fn();
    await load();
  } catch (err) {
    if (err.status === 401) location.href = '/';
    errorEl.textContent = err.message;
  }
}

function renderEvent() {
  $('status').replaceChildren(statusPill(event.status));
  const n = event.participants.length;
  const submitted = users.filter((u) => u.participant && u.submitted).length;
  const info = {
    setup: `Enable the users who are playing, then start the event. ${users.filter((u) => u.enabled).length} user(s) enabled.`,
    open: `${submitted} of ${n} players have submitted their guesses.`,
    closed: `Guessing is closed. ${submitted} of ${n} submitted. Enter the final result below.`,
    published: `Results are published. ${submitted} of ${n} submitted.`,
  }[event.status];
  $('eventInfo').textContent = info;

  const err = $('eventError');
  const buttons = [];
  if (event.status === 'setup') {
    buttons.push(el('button', { class: 'green', onclick: () => action(() => api('/api/admin/event/start', { method: 'POST' }), err) }, 'Start event'));
  }
  if (event.status === 'open') {
    buttons.push(el('button', {
      onclick: () => confirm('Close guessing? Nobody can submit after this.') &&
        action(() => api('/api/admin/event/close', { method: 'POST' }), err),
    }, 'Close guessing'));
  }
  if (event.status !== 'setup') {
    buttons.push(el('button', {
      class: 'secondary',
      onclick: () => confirm('Reset the event? This deletes all guesses and results.') &&
        action(() => api('/api/admin/event/reset', { method: 'POST' }), err),
    }, 'Reset event'));
  }
  $('eventActions').replaceChildren(...buttons);

  renderResultForm();
}

function renderResultForm() {
  const card = $('resultCard');
  const show = event.status === 'closed' || event.status === 'published';
  card.classList.toggle('hidden', !show);
  if (!show) return;

  const people = event.participants;
  const current = Object.fromEntries(event.result.map((p) => [p.giver, p.receiver]));
  const selects = people.map((giver) => el('select', { 'data-giver': giver.id },
    el('option', { value: '' }, '— pick —'),
    people.filter((p) => p.id !== giver.id).map((p) =>
      el('option', { value: p.id, selected: current[giver.id] === p.id }, p.name))));

  const error = el('p', { class: 'error' });
  const form = $('resultForm');
  form.replaceChildren(
    ...people.map((giver, i) => el('div', { class: 'match-row' },
      el('span', { class: 'giver' }, giver.name), el('span', { class: 'arrow' }, '🎁 →'), selects[i])),
    error,
    el('button', { type: 'submit', class: 'green' }, event.status === 'published' ? 'Update result' : 'Save & publish scores'));

  form.onsubmit = (e) => {
    e.preventDefault();
    const pairs = selects.map((s) => ({ giver: s.dataset.giver, receiver: s.value }));
    if (pairs.some((p) => !p.receiver)) {
      error.textContent = 'Pick a receiver for everyone.';
      return;
    }
    action(() => api('/api/admin/event/result', { method: 'POST', body: { pairs } }), error);
  };
}

function renderUsers() {
  const err = $('usersError');
  const locked = event.status !== 'setup';
  $('users').replaceChildren(...users.map((u) => el('tr', {},
    el('td', {}, u.name),
    el('td', {}, u.username),
    el('td', {}, locked
      ? (u.participant ? 'Yes' : 'No')
      : el('input', {
        type: 'checkbox', checked: u.enabled, style: 'width:auto',
        onchange: (e) => action(() => api(`/api/admin/users/${u.id}`, { method: 'PATCH', body: { enabled: e.target.checked } }), err),
      })),
    el('td', {}, u.participant ? (u.submitted ? '✅' : '—') : ''),
    el('td', {}, u.score ?? ''),
    el('td', { class: 'row' },
      el('button', {
        class: 'secondary small',
        onclick: () => {
          const pw = prompt(`New password for ${u.name}:`);
          if (pw) action(() => api(`/api/admin/users/${u.id}`, { method: 'PATCH', body: { password: pw } }), err);
        },
      }, 'Set password'),
      el('button', {
        class: 'secondary small',
        onclick: () => confirm(`Delete ${u.name}?`) && action(() => api(`/api/admin/users/${u.id}`, { method: 'DELETE' }), err),
      }, 'Delete')))));
  if (!users.length) $('users').replaceChildren(el('tr', {}, el('td', { colspan: 6, class: 'muted' }, 'No users yet.')));
}

$('addUser').addEventListener('submit', (e) => {
  e.preventDefault();
  action(async () => {
    await api('/api/admin/users', {
      method: 'POST',
      body: { name: $('newName').value, username: $('newUsername').value, password: $('newPassword').value },
    });
    e.target.reset();
  }, $('addError'));
});

async function load() {
  [event, users] = await Promise.all([api('/api/admin/event'), api('/api/admin/users')]);
  renderEvent();
  renderUsers();
}

requireLogin('admin').then((me) => me && load());
