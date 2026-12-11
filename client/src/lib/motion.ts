// Page motion, after the reference sites: Lenis smooth scrolling and GSAP
// ScrollTrigger effects tied to the scroll position. Everything here is skipped
// for people who ask their device for reduced motion.
//
// Effects are switched on by markup, so pages only add attributes:
//   data-parallax="12"            image inside drifts as the section scrolls past
//   data-parallax-from="top"      ...starting from rest at the top of the page
//   data-oval                     revealed through an oval that grows with the scroll
//   data-drift                    follows the mouse a little (--mx / --my in CSS)
//   data-cursor="View"            a round label follows the pointer over the element
//   data-pin                      the section holds still while the next one rises
//                                 over it on a wide curve (the Good Vibes
//                                 Foundation's stacked arcs; the curve is CSS)
//   .arc                          the domes between sections rise as you reach them
//   .site-footer                  the footer slides up from behind the page
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------- smooth scroll

let lenis: Lenis | null = null;

const scrollOffset = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  else window.scrollTo(0, 0);
}

/** Where an element sits in the page, ignoring pinned sections that are stuck in place. */
function naturalTop(element: HTMLElement) {
  const html = document.documentElement;
  html.classList.add('is-measuring');
  const top = element.getBoundingClientRect().top + window.scrollY;
  html.classList.remove('is-measuring');
  return top;
}

export function scrollToElement(element: HTMLElement) {
  if (lenis) lenis.scrollTo(naturalTop(element) - scrollOffset(), { force: true });
  else element.scrollIntoView();
}

function startSmoothScroll() {
  const instance = new Lenis({
    // Woonpact Gent's settings.
    lerp: 0.165,
    wheelMultiplier: 1.25,
    // Panels with their own scrollbars (PDF preview, tables) scroll natively.
    allowNestedScroll: true,
    // Dialogs and dropdown lists scroll on their own.
    prevent: (node) => Boolean(node.closest?.('dialog, [popover], [data-lenis-prevent]')),
  });
  const raf = (time: number) => instance.raf(time * 1000);
  instance.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  lenis = instance;

  // Pause while a menu, dialog or the intro locks the page.
  const html = document.documentElement;
  let locked = false;
  const sync = () => {
    const next =
      html.style.overflow === 'hidden' || document.body.style.overflow === 'hidden' || html.classList.contains('is-intro');
    if (next === locked) return;
    locked = next;
    if (locked) instance.stop();
    else instance.start();
  };
  const locks = new MutationObserver(sync);
  locks.observe(html, { attributes: true, attributeFilter: ['style', 'class'] });
  locks.observe(document.body, { attributes: true, attributeFilter: ['style'] });
  sync();

  return () => {
    locks.disconnect();
    gsap.ticker.remove(raf);
    instance.destroy();
    lenis = null;
  };
}

// ------------------------------------------------------------- mouse drift

