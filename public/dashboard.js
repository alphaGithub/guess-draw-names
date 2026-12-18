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
    return renderLockedIn();
  }
  if (game.status === 'closed') {
    return show(stateCard('🔒', 'Guessing is closed', 'You didn’t submit in time, so your score is 0 this round. Results are on the way!', refreshButton()));
  }
  return show(el('section', { class: 'card state' },
    el('div', { class: 'emoji' }, '🎄'),
    el('div', { style: 'margin-top:10px' }, el('span', { class: 'pill' }, 'Pending')),
    el('h2', {}, 'Ready, ', el('span', { class: 'hand' }, me.name.split(' ')[0]), '?'),
    el('p', {}, `There are ${game.participants.length} players. Guess who is giving a gift to whom. You get one shot, so think it through!`),
    el('button', { class: 'green', onclick: renderForm }, 'Start guessing →')));
}

function renderForm() {
  const people = game.participants;
  const bar = el('span');
  const count = el('span', { class: 'mono muted' });
  const refresh = () => {
    const n = mf.filled();
    bar.style.width = `${(n / people.length) * 100}%`;
    count.textContent = `${n} / ${people.length} picked`;
  };
  const mf = matchForm(people, {}, { onChange: refresh });

  const submit = el('button', { type: 'submit', class: 'green' }, 'Submit guesses');
  const cancel = el('button', { type: 'button', class: 'ghost' }, 'Back');
  cancel.addEventListener('click', async () => {
    const dirty = mf.filled() > 0;
    if (!dirty || await UI.confirm({ title: 'Leave without submitting?', message: 'Your picks on this page will be lost.', confirmText: 'Leave', tone: 'danger', icon: '🫣' })) render();
  });

  const form = el('form', {},
    el('div', { class: 'row', style: 'margin-bottom:10px' }, count),
    el('div', { class: 'progress', style: 'margin-bottom:18px' }, bar),
    mf.node,
    el('div', { class: 'row', style: 'margin-top:20px' }, submit, cancel));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const guesses = mf.values();
    const missing = guesses.filter((g) => !g.receiver).length;
    if (missing) {
      UI.error(`Still ${missing} to go: pick a receiver for everyone first.`);
      mf.missing()?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    el('p', { class: 'sub' }, 'Tap a row to pick who that person gives to. Everyone gives one gift and gets one, nobody gives to themselves, and each person can only be picked once.'),
    form));
  refresh();
}

/** After submitting: the player's own guesses, view-only. */
function renderLockedIn() {
  const byId = Object.fromEntries(game.participants.map((p) => [p.id, p]));
  const person = (id) => (byId[id] ? who(byId[id].name, byId[id].avatar) : el('span', { class: 'muted' }, '—'));
  const order = Object.fromEntries(game.participants.map((p, i) => [p.id, i]));
  const guesses = [...(game.guesses || [])].sort((a, b) => order[a.giver] - order[b.giver]);
  const submittedAt = game.submittedAt ? new Date(game.submittedAt) : null;
  show(
    stateCard('🎁', 'Guesses locked in!', 'Now we wait for the big reveal. Refresh after the admin posts the final result to see your score.', refreshButton()),
    el('section', { class: 'card' },
      el('div', { class: 'row' },
        el('div', {}, el('span', { class: 'eyebrow' }, 'Your answers'), el('h2', { style: 'margin-top:4px' }, 'Your locked-in guesses')),
        el('span', { class: 'spacer' }),
        el('span', { class: 'pill locked' }, '🔒 Locked')),
      el('p', { class: 'sub' },
        submittedAt ? `Submitted ${submittedAt.toLocaleString()}. ` : '',
        'These can’t be changed. If you made a mistake, ask the admin to reset your guesses.'),
      el('div', { class: 'reveal' }, guesses.map((g) => el('div', { class: 'reveal-row mine' },
        el('div', { class: 'r-giver' }, person(g.giver)),
        el('span', { class: 'arrow' }, '🎁→'),
        el('div', { class: 'r-receiver' }, person(g.receiver)))))));
}

function renderResults() {
  const byId = Object.fromEntries(game.participants.map((p) => [p.id, p]));
  const person = (id, size) => (byId[id] ? who(byId[id].name, byId[id].avatar, size) : '—');
  const guessed = Object.fromEntries(game.guesses.map((g) => [g.giver, g.receiver]));
  const scoreNode = el('div', { class: 'score' }, '0');
  const rows = game.result.map((r) => {
    const guess = guessed[r.giver];
    const correct = guess === r.receiver;
    return el('div', { class: `reveal-row ${guess ? (correct ? 'is-right' : 'is-wrong') : ''}` },
      el('div', { class: 'r-giver' }, person(r.giver)),
      el('span', { class: 'arrow' }, '🎁→'),
      el('div', { class: 'r-receiver' }, person(r.receiver)),
      el('div', { class: `r-guess ${guess ? (correct ? 'right' : 'wrong') : 'muted'}` },
        el('span', { class: 'r-label' }, 'Your guess'),
        guess ? el('span', { class: 'verdict' }, el('b', {}, correct ? '✓' : '✗'), person(guess, 'sm')) : '—'));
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
      el('div', { class: 'reveal' }, rows)));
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
    el('span', { class: 'me' }, who(me.name, me.avatar)),
    el('button', { class: 'ghost small', onclick: logout }, 'Log out')), view);
  load();
});
