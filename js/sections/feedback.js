// Star rating + comment form. Saved with the user's name so the admin page can see who said what.
import { $, IC } from '../core/dom.js';
import { addFeedback, logEvent } from '../core/store.js';
import { currentUser } from '../core/auth.js';

let rating = 0;
const renderStars = () => {
  $('stars').innerHTML = [1, 2, 3, 4, 5].map((n) => `<button class="star ${n <= rating ? 'on' : ''}" role="radio" aria-checked="${n === rating}" aria-label="${n} star${n > 1 ? 's' : ''}" data-star="${n}">${IC.star}</button>`).join('');
};

export function initFeedback() {
  renderStars();
  $('stars').addEventListener('click', (e) => { const b = e.target.closest('[data-star]'); if (b) { rating = +b.dataset.star; renderStars(); $('ferr').textContent = ''; } });
  $('send').addEventListener('click', () => {
    const comment = $('cm').value.trim();
    if (!rating) { $('ferr').textContent = 'Choose a star rating from 1 to 5.'; return; }
    if (!comment) { $('ferr').textContent = 'Add a comment so we know what to improve.'; $('cm').focus(); return; }
    addFeedback({ user: currentUser().username, rating, comment, at: new Date().toISOString() });
    logEvent('feedback', { user: currentUser().username, rating, comment });
    $('fbform').classList.add('hide'); $('thanks').classList.remove('hide');
    $('tmsg').textContent = `You gave ${rating} out of 5 stars. We read every comment.`;
  });
  $('again').addEventListener('click', () => { rating = 0; $('cm').value = ''; $('ferr').textContent = ''; renderStars(); $('thanks').classList.add('hide'); $('fbform').classList.remove('hide'); });
  $('fab').addEventListener('click', () => $('feedback').scrollIntoView({ block: 'center' }));
}
