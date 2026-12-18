const view = document.getElementById('view');
document.body.insertBefore(topbar(el('a', { class: 'btn ghost small', href: '/' }, 'Log in')), view);

const MEDALS = ['🥇', '🥈', '🥉'];

api('/api/public/leaderboard').then((data) => {
  if (data.status !== 'published') {
    view.replaceChildren(el('section', { class: 'card state' },
      el('div', { class: 'emoji' }, '🎄'),
      el('h2', {}, 'Results aren’t out yet'),
      el('p', {}, 'The leaderboard goes live after the big reveal. Check back soon!')));
    return;
  }
  const lb = data.leaderboard;
  const medal = (r) => (r.score > 0 && r.rank <= 3 ? MEDALS[r.rank - 1] : r.rank);
  const scorers = lb.filter((r) => r.score > 0);
  // Podium order: 2nd, 1st, 3rd (only players who scored)
  const top = [scorers[1], scorers[0], scorers[2]].map((r, i) => r && el('div', { class: `spot p${[2, 1, 3][i]}` },
    el('div', { class: 'podium-av' }, avatar(r.name, r.avatar, 'xl'), el('span', { class: 'medal' }, MEDALS[r.rank - 1] || '🎖️')),
    el('div', { class: 'name hand' }, r.name),
    el('div', { class: 'pts' }, `${r.score} / ${data.total}`)));

  view.replaceChildren(
    el('section', { class: 'hero' },
      el('span', { class: 'eyebrow' }, '🏆 Final standings'),
      el('h1', {}, 'Leaderboard'),
      el('p', {}, 'Who saw through the Secret Santa disguises?')),
    el('section', { class: 'card' },
      scorers.length ? el('div', { class: 'podium' }, top.map((t) => t || el('div'))) : null,
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, '#'), el('th', {}, 'Player'), el('th', {}, 'Score'))),
        el('tbody', {}, lb.map((r) => el('tr', {},
          el('td', { class: 'mono' }, medal(r)),
          el('td', {}, who(r.name, r.avatar), r.submitted ? '' : el('span', { class: 'muted', style: 'font-size:.85rem' }, ' · no guesses')),
          el('td', { class: 'mono' }, `${r.score} / ${data.total}`))))))),
    el('section', { class: 'card' },
      el('h2', {}, 'Who gave to whom'),
      el('p', { class: 'sub' }, 'The secret’s out 🎅'),
      el('div', { class: 'pairs' }, data.pairs.map((p) =>
        el('div', { class: 'pair' }, who(p.giver, p.giverAvatar), el('span', { class: 'arrow' }, '🎁→'), who(p.receiver, p.receiverAvatar))))));
  setTimeout(confetti, 500);
}).catch((err) => UI.error(err.message));
