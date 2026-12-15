// Staff API. Must end in /api/ops/ (sign-in is at /api/ops/token/).
const rawBase = import.meta.env.VITE_API_URL
  || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api/ops/' : '/api/ops/');
const base = new URL(rawBase, window.location.origin).href;
function readableError(status, path, text) {
  let message = '';
  try {
    const body = JSON.parse(text);
    message = body.message || body.detail || body.error || '';
    if (body.errors && typeof body.errors === 'object') {
      const first = Object.values(body.errors).flat()[0];
      if (first) message = String(first);
    }
  } catch {
    message = '';
  }
  if (status === 401 && path === 'token/') return 'Invalid username or password.';
  if (status === 404 && path === 'token/') return 'Cannot reach the staff sign-in. Check VITE_API_URL in frontend\\.env.local (it must end in /api/ops/), then restart npm run dev.';
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 429) return 'Too many attempts. Wait a minute and try again.';
  return message || `Request failed (${status}).`;
}

export async function api(path, method = 'GET', data, retry = true) {
  const token = sessionStorage.getItem('access_token');
  const url = new URL(path, rawBase);
  if (url.origin !== new URL(rawBase).origin) throw Error('Invalid API origin');
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });
  if (res.status === 401 && retry && path !== 'token/' && path !== 'token/refresh/' && sessionStorage.getItem('refresh_token')) {
    try {
      const t = await api('token/refresh/', 'POST', { refresh: sessionStorage.getItem('refresh_token') }, false);
      sessionStorage.setItem('access_token', t.access);
      return api(path, method, data, false);
    } catch {
      sessionStorage.clear();
      window.location.reload(); // back to the sign-in screen
      return new Promise(() => {});
    }
  }
  const text = res.ok ? '' : await res.text();
  if (!res.ok) {
    if (res.status === 401 && path !== 'token/') {
      sessionStorage.clear();
      window.location.reload();
      return new Promise(() => {});
    }
    throw Error(readableError(res.status, path, text));
  }
  return res.status === 204 ? null : res.json();
}

export async function list(path) {
  let out = [];
  while (path) {
    const p = await api(path);
    if (Array.isArray(p)) return [...out, ...p];
    out.push(...p.results);
    path = p.next;
  }
  return out;
}
