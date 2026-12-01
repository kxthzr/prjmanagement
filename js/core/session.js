// Shared per-user state (saved + recent) used by several sections.
import { getUserList, setUserList, logEvent } from './store.js';
import { currentUser } from './auth.js';

const DEFAULT_SAVED = ['school-contacts-schedules', 'staff-technology-resource-site', 'benefits'];
const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((f) => f());
const u = () => currentUser().username;

export const getSaved = () => getUserList(u(), 'saved', DEFAULT_SAVED);
export const getRecent = () => getUserList(u(), 'recent', []);

export function toggleSave(id) {
  const saved = getSaved();
  const i = saved.indexOf(id);
  if (i >= 0) saved.splice(i, 1); else saved.unshift(id);
  setUserList(u(), 'saved', saved);
  logEvent(i >= 0 ? 'unsave' : 'save', { user: u(), link: id });
  emit();
  return i < 0;
}

export function recordClick(id, via = 'browse') {
  setUserList(u(), 'recent', [id, ...getRecent().filter((x) => x !== id)].slice(0, 8));
  logEvent('click', { user: u(), link: id, via });
  emit();
}
