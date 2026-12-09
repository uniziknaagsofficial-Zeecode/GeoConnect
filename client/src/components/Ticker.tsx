import { Fragment } from 'react';
import { CORE_MESSAGE } from '../content';

function Burst() {
  return (
    <svg className="ticker__burst" viewBox="0 0 40 24" aria-hidden="true" focusable="false">
      <path d="M0 12h9l3-7 4 15 4-17 4 15 3-9 2 3h11" />
    </svg>
  );
}

/** The core message as a scrolling band of alternating solid and outlined type. */
export function Ticker({ className }: { className?: string }) {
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
    <section className={['ticker', className].filter(Boolean).join(' ')} aria-label="Our promise">
      <p className="visually-hidden">{CORE_MESSAGE.join('. ')}.</p>
      <div className="ticker__track display" aria-hidden="true">
        {group(0)}
        {group(1)}
      </div>
    </section>
  );
}
