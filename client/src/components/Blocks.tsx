// Small layout pieces shared by the public pages.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { formatNumber } from '../lib/format';
import type { Photo as PhotoData } from '../lib/images';
import { Photo } from './Photo';
import { SplitWords } from './SplitWords';

export type Tone = 'bone' | 'bone-50' | 'green' | 'deep';

/** The references' rising dome between colour-blocked sections. Fill = the next section's colour. */
export function Arc({ tone }: { tone: Tone }) {
  return (
    <svg className={`arc arc--${tone}`} viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M0 96V82C260 26 480 0 720 0s460 26 720 82v14Z" />
    </svg>
  );
}

export interface Crumb {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <ol role="list">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`}>
            {item.to && i < items.length - 1 ? (
              <Link to={item.to}>{item.label}</Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined}>{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Compact coloured header for inner pages. It holds still while the page's first section rises over it. */
export function PageHero({
  crumbs,
  eyebrow,
  title,
  children,
  ghost,
  photo,
  aside,
  className,
}: {
  crumbs?: Crumb[];
  eyebrow?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  /** Oversized outlined text behind the hero, e.g. the level number. */
  ghost?: string;
  /** Background photo, faded into the hero colour behind the text. */
  photo?: PhotoData;
  /** Decorative artwork beside the title on wide screens. */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={['page-hero on-dark', photo && 'page-hero--photo', aside && 'page-hero--aside', className].filter(Boolean).join(' ')}
      data-pin
    >
      {photo && (
        <div className="page-hero__media" aria-hidden="true" data-parallax="14" data-parallax-from="top">
          <Photo photo={photo} sizes="(min-width: 64rem) 64vw, 100vw" eager decorative />
        </div>
      )}
      {ghost && (
        <span
          className="page-hero__ghost display outline-text"
          aria-hidden="true"
          data-parallax="22"
          data-parallax-from="top"
          data-drift
        >
          {ghost}
        </span>
      )}
      <div className="container page-hero__inner">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {eyebrow && <p className="eyebrow page-hero__eyebrow">{eyebrow}</p>}
        <h1 className="display display-huge page-hero__title">
          <SplitWords>{title}</SplitWords>
        </h1>
        {children && <div className="page-hero__body">{children}</div>}
      </div>
      {aside && (
        <div className="page-hero__aside" aria-hidden="true">
          {aside}
        </div>
      )}
    </section>
  );
}

/** Animates a number up from zero when it scrolls into view. */
export function CountUp({ value, duration = 1400 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      setShown(value);
      return;
    }
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 4);
          setShown(Math.round(value * eased));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  return (
    <span ref={ref} className="count-up">
      <span aria-hidden="true">{formatNumber(shown)}</span>
      <span className="visually-hidden">{formatNumber(value)}</span>
    </span>
  );
}

/** Sticky heading on the left, content on the right (Woonpact's list layout). */
export function SplitSection({
  id,
  heading,
  aside,
  children,
  className,
}: {
  id?: string;
  heading: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={['split', className].filter(Boolean).join(' ')}>
      <div className="split__aside">
        <div className="split__sticky">
          <h2 className="display display-title" id={id} data-reveal>
            <SplitWords>{heading}</SplitWords>
          </h2>
          {aside}
        </div>
      </div>
      <div className="split__main">{children}</div>
    </div>
  );
}
