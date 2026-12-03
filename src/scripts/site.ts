// Page chrome: theme and motion toggles, the header border on scroll, and the one-step reveal.

import { setThemeAnimated, trackThemeOrigin } from './theme-transition';

const root = document.documentElement;
trackThemeOrigin();

const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Private mode or blocked storage: the choice lasts for this page only. */
  }
};

function syncThemeLabel() {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  document.querySelectorAll<HTMLElement>('[data-theme-label]').forEach((el) => (el.textContent = `Switch to ${next} theme`));
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', root.dataset.theme === 'dark' ? '#141312' : '#f7f6f3');
}

function syncMotionLabel() {
  const paused = root.classList.contains('paused');
  document.querySelectorAll<HTMLElement>('[data-motion-toggle]').forEach((el) => {
    el.setAttribute('aria-pressed', String(paused));
    el.title = paused ? 'Play animations' : 'Pause animations';
  });
  document
    .querySelectorAll<HTMLElement>('[data-motion-label]')
    .forEach((el) => (el.textContent = paused ? 'Play animations' : 'Pause animations'));
}

document.querySelectorAll('[data-theme-toggle]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    // The circle grows from the button that was pressed; the page changes theme under it.
    setThemeAnimated(next, true);
    save('forgeloop-theme', next);
    syncThemeLabel();
  }),
);

document.querySelectorAll('[data-motion-toggle]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const paused = root.classList.toggle('paused');
    save('forgeloop-motion', paused ? 'paused' : '');
    syncMotionLabel();
    window.dispatchEvent(new CustomEvent('forgeloop:motion'));
  }),
);

syncThemeLabel();
syncMotionLabel();

// Close the mobile menu after a choice, and on Escape.
document.querySelectorAll<HTMLDetailsElement>('details.menu').forEach((menu) => {
  menu.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
});

const onScroll = () => root.classList.toggle('scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Reveal: content is visible without JS and under reduced motion; this only adds the entrance when both allow it.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver;
root.dataset.reveal = 'ready';
const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
if (reduce || !('IntersectionObserver' in window)) {
  items.forEach((el) => el.classList.add('is-in'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  items.forEach((el) => io.observe(el));
}

