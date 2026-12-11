import { useLayoutEffect, useRef, useState } from 'react';
import { finishIntro, gsap, shouldPlayIntro } from '../lib/motion';
import { SeismicTrace } from './Seismic';

const WORD = 'GeoConnect';

/**
 * The opening curtain, after the reference sites' loaders: the name rises letter
 * by letter while a seismic trace draws, then the curtain lifts off the page.
 * Plays once per browser session, never with reduced motion, and any click or
 * key press hurries it along.
 */
export function Intro() {
  const [show, setShow] = useState(shouldPlayIntro);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!show || !el) return;
    const html = document.documentElement;
    html.classList.add('is-intro');

    let timeline: gsap.core.Timeline | undefined;
    const ctx = gsap.context(() => {
      const chars = el.querySelectorAll('.intro__char');
      timeline = gsap
        .timeline({ defaults: { ease: 'expo.out' }, onComplete: () => setShow(false) })
        .from('.intro__logo', { autoAlpha: 0, scale: 0.7, duration: 0.9 }, 0.05)
        .from(chars, { yPercent: 120, duration: 0.9, stagger: 0.035 }, 0.12)
        .fromTo('.intro__trace path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut' }, 0.1)
        .from('.intro__bar', { scaleX: 0, duration: 1.3, ease: 'power2.inOut' }, 0.1)
        .to(chars, { yPercent: -120, duration: 0.45, stagger: 0.018, ease: 'power3.in' }, 1.45)
        .to('.intro__logo, .intro__trace', { autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, 1.5)
        .to('.intro__bar', { scaleX: 0, transformOrigin: '100% 50%', duration: 0.5, ease: 'power3.inOut' }, 1.6)
        // The page's own entrance plays as the curtain lifts.
        .add(finishIntro, 1.8)
        .to(el, { yPercent: -101, duration: 1.05, ease: 'expo.inOut' }, 1.75);
    }, el);

    const hurry = () => timeline?.timeScale(4);
    window.addEventListener('pointerdown', hurry);
    window.addEventListener('keydown', hurry);
    return () => {
      window.removeEventListener('pointerdown', hurry);
      window.removeEventListener('keydown', hurry);
      ctx.revert();
      html.classList.remove('is-intro');
    };
  }, [show]);

  if (!show) return null;
  return (
    <div ref={root} className="intro on-deep" aria-hidden="true">
      <div className="intro__inner">
        <img src="/department-logo.svg" alt="" width={72} height={72} className="intro__logo" />
        <p className="intro__word display">
          {[...WORD].map((char, i) => (
            <span key={i} className="intro__mask">
              <span className={`intro__char${i >= 3 ? ' hl' : ''}`}>{char}</span>
            </span>
          ))}
        </p>
        <SeismicTrace className="intro__trace" seed={7} strokeWidth={2} />
      </div>
      <span className="intro__bar" />
    </div>
  );
}
