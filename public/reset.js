// Password reset page: /reset.html?token=...
const view = document.getElementById('view');
document.body.append(Object.assign(christmasLights(), { className: 'lights fixed' }));

const token = new URLSearchParams(location.search).get('token') || '';
// Drop the token from the address bar / history once read.
history.replaceState(null, '', location.pathname);

function invalid(message) {
  view.replaceChildren(el('section', { class: 'card state' },
    el('div', { class: 'emoji' }, '⌛'),
    el('h2', {}, 'Link not valid'),
    el('p', {}, message || 'This reset link is invalid or has expired. Ask the admin for a new one.'),
    el('a', { class: 'btn ghost', href: '/' }, 'Go to log in')));
}

function done(username) {
  view.replaceChildren(el('section', { class: 'card state' },
    el('div', { class: 'emoji' }, '🎉'),
    el('h2', {}, 'Password updated!'),
    el('p', {}, 'You can now log in with your new password.'),
    el('a', { class: 'btn green', href: `/?u=${encodeURIComponent(username || '')}` }, 'Log in →')));
}

function countdown(node, expiresAt, onExpire) {
  const end = new Date(expiresAt).getTime();
  const tick = () => {
    const left = Math.max(0, end - Date.now());
    const m = Math.floor(left / 60000);
    const s = Math.floor((left % 60000) / 1000);
    node.textContent = `${m}:${String(s).padStart(2, '0')}`;
    if (left <= 0) { clearInterval(timer); onExpire(); }
  };
  const timer = setInterval(tick, 1000);
  tick();
  return timer;
}

function form(info) {
  const pw1 = passwordInput({ id: 'pw1', autocomplete: 'new-password' });
  const pw2 = passwordInput({ id: 'pw2', autocomplete: 'new-password' });
  const error = el('p', { class: 'field-error', role: 'alert' });
  const submit = el('button', { type: 'submit', class: 'block green' }, 'Save new password');
  const left = el('b', { class: 'mono' });
  const f = el('form', { class: 'card', novalidate: true },
    el('div', { class: 'center', style: 'margin-bottom:6px' }, avatar(info.name, info.avatar, 'xl')),
    el('h2', { class: 'center' }, 'Hi ', el('span', { class: 'hand' }, info.name.split(' ')[0]), '!'),
    el('p', { class: 'sub center' }, 'This link expires in ', left, '.'),
    el('label', { for: 'pw1' }, 'New password'), pw1.wrap,
    el('label', { for: 'pw2' }, 'Confirm new password'), pw2.wrap,
    error, submit);
  let timer = countdown(left, info.expiresAt, () => invalid('This reset link has expired. Ask the admin for a new one.'));

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    const shake = (msg) => { error.textContent = msg; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); };
    if (pw1.input.value.length < 4) return shake('Password must be at least 4 characters.');
    if (pw1.input.value !== pw2.input.value) return shake('The two passwords don’t match.');
    await withLoading(submit, async () => {
      try {
        const res = await api('/api/auth/reset', { method: 'POST', body: { token, password: pw1.input.value } });
        clearInterval(timer);
        done(res.username);
      } catch (err) {
        if (err.status === 410) { clearInterval(timer); invalid(err.message); } else shake(err.message);
      }
    });
  });
  view.replaceChildren(f);
  pw1.input.focus();
}

if (!token) invalid();
else {
  api(`/api/auth/reset/${encodeURIComponent(token)}`).then(form).catch((err) => invalid(err.status === 410 ? err.message : 'Something went wrong. Please try again.'));
}