function startDrift() {
  if (!window.matchMedia('(pointer: fine)').matches) return () => {};
  const pointer = { x: 0, y: 0 };
  const apply = () => {
    for (const el of document.querySelectorAll<HTMLElement>('[data-drift]')) {
      el.style.setProperty('--mx', pointer.x.toFixed(3));
      el.style.setProperty('--my', pointer.y.toFixed(3));
    }
  };
  const toX = gsap.quickTo(pointer, 'x', { duration: 1.4, ease: 'power3', onUpdate: apply });
  const toY = gsap.quickTo(pointer, 'y', { duration: 1.4, ease: 'power3', onUpdate: apply });
  const onMove = (event: PointerEvent) => {
    toX((event.clientX / window.innerWidth - 0.5) * 2);
    toY((event.clientY / window.innerHeight - 0.5) * 2);
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  return () => window.removeEventListener('pointermove', onMove);
}

// -------------------------------------------------------- selection colour

/** As on Woonpact Gent, each click picks the next highlight colour for selected text. */
function startSelectionColours() {
  const colours = ['var(--vermillion)', 'var(--green-800)', 'var(--green-600)', 'var(--vermillion-ink)'] as const;
  let next = 0;
  const onDown = () => {
    document.documentElement.style.setProperty('--selection', colours[next] ?? null);
    next = (next + 1) % colours.length;
  };
  document.addEventListener('mousedown', onDown);
  return () => {
    document.removeEventListener('mousedown', onDown);
    document.documentElement.style.removeProperty('--selection');
  };
}

// ------------------------------------------------------------ cursor label

function startCursorLabel() {
  if (!window.matchMedia('(pointer: fine)').matches) return () => {};
  const bubble = document.createElement('div');
  bubble.className = 'cursor-label';
  bubble.setAttribute('aria-hidden', 'true');
  document.body.append(bubble);
  const toX = gsap.quickTo(bubble, 'x', { duration: 0.45, ease: 'power3' });
  const toY = gsap.quickTo(bubble, 'y', { duration: 0.45, ease: 'power3' });
  let current: Element | null = null;

  const onMove = (event: PointerEvent) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-cursor]') : null;
    if (target !== current) {
      current = target;
      if (target) {
        bubble.textContent = target.dataset.cursor || 'View';
        if (!bubble.classList.contains('is-on')) gsap.set(bubble, { x: event.clientX, y: event.clientY });
      }
      bubble.classList.toggle('is-on', Boolean(target));
    }
    toX(event.clientX);
    toY(event.clientY);
  };
  const hide = () => {
    current = null;
    bubble.classList.remove('is-on');
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
  return () => {
    window.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', hide);
    window.removeEventListener('blur', hide);
    bubble.remove();
  };
}

// --------------------------------------------------------- scroll effects

type Effect = (el: HTMLElement) => () => void;

const stop = (tween: gsap.core.Tween, el: HTMLElement, ...props: string[]) => () => {
  tween.scrollTrigger?.kill();
  tween.kill();
  for (const prop of props) el.style.removeProperty(prop);
};

const parallax: Effect = (el) => {
  const amount = Number(el.dataset.parallax) || 10;
  const fromTop = el.dataset.parallaxFrom === 'top';
  const tween = gsap.fromTo(
    el,
    { '--parallax': `${fromTop ? 0 : -amount}%` },
    {
      '--parallax': `${amount}%`,
      ease: 'none',
      scrollTrigger: { trigger: el.parentElement ?? el, start: fromTop ? 'top top' : 'top bottom', end: 'bottom top', scrub: true },
    },
  );
  return stop(tween, el, '--parallax');
};

// The arcs are measured through their section, so scaling them never moves the
// trigger. Most sit on a section's bottom edge; a few are lifted above its top.
const arcRise: Effect = (el) => {
  const section = el.parentElement ?? el;
  const edge = el.getBoundingClientRect().top < section.getBoundingClientRect().top ? 'top' : 'bottom';
  const tween = gsap.fromTo(
    el,
    { '--arc': 0.3 },
    {
      '--arc': 1,
      ease: 'none',
      scrollTrigger: { trigger: section, start: `${edge} bottom`, end: `${edge} 50%`, scrub: true },
    },
  );
  return stop(tween, el, '--arc');
};

// The footer content slides up from behind the page. It moves by less than the
// footer's top padding, so it never overlaps the section above.
const footerReveal: Effect = (footer) => {
  const inner = footer.querySelector<HTMLElement>(':scope > .container');
  if (!inner) return () => {};
  const tween = gsap.fromTo(
    inner,
    { y: () => -parseFloat(getComputedStyle(footer).paddingTop) * 0.85, opacity: 0.3 },
    {
      y: 0,
      opacity: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: footer,
        start: 'clamp(top bottom)',
        end: () => `clamp(top ${Math.max(window.innerHeight - footer.offsetHeight, 0)}px)`,
        scrub: true,
        invalidateOnRefresh: true,
      },
    },
  );
  return () => {
    tween.scrollTrigger?.kill();
    tween.kill();
    gsap.set(inner, { clearProps: 'transform,opacity' });
  };
};

