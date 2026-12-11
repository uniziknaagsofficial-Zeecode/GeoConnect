import { Link } from 'react-router';
import { LEVELS } from '../../../shared/types';
import { ButtonLink } from '../components/Button';
import { SearchBar } from '../components/SearchBar';
import { SplitWords } from '../components/SplitWords';
import { useSeo } from '../lib/useSeo';

export function NotFoundPage({
  title = 'Page not found',
  message = 'The page you were looking for isn’t here. It may have moved, or the link may be mistyped.',
}: {
  title?: string;
  message?: string;
}) {
  useSeo(title);
  return (
    <section className="not-found section">
      <div className="container not-found__inner">
        <p className="not-found__code display" aria-hidden="true">
          404
        </p>
        <svg className="not-found__flatline" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d="M0 20h250l8-14 10 28 8-14h324" />
        </svg>
        <h1 className="display display-title">
          <SplitWords>{title}</SplitWords>
        </h1>
        <p className="lede muted">{message}</p>
        <SearchBar className="not-found__search" />
        <div className="chip-row">
          {LEVELS.map((level) => (
            <Link key={level} to={`/levels/${level}`} className="level-chip level-chip--light">
              {level} Level
            </Link>
          ))}
        </div>
        <ButtonLink to="/" variant="secondary" icon="arrowLeft">
          Back to the homepage
        </ButtonLink>
      </div>
    </section>
  );
}
