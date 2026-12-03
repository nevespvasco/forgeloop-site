// One clock for every animated mockup on the page.
//
// A mockup is any element with `data-mock`. Its markup and CSS show the FINISHED frame by default, so it reads
// without JS, under reduced motion and when the visitor pauses animations. While it plays, the root carries
// `is-anim` plus `s1`…`sN` as the timeline passes each mark, and CSS hides or changes things with rules such as
// `.is-anim:not(.s3) .row { opacity: 0 }`.
//
//   data-at="400,1200,2600"   ms at which s1, s2, s3 are added
//   data-loop="9000"          ms before the timeline starts again
//   data-css-only             drawn with CSS keyframes: gets is-anim/in-view but no per-frame work
// Inside a mockup:
//   data-type-at="2" data-type-ms="1500"                       types the element's text from mark 2
//   data-count-at="1" data-count-ms="3000" data-to="0.284"     counts up from mark 1
//     data-from="0" data-decimals="3" data-prefix="$" data-suffix="" data-group="true"
//   data-point="3" or "1,4"                         a target for the pointer: at that mark the pointer glides to the element's
//     centre (measured when the mark passes, so any layout works) and taps. Needs <… data-pointer> in the window.
//   data-s="done" data-states="pending,1:running,3:done"         sets data-s by mark (first value = before any
//     mark); the markup's own data-s is the finished frame. CSS styles [data-s='running'] and so on.
//
// Time only advances while a mockup is on screen, the tab is visible and motion is allowed.

interface Typed {
  el: HTMLElement;
  text: string;
  at: number;
  ms: number;
}

interface Counter {
  el: HTMLElement;
  at: number;
  ms: number;
  from: number;
  to: number;
  decimals: number;
  prefix: string;
  suffix: string;
  group: boolean;
}

interface Stateful {
  el: HTMLElement;
  final: string;
  initial: string;
  list: [number, string][];
}

interface PointTarget {
  at: number;
  el: HTMLElement;
}

interface Mock {
  el: HTMLElement;
  marks: number[];
  loop: number;
  elapsed: number;
  visible: boolean;
  step: number;
  typed: Typed[];
  counters: Counter[];
  states: Stateful[];
  playing: boolean;
  cssOnly: boolean;
  pointer: HTMLElement | null;
  points: PointTarget[];
}

const RESET_MS = 500;
const root = document.documentElement;
const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');

const motionAllowed = () =>
  !reduceQuery.matches && !root.classList.contains('paused') && !root.classList.contains('still');

