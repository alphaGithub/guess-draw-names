const view = document.getElementById('view');
let game = null;
let me = null;

let miniGame = null;
let startPoll = null;

const show = (...nodes) => {
  miniGame?.destroy();
  miniGame = null;
  clearInterval(startPoll);
  startPoll = null;
  view.replaceChildren(...nodes);
};

/** Waiting room: mini-game + background check for the admin starting the event. */
function renderWaitingRoom() {
  const gameCard = el('section', { class: 'card' },
    el('div', { class: 'row' },
      el('div', {}, el('span', { class: 'eyebrow' }, 'While you wait'), el('h2', { style: 'margin-top:4px' }, '🛷 Sleigh Run')),
      el('span', { class: 'spacer' }),
      el('span', { class: 'pill' }, 'Mini-game')),
    el('p', { class: 'sub' }, 'Jump over trees, snowmen and gift piles. Hold to jump higher, and grab floating presents for bonus points.'));
  show(
    stateCard('⏳', 'The game hasn’t started yet', 'The admin is still setting things up. We’ll let you know the moment guessing opens.', refreshButton()),
    gameCard);
  miniGame = SleighRun.mount(gameCard);
  startPoll = setInterval(async () => {
    try {
      const latest = await api('/api/game');
      if (latest.status !== 'setup') {
        clearInterval(startPoll);
        startPoll = null;
        game = latest;
        UI.toast('🎄 The game has started! Hit Refresh when you’re ready to guess.', 'success', 10000);
      }
    } catch { /* ignore transient errors */ }
  }, 20000);
}

function stateCard(emoji, title, text, ...extra) {
  return el('section', { class: 'card state' },
    el('div', { class: 'emoji' }, emoji), el('h2', {}, title), el('p', {}, text), ...extra);
}

function refreshButton() {
  const btn = el('button', { class: 'ghost' }, '↻ Refresh');
  btn.addEventListener('click', () => withLoading(btn, load));
  return btn;
}

function render() {
  if (game.status === 'setup') return renderWaitingRoom();
  if (!game.isParticipant) {
    return show(stateCard('🦌', 'You’re not in this round', 'Looks like you weren’t added to this game. Ask the admin if that’s a mistake.'));
  }
  if (game.status === 'published') return renderResults();
  if (game.submitted) {
    return show(stateCard('🎁', 'Guesses locked in!', 'Now we wait for the big reveal. Refresh after the admin posts the final result to see your score.', refreshButton()));
  }
  if (game.status === 'closed') {
    return show(stateCard('🔒', 'Guessing is closed', 'You didn’t submit in time, so your score is 0 this round. Results are on the way!', refreshButton()));
  }
  return show(el('section', { class: 'card state' },
    el('div', { class: 'emoji' }, '🎄'),
    el('div', { style: 'margin-top:10px' }, el('span', { class: 'pill' }, 'Pending')),
    el('h2', {}, `Ready, ${me.name.split(' ')[0]}?`),
    el('p', {}, `There are ${game.participants.length} players. Guess who is giving a gift to whom. You get one shot, so think it through!`),
    el('button', { class: 'green', onclick: renderForm }, 'Start guessing →')));
}

