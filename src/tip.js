// The tip card (free web edition only — never in the Play Store app, whose rules don't allow
// outside payment links). One small card in a corner, never a pop-up. It only opens PayPal in
// the browser; the app never handles money.
//
// When: after about 5 different days of real use (days the drone actually played), just after
// something finished well (a stop, a fade-out, a saved PDF) — never at startup, never while
// music is playing. "Maybe later" waits about 2 months; "Leave a tip" and "Don't ask again"
// stop it for good.

const KEY = 'drone-tilt-tip';
const LINK = 'https://paypal.me/paulmcevoyguitars';
const DAYS_NEEDED = 5;
const LATER_MS = 61 * 24 * 3600 * 1000;

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const store = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const today = () => new Date().toISOString().slice(0, 10);

export const tipLink = (usd) => (usd ? `${LINK}/${usd}USD` : LINK);

export function setupTip({ appName, isPlaying }) {
  let card = null;
  let timer = null;

  // A day of real use: the drone played on this day.
  function usedToday() {
    const s = load();
    if (s.lastDay === today()) return;
    s.lastDay = today();
    s.days = (s.days || 0) + 1;
    store(s);
  }

  const due = () => {
    const s = load();
    return !s.done && (s.days || 0) >= DAYS_NEEDED && Date.now() >= (s.laterUntil || 0);
  };

  function close(how) {
    const s = load();
    if (how === 'later') s.laterUntil = Date.now() + LATER_MS;
    else s.done = true;
    store(s);
    card?.remove();
    card = null;
  }

  function show() {
    if (card || !due() || isPlaying()) return;
    card = document.createElement('aside');
    card.className = 'tip-card';
    card.setAttribute('aria-label', `Support ${appName}`);
    card.innerHTML = `
      <p>${appName} is free, and made by one guitar maker. If it’s helping your playing, you can leave a tip.</p>
      <div class="tip-amounts">
        <a class="tip-main" href="${tipLink()}" target="_blank" rel="noopener" data-tip>Leave a tip</a>
        <a href="${tipLink(5)}" target="_blank" rel="noopener" data-tip>$5</a>
        <a href="${tipLink(10)}" target="_blank" rel="noopener" data-tip>$10</a>
        <a href="${tipLink(20)}" target="_blank" rel="noopener" data-tip>$20</a>
      </div>
      <div class="tip-actions">
        <button type="button" data-later>Maybe later</button>
        <button type="button" data-never>Don’t ask again</button>
      </div>`;
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-tip]')) close('tipped');
      else if (e.target.closest('[data-later]')) close('later');
      else if (e.target.closest('[data-never]')) close('never');
    });
    document.body.append(card);
  }

  // Something just finished well: show the card a moment later, if the music is still off.
  function goodMoment() {
    clearTimeout(timer);
    if (!due()) return;
    timer = setTimeout(() => { if (!isPlaying()) show(); }, 1500);
  }

  // Music started: never leave the card up (or about to appear) while playing.
  function playing() {
    usedToday();
    clearTimeout(timer);
    card?.remove(); // tucked away, not dismissed: it can come back at the next good moment
    card = null;
  }

  return { goodMoment, playing };
}
