import { Fragment, useEffect, useRef } from 'react';
import { CORE_MESSAGE } from '../content';
import { gsap, prefersReducedMotion, ScrollTrigger } from '../lib/motion';

function Burst() {
  return (
    <svg className="ticker__burst" viewBox="0 0 40 24" aria-hidden="true" focusable="false">
      <path d="M0 12h9l3-7 4 15 4-17 4 15 3-9 2 3h11" />
    </svg>
  );
}

/**
 * The core message as a scrolling band of alternating solid and outlined type.
 * As in the reference marquee, it runs the way you scroll, speeds up while you
 * scroll, and drifts sideways with the page. Hovering it stops it.
 */
export function Ticker({ className }: { className?: string }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    const track = section?.querySelector<HTMLElement>('.ticker__track');
    if (!section || !track || prefersReducedMotion()) return;
    section.dataset.js = '';

    // Start mid-way through an endless loop so it can also run backwards.
    const loop = gsap.to(track, { xPercent: -50, duration: 50, ease: 'none', repeat: -1 }).totalProgress(0.5);
    let direction = 1;
    let hovered = false;
    const settle = () =>
      gsap.to(loop, { timeScale: hovered ? 0 : direction, duration: hovered ? 0.6 : 1.2, ease: 'power2.out', overwrite: true });

    const scroll = ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        direction = self.direction;
        if (hovered) return;
        const boost = Math.min(Math.abs(self.getVelocity()) / 220, 7);
        gsap.to(loop, { timeScale: direction * (1 + boost), duration: 0.25, overwrite: true, onComplete: settle });
      },
    });
    const drift = gsap.fromTo(
      track,
      { x: () => window.innerWidth * 0.06 },
      {
        x: () => window.innerWidth * -0.06,
        ease: 'none',
        scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
      },
    );

    const enter = () => {
      hovered = true;
      settle();
    };
    const leave = () => {
      hovered = false;
      settle();
    };
    section.addEventListener('pointerenter', enter);
    section.addEventListener('pointerleave', leave);
    return () => {
      section.removeEventListener('pointerenter', enter);
      section.removeEventListener('pointerleave', leave);
      scroll.kill();
      drift.scrollTrigger?.kill();
      drift.kill();
      loop.kill();
      gsap.set(track, { clearProps: 'transform' });
      delete section.dataset.js;
    };
  }, []);

  const group = (copy: number) => (
    <div className="ticker__group" key={copy}>
      {CORE_MESSAGE.map((phrase, i) => (
        <Fragment key={phrase}>
          <span className={i % 2 === 1 ? 'outline-text' : undefined}>{phrase}</span>
          <Burst />
        </Fragment>
      ))}
    </div>
  );

  return (
    <section ref={root} className={['ticker', className].filter(Boolean).join(' ')} aria-label="Our promise">
      <p className="visually-hidden">{CORE_MESSAGE.join('. ')}.</p>
      <div className="ticker__track display" aria-hidden="true">
        {group(0)}
        {group(1)}
      </div>
    </section>
  );
}
