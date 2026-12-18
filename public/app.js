// Shared helpers for all pages.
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
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

const STATUS_LABEL = { setup: 'Not started', open: 'Open', closed: 'Closed', published: 'Results out' };
function statusPill(status) {
  return el('span', { class: `pill ${status}` }, STATUS_LABEL[status] || status);
}
