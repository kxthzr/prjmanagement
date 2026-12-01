// Storage + activity log.
// Every event is sent to /api/log (saved in the MySQL event_log table) AND kept in this browser as a backup.
// If the database isn't set up yet, the site still works and the admin page falls back to this browser's copy.
const LOG_ENDPOINT = '/api/log'; // set to null to keep data in this browser only
const K = { events: 'mps.events', feedback: 'mps.feedback', user: (u, k) => `mps.${u}.${k}` };

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage full or blocked */ } };

export const getUserList = (user, name, fallback = []) => read(K.user(user, name), fallback);
export const setUserList = (user, name, val) => write(K.user(user, name), val);

/** Append one activity event. type: login | logout | search | click | save | unsave | flag */
export function logEvent(type, data = {}) {
  const ev = { type, at: new Date().toISOString(), ...data };
  const all = read(K.events, []);
  all.push(ev);
  write(K.events, all.slice(-5000));
  if (LOG_ENDPOINT) {
    // Fire and forget: the page never waits on (or breaks because of) the database.
    try { fetch(LOG_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ev), keepalive: true }).catch(() => {}); } catch { /* ignore */ }
  }
  return ev;
}
export const getEvents = () => read(K.events, []);
export const addFeedback = (fb) => { const all = read(K.feedback, []); all.push(fb); write(K.feedback, all); };
export const getFeedback = () => read(K.feedback, []);
export function clearAllData() { localStorage.removeItem(K.events); localStorage.removeItem(K.feedback); }
