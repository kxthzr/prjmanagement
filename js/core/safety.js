import { MEDIA_WORDS, MEDIA_EXCEPTIONS, INAPPROPRIATE } from '../data/blocklist.js';

const words = (q) => q.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).filter(Boolean);

/**
 * Decide whether a search is in scope.
 * Returns { ok: true } or { ok: false, reason: 'inappropriate' | 'media_request', message }.
 */
export function checkQuery(q) {
  const w = words(q);
  const lower = ' ' + w.join(' ') + ' ';
  if (INAPPROPRIATE.some((t) => lower.includes(' ' + t + ' '))) {
    return { ok: false, reason: 'inappropriate', message: 'That search isn’t something this tool can help with.' };
  }
  const wantsMedia = w.some((x) => MEDIA_WORDS.includes(x));
  const paperwork = MEDIA_EXCEPTIONS.some((x) => lower.includes(' ' + x + ' ') || lower.includes(x));
  if (wantsMedia && !paperwork) {
    return {
      ok: false,
      reason: 'media_request',
      message: 'This dashboard finds forms, policies and schedules, not photos or videos. Try a topic like “athletics schedule” or “photo release form”.',
    };
  }
  return { ok: true };
}