const ovalReveal: Effect = (el) => {
  const tween = gsap.fromTo(
    el,
    { '--oval': 14 },
    {
      '--oval': 90,
      ease: 'none',
      scrollTrigger: { trigger: el.parentElement ?? el, start: 'top 95%', end: 'center 35%', scrub: 1 },
    },
  );
  return stop(tween, el, '--oval');
};

// A pinned section sticks (by its bottom edge if it is taller than the screen)
// while the next section rises over it. CSS does the sticking; this keeps its
// height current, which CSS cannot read.
const pin: Effect = (el) => {
  el.dataset.pinned = '';
  const measure = () => el.style.setProperty('--pin-h', `${el.offsetHeight}px`);
  measure();
  const resized = new ResizeObserver(measure);
  resized.observe(el);
  return () => {
    resized.disconnect();
    delete el.dataset.pinned;
    el.style.removeProperty('--pin-h');
  };
};

const EFFECTS: [string, Effect][] = [
  ['[data-pin]', pin],
  ['[data-parallax]', parallax],
  ['.arc', arcRise],
  ['.site-footer', footerReveal],
  ['[data-oval]', ovalReveal],
];

/**
 * Starts smooth scrolling, mouse drift and the scroll effects, and keeps them in
 * step with the page: elements that appear later (data loading, a new route) get
 * their effect, and removed ones are cleaned up. Returns a function that stops it all.
 */
export function startMotion(): () => void {
  if (prefersReducedMotion()) return () => {};
  const stopScroll = startSmoothScroll();
  const stopDrift = startDrift();
  const stopCursor = startCursorLabel();
  const stopSelection = startSelectionColours();

  // Measure triggers where elements naturally sit, not where a pinned section is stuck.
  const html = document.documentElement;
  const measuring = () => html.classList.add('is-measuring');
  const measured = () => html.classList.remove('is-measuring');
  ScrollTrigger.addEventListener('refreshInit', measuring);
  ScrollTrigger.addEventListener('refresh', measured);

  const live = new Map<string, Map<HTMLElement, () => void>>(EFFECTS.map(([selector]) => [selector, new Map()]));
  const scan = (root: ParentNode) => {
    for (const [selector, effect] of EFFECTS) {
      const group = live.get(selector)!;
      const found = [...root.querySelectorAll<HTMLElement>(selector)];
      if (root instanceof HTMLElement && root.matches(selector)) found.push(root);
      for (const el of found) if (!group.has(el)) group.set(el, effect(el));
    }
  };
  const prune = () => {
    for (const group of live.values()) {
      for (const [el, cleanup] of group) {
        if (el.isConnected) continue;
        cleanup();
        group.delete(el);
      }
    }
  };

  // Page height changes as content loads, so trigger positions are re-measured.
  let timer = 0;
  const refreshSoon = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => ScrollTrigger.refresh(), 160);
  };

  scan(document);
  const added = new MutationObserver((records) => {
    let changed = false;
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        scan(node);
        changed = true;
      }
      if (record.removedNodes.length) changed = true;
    }
    if (changed) {
      prune();
      refreshSoon();
    }
  });
  added.observe(document.body, { childList: true, subtree: true });
  const resized = new ResizeObserver(refreshSoon);
  resized.observe(document.body);

  return () => {
    window.clearTimeout(timer);
    added.disconnect();
    resized.disconnect();
    for (const group of live.values()) for (const cleanup of group.values()) cleanup();
    ScrollTrigger.removeEventListener('refreshInit', measuring);
    ScrollTrigger.removeEventListener('refresh', measured);
    stopSelection();
    stopCursor();
    stopDrift();
    stopScroll();
  };
}

export { gsap, ScrollTrigger };