function renderForm() {
  const people = game.participants;
  const selects = [];
  const rows = [];
  const bar = el('span');
  const count = el('span', { class: 'mono muted' });

  function refresh() {
    const taken = new Set(selects.map((s) => s.value).filter(Boolean));
    selects.forEach((s, i) => {
      for (const opt of s.options) {
        if (opt.value) opt.disabled = opt.value !== s.value && taken.has(opt.value);
      }
      rows[i].classList.toggle('done', Boolean(s.value));
    });
    bar.style.width = `${(taken.size / people.length) * 100}%`;
    count.textContent = `${taken.size} / ${people.length} picked`;
  }

  for (const giver of people) {
    const select = el('select', { 'data-giver': giver.id, 'aria-label': `${giver.name} gives to`, onchange: refresh },
      el('option', { value: '' }, 'Pick someone…'),
      people.filter((p) => p.id !== giver.id).map((p) => el('option', { value: p.id }, p.name)));
    selects.push(select);
    rows.push(el('div', { class: 'match-row' },
      el('span', { class: 'giver' }, avatar(giver.name), giver.name),
      el('span', { class: 'arrow' }, '🎁→'),
      select));
  }

  const submit = el('button', { type: 'submit', class: 'green' }, 'Submit guesses');
  const cancel = el('button', { type: 'button', class: 'ghost' }, 'Back');
  cancel.addEventListener('click', async () => {
    const dirty = selects.some((s) => s.value);
    if (!dirty || await UI.confirm({ title: 'Leave without submitting?', message: 'Your picks on this page will be lost.', confirmText: 'Leave', tone: 'danger', icon: '🫣' })) render();
  });

  const form = el('form', {},
    el('div', { class: 'row', style: 'margin-bottom:10px' }, count),
    el('div', { class: 'progress', style: 'margin-bottom:18px' }, bar),
    el('div', { class: 'match-list' }, rows),
    el('div', { class: 'row', style: 'margin-top:20px' }, submit, cancel));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const guesses = selects.map((s) => ({ giver: s.dataset.giver, receiver: s.value }));
    const missing = guesses.filter((g) => !g.receiver).length;
    if (missing) {
      UI.error(`Still ${missing} to go: pick a receiver for everyone first.`);
      rows.find((r, i) => !selects[i].value)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const ok = await UI.confirm({
      title: 'Lock in your guesses?',
      message: 'Once submitted you can’t change them. Good luck! 🍀',
      confirmText: 'Submit',
      icon: '🎯',
    });
    if (!ok) return;
    await withLoading(submit, async () => {
      try {
        await api('/api/game/submit', { method: 'POST', body: { guesses } });
        UI.success('Guesses submitted! 🎉');
        await load();
      } catch (err) {
        UI.error(err.message);
      }
    });
  });

  show(el('section', { class: 'card' },
    el('span', { class: 'eyebrow' }, 'Your guesses'),
    el('h2', {}, 'Who gives to whom?'),
    el('p', { class: 'sub' }, 'Everyone gives one gift and gets one. Nobody gives to themselves, and each person can only be picked once.'),
    form));
  refresh();
}

function renderResults() {
  const nameOf = Object.fromEntries(game.participants.map((p) => [p.id, p.name]));
  const guessed = Object.fromEntries(game.guesses.map((g) => [g.giver, g.receiver]));
  const scoreNode = el('div', { class: 'score' }, '0');
  const rows = game.result.map((r) => {
    const guess = guessed[r.giver];
    const correct = guess === r.receiver;
    return el('tr', {},
      el('td', {}, who(nameOf[r.giver])),
      el('td', {}, nameOf[r.receiver]),
      el('td', { class: guess ? (correct ? 'right' : 'wrong') : 'muted' },
        guess ? `${correct ? '✓' : '✗'} ${nameOf[guess]}` : '—'));
  });
  const great = game.score > 0 && game.score >= game.total / 2;
  show(
    el('section', { class: 'card state' },
      el('span', { class: 'eyebrow' }, 'Results are out'),
      scoreNode,
      el('p', {}, game.submitted
        ? `out of ${game.total} correct. ${great ? 'Brilliant detective work! 🕵️' : 'Santa’s secrets were well kept! 🎅'}`
        : 'You didn’t submit guesses this round, so your score is 0.'),
      el('a', { class: 'btn', href: '/leaderboard' }, '🏆 See the leaderboard')),
    el('section', { class: 'card' },
      el('h2', {}, 'The big reveal'),
      el('p', { class: 'sub' }, 'Who really gave to whom, next to your guesses.'),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Giver'), el('th', {}, 'Gave to'), el('th', {}, 'Your guess'))),
        el('tbody', {}, rows)))));
  countUp(scoreNode, game.score);
  if (great) setTimeout(confetti, 400);
}

async function load() {
  try {
    game = await api('/api/game');
    render();
  } catch (err) {
    if (err.status === 401) location.href = '/';
    else UI.error(err.message);
  }
}

requireLogin('user').then((user) => {
  if (!user) return;
  me = user;
  document.body.insertBefore(topbar(
    el('span', { class: 'who hide-sm muted' }, avatar(me.name), me.name),
    el('button', { class: 'ghost small', onclick: logout }, 'Log out')), view);
  load();
});
