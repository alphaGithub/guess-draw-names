const view = document.getElementById('view');
let game = null;

function show(...nodes) {
  view.replaceChildren(...nodes);
}

function messageCard(title, text, extra) {
  return el('div', { class: 'card center' }, el('h2', {}, title), el('p', { class: 'muted' }, text), extra);
}

function render() {
  if (game.status === 'setup') {
    return show(messageCard('⏳ Not started yet', 'The admin hasn’t started the event. Check back soon!'));
  }
  if (!game.isParticipant) {
    return show(messageCard('You’re not in this round', 'Ask the admin if you think this is a mistake.'));
  }
  if (game.status === 'published') return renderResults();
  if (game.submitted) {
    return show(messageCard('🎁 Guesses submitted!', 'Waiting for the final result. Refresh this page later to see your score.',
      el('button', { class: 'secondary', onclick: load }, 'Refresh')));
  }
  if (game.status === 'closed') {
    return show(messageCard('🔒 Guessing is closed', 'You didn’t submit in time, so your score will be 0. Results are coming soon.'));
  }
  // open, not submitted
  return show(el('div', { class: 'card center' },
    el('h2', {}, 'Status: pending'),
    el('p', { class: 'muted' }, `Guess who is giving a gift to whom among ${game.participants.length} players.`),
    el('button', { class: 'green', onclick: renderForm }, 'Start guessing')));
}

function renderForm() {
  const people = game.participants;
  const selects = [];

  function refreshOptions() {
    const taken = new Set(selects.map((s) => s.value).filter(Boolean));
    for (const s of selects) {
      for (const opt of s.options) {
        if (!opt.value) continue;
        opt.disabled = opt.value !== s.value && taken.has(opt.value);
      }
    }
  }

  const rows = people.map((giver) => {
    const select = el('select', { 'data-giver': giver.id, onchange: refreshOptions },
      el('option', { value: '' }, '— pick someone —'),
      people.filter((p) => p.id !== giver.id).map((p) => el('option', { value: p.id }, p.name)));
    selects.push(select);
    return el('div', { class: 'match-row' },
      el('span', { class: 'giver' }, giver.name), el('span', { class: 'arrow' }, '🎁 →'), select);
  });

  const error = el('p', { class: 'error' });
  const submit = el('button', { type: 'submit' }, 'Submit guesses');
  const form = el('form', {}, ...rows, error,
    el('div', { class: 'row' }, submit, el('button', { type: 'button', class: 'secondary', onclick: render }, 'Cancel')));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    const guesses = selects.map((s) => ({ giver: s.dataset.giver, receiver: s.value }));
    if (guesses.some((g) => !g.receiver)) {
      error.textContent = 'Pick a receiver for everyone before submitting.';
      return;
    }
    if (!confirm('Submit your guesses? You can’t change them afterwards.')) return;
    submit.disabled = true;
    try {
      await api('/api/game/submit', { method: 'POST', body: { guesses } });
      await load();
    } catch (err) {
      error.textContent = err.message;
      submit.disabled = false;
    }
  });

  show(el('div', { class: 'card' },
    el('h2', {}, 'Who gives to whom?'),
    el('p', { class: 'muted' }, 'Each person gives exactly one gift and receives exactly one. Nobody gives to themselves.'),
    form));
}

function renderResults() {
  const nameOf = Object.fromEntries(game.participants.map((p) => [p.id, p.name]));
  const guessed = Object.fromEntries(game.guesses.map((g) => [g.giver, g.receiver]));
  const rows = game.result.map((r) => {
    const guess = guessed[r.giver];
    const correct = guess === r.receiver;
    return el('tr', {},
      el('td', {}, nameOf[r.giver]),
      el('td', {}, nameOf[r.receiver]),
      el('td', { class: guess ? (correct ? 'right' : 'wrong') : 'muted' },
        guess ? `${nameOf[guess]} ${correct ? '✓' : '✗'}` : '—'));
  });
  show(
    el('div', { class: 'card center' },
      el('h2', {}, '🎉 Results are out!'),
      el('div', { class: 'big' }, `${game.score} / ${game.total}`),
      el('p', { class: 'muted' }, game.submitted ? 'correct guesses' : 'You didn’t submit, so your score is 0.'),
      el('a', { href: '/leaderboard' }, 'See the leaderboard →')),
    el('div', { class: 'card' },
      el('h2', {}, 'The big reveal'),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Giver'), el('th', {}, 'Gave to'), el('th', {}, 'Your guess'))),
        el('tbody', {}, rows)))));
}

async function load() {
  try {
    game = await api('/api/game');
    render();
  } catch (err) {
    if (err.status === 401) location.href = '/';
    else show(messageCard('Something went wrong', err.message));
  }
}

requireLogin('user').then((me) => {
  if (!me) return;
  document.getElementById('who').textContent = `Hi, ${me.name}`;
  load();
});
