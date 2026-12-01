// DEMO AUTH ONLY. Replace with district SSO (sso_subject in staff_users) before going live.
const ACCOUNTS = {
  '123': { password: '123', name: 'Demo Staff', role: 'staff' },
  admin: { password: 'admin', name: 'Admin', role: 'admin' },
};
const KEY = 'mps.session';

export function login(username, password) {
  const a = ACCOUNTS[username.trim().toLowerCase()];
  if (!a || a.password !== password) return null;
  const session = { username: username.trim().toLowerCase(), name: a.name, role: a.role, since: new Date().toISOString() };
  sessionStorage.setItem(KEY, JSON.stringify(session));
  return session;
}
export const currentUser = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
export const logout = () => sessionStorage.removeItem(KEY);