const num = (v: string | undefined, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

function markTime(mock: Mock, index: number): number {
  return index <= 0 ? 0 : (mock.marks[index - 1] ?? 0);
}

function format(c: Counter, value: number): string {
  const fixed = value.toFixed(c.decimals);
  const shown = c.group ? Number(fixed).toLocaleString('en-US', { minimumFractionDigits: c.decimals }) : fixed;
  return `${c.prefix}${shown}${c.suffix}`;
}

function setup(el: HTMLElement): Mock {
  const marks = (el.dataset.at ?? '')
    .split(',')
    .map((s) => num(s.trim(), NaN))
    .filter((n) => Number.isFinite(n));
  const mock: Mock = {
    el,
    marks,
    loop: num(el.dataset.loop, (marks[marks.length - 1] ?? 0) + 3000),
    elapsed: 0,
    visible: false,
    step: -1,
    typed: [],
    counters: [],
    states: [],
    playing: false,
    cssOnly: el.hasAttribute('data-css-only'),
    pointer: el.querySelector<HTMLElement>('[data-pointer]'),
    points: [],
  };
  el.querySelectorAll<HTMLElement>('[data-point]').forEach((t) => {
    for (const part of (t.dataset.point ?? '').split(',')) {
      const at = num(part.trim(), NaN);
      if (Number.isFinite(at)) mock.points.push({ at, el: t });
    }
  });
  mock.points.sort((a, b) => a.at - b.at);
  el.querySelectorAll<HTMLElement>('[data-states]').forEach((x) => {
    const [initial = '', ...rest] = (x.dataset.states ?? '').split(',').map((p) => p.trim());
    const list = rest.flatMap((p): [number, string][] => {
      const [m, v] = p.split(':');
      return m !== undefined && v !== undefined ? [[num(m), v]] : [];
    });
    mock.states.push({ el: x, final: x.dataset.s ?? '', initial, list });
  });
  el.querySelectorAll<HTMLElement>('[data-type-at]').forEach((t) => {
    mock.typed.push({ el: t, text: t.textContent ?? '', at: num(t.dataset.typeAt), ms: num(t.dataset.typeMs, 1200) });
  });
  el.querySelectorAll<HTMLElement>('[data-count-at]').forEach((c) => {
    mock.counters.push({
      el: c,
      at: num(c.dataset.countAt),
      ms: num(c.dataset.countMs, 2000),
      from: num(c.dataset.from),
      to: num(c.dataset.to),
      decimals: num(c.dataset.decimals),
      prefix: c.dataset.prefix ?? '',
      suffix: c.dataset.suffix ?? '',
      group: c.dataset.group === 'true',
    });
  });
  return mock;
}

/** The finished frame: what the markup shows on its own. */
function rest(mock: Mock) {
  mock.playing = false;
  mock.step = -1;
  mock.elapsed = 0;
  mock.el.classList.remove('is-anim', 'is-reset');
  for (let i = 1; i <= mock.marks.length; i++) mock.el.classList.remove(`s${i}`);
  for (const t of mock.typed) {
    t.el.textContent = t.text;
    t.el.classList.remove('is-typing');
  }
  for (const c of mock.counters) c.el.textContent = format(c, c.to);
  for (const st of mock.states) st.el.dataset.s = st.final;
  if (mock.pointer) {
    mock.pointer.classList.remove('tap');
    mock.pointer.style.transform = '';
    delete mock.pointer.dataset.ready;
    delete mock.pointer.dataset.placed;
  }
}

/** Glides the pointer to the target of the latest mark passed, and taps when that mark is the one just reached. */
function movePointer(mock: Mock, step: number) {
  const { pointer } = mock;
  if (!pointer) return;
  let target: PointTarget | undefined;
  for (const p of mock.points) if (p.at <= step) target = p;
  const frame = (pointer.offsetParent as HTMLElement | null) ?? mock.el;
  const w = frame.getBoundingClientRect();
  const t = target?.el.getBoundingClientRect();
  if (!target || !t || t.width === 0 || t.height === 0) {
    pointer.dataset.ready = '0';
    return;
  }
  if (pointer.dataset.placed !== '1') {
    // First appearance: start from inside the window instead of flying in from its corner.
    pointer.style.transition = 'none';
    pointer.style.transform = `translate(${w.width * 0.6}px, ${w.height * 0.75}px)`;
    void pointer.offsetWidth;
    pointer.style.transition = '';
    pointer.dataset.placed = '1';
  }
  pointer.dataset.ready = '1';
  pointer.style.transform = `translate(${t.left - w.left + t.width * 0.62}px, ${t.top - w.top + t.height * 0.55}px)`;
  if (target.at === step) {
    pointer.classList.remove('tap');
    void pointer.offsetWidth;
    pointer.classList.add('tap');
  }
}

function render(mock: Mock) {
  const { el, elapsed } = mock;
  if (!mock.playing) {
    mock.playing = true;
    el.classList.add('is-anim');
  }

  if (elapsed >= mock.loop) {
    el.classList.add('is-reset');
    if (elapsed >= mock.loop + RESET_MS) {
      el.classList.remove('is-reset');
      mock.elapsed = 0;
      render(mock);
    }
    return;
  }

  let step = 0;
  while (step < mock.marks.length && elapsed >= mock.marks[step]!) step++;
  if (step !== mock.step) {
    for (let i = 1; i <= mock.marks.length; i++) el.classList.toggle(`s${i}`, i <= step);
    for (const st of mock.states) {
      let value = st.initial;
      for (const [m, v] of st.list) if (step >= m) value = v;
      if (st.el.dataset.s !== value) st.el.dataset.s = value;
    }
    movePointer(mock, step);
    mock.step = step;
  }

  for (const t of mock.typed) {
    const p = Math.min(1, Math.max(0, (elapsed - markTime(mock, t.at)) / t.ms));
    const shown = t.text.slice(0, Math.round(p * t.text.length));
    if (t.el.textContent !== shown) t.el.textContent = shown;
    t.el.classList.toggle('is-typing', p > 0 && p < 1);
  }

  for (const c of mock.counters) {
    const p = Math.min(1, Math.max(0, (elapsed - markTime(mock, c.at)) / c.ms));
    const eased = 1 - Math.pow(1 - p, 3);
    const text = format(c, c.from + (c.to - c.from) * eased);
    if (c.el.textContent !== text) c.el.textContent = text;
  }
}

const mocks = [...document.querySelectorAll<HTMLElement>('[data-mock]')].map(setup);
let last = 0;
let frame = 0;

function tick(now: number) {
  const dt = last ? Math.min(100, now - last) : 16;
  last = now;
  let active = false;
  for (const m of mocks) {
    if (!m.visible) continue;
    if (m.cssOnly) {
      if (!m.playing) {
        m.playing = true;
        m.el.classList.add('is-anim');
      }
      continue;
    }
    active = true;
    m.elapsed += dt;
    render(m);
  }
  frame = active ? requestAnimationFrame(tick) : 0;
  if (!active) last = 0;
}

function wake() {
  if (!frame && motionAllowed() && mocks.some((m) => m.visible)) {
    last = 0;
    frame = requestAnimationFrame(tick);
  }
}

function applyMotion() {
  if (motionAllowed()) {
    wake();
  } else {
    cancelAnimationFrame(frame);
    frame = 0;
    mocks.forEach(rest);
  }
}

if (mocks.length > 0) {
  mocks.forEach(rest);
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const m = mocks.find((x) => x.el === e.target);
        if (m) m.visible = e.isIntersecting;
        // Mockups drawn with CSS keyframes pause on this class.
        e.target.classList.toggle('in-view', e.isIntersecting);
      }
      wake();
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
  );
  mocks.forEach((m) => io.observe(m.el));
  reduceQuery.addEventListener('change', applyMotion);
  window.addEventListener('forgeloop:motion', applyMotion);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      wake();
    }
  });
}

export {};
