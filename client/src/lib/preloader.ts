// Plays the preloader that index.html shows while the app downloads, after the
// Woonpact Gent loader: the logo fills in as the bar runs, "Please wait" swaps
// letter by letter to "Welcome!", then the panel lifts away on a curved hem (the
// Good Vibes arcs), and the page's own entrance starts as it goes.
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);
const EASE = CustomEase.create('loader', '0.65, 0.01, 0.05, 0.99');

/** Ends the intro state: the header drops in and paused page entrances play. */
function finishIntro() {
  document.documentElement.classList.remove('is-intro');
}

/** Wraps each character in its own span so the letters can move one by one. */
function splitChars(el: HTMLElement): HTMLElement[] {
  const text = el.textContent ?? '';
  el.textContent = '';
  el.style.overflow = 'hidden';
  return [...text].map((char) => {
    const span = document.createElement('span');
    span.textContent = char === ' ' ? ' ' : char;
    span.style.display = 'inline-block';
    el.append(span);
    return span;
  });
}

const settled = (el: Element | null | undefined) =>
  Promise.all((el?.getAnimations?.() ?? []).map((animation) => animation.finished)).then(
    () => undefined,
    () => undefined,
  );

let started = false;

export function runPreloader() {
  if (started) return;
  started = true;
  const html = document.documentElement;
  const root = document.getElementById('preloader');
  if (!root || !html.classList.contains('is-intro')) {
    root?.remove();
    finishIntro();
    return;
  }

  const bg = root.querySelector<HTMLElement>('.preloader__bg')!;
  const hem = root.querySelector<HTMLElement>('.preloader__hem')!;
  const bar = root.querySelector<HTMLElement>('.preloader__bar')!;
  const container = root.querySelector<HTMLElement>('.preloader__container')!;
  const [wait, welcome] = root.querySelectorAll<HTMLElement>('.preloader__text-el');
  let welcomeChars: HTMLElement[] = [];
  let exitTimeline: gsap.core.Timeline | null = null;

  const swap = () =>
    new Promise<void>((resolve) => {
      if (!wait || !welcome || exitTimeline) return resolve();
      wait.style.animation = 'none';
      const out = splitChars(wait);
      welcomeChars = splitChars(welcome);
      gsap.set(welcomeChars, { yPercent: 125, autoAlpha: 0 });
      welcome.style.visibility = 'visible';
      gsap
        .timeline({ defaults: { ease: EASE }, onComplete: resolve })
        .to(out, { yPercent: -125, autoAlpha: 0, duration: 0.4, stagger: 0.02 }, '+=0.3')
        .to(welcomeChars, { yPercent: 0, autoAlpha: 1, duration: 0.6, stagger: 0.02 }, '<');
    });

  const exit = () => {
    if (exitTimeline) return;
    // Keep the panel on screen once the intro class goes.
    root.dataset.leaving = '';
    for (const el of root.querySelectorAll<HTMLElement>('.preloader__bar, .preloader__logo-reveal, .preloader__logo-item')) {
      el.style.animation = 'none';
    }
    gsap.set(bar, { scaleX: 1 });
    const lift = () => -(window.innerHeight + hem.offsetHeight + 2);
    exitTimeline = gsap
      .timeline({ defaults: { ease: EASE }, onComplete: () => root.remove() })
      .to(welcomeChars, { yPercent: -125, autoAlpha: 0, duration: 0.4, stagger: 0.02 }, 0)
      .to(container, { autoAlpha: 0, duration: 0.5 }, welcomeChars.length ? 0.45 : 0)
      .to(bar, { scaleX: 0, transformOrigin: '100% 50%', duration: 0.5 }, '<')
      .to(bg, { y: lift, duration: 1.15, force3D: true }, '<')
      .fromTo(hem, { scaleY: 1 }, { scaleY: 0.3, duration: 1.15 }, '<')
      .add(finishIntro, '<+0.2');
  };

  // Later pages of a visit skip the "Please wait" swap (see public/preloader.js).
  const greet = html.classList.contains('is-intro-fast')
    ? settled(welcome).then(() => {
        if (welcome && !exitTimeline) welcomeChars = splitChars(welcome);
      })
    : settled(wait).then(swap);
  const ready = Promise.all([greet, settled(bar), document.fonts?.ready ?? Promise.resolve()]);
  ready.then(exit, exit);

  // A click or key press hurries it along.
  const hurry = () => {
    if (exitTimeline) exitTimeline.timeScale(2.5);
    else exit();
    window.removeEventListener('pointerdown', hurry);
    window.removeEventListener('keydown', hurry);
  };
  window.addEventListener('pointerdown', hurry);
  window.addEventListener('keydown', hurry);
}
