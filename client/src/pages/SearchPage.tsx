import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LEVELS, isLevel, type Level } from '../../../shared/types';
import { Arc } from '../components/Blocks';
import { ButtonLink } from '../components/Button';
import { CourseList, MaterialList } from '../components/Lists';
import { SearchBar } from '../components/SearchBar';
import { SplitWords } from '../components/SplitWords';
import { EmptyState, ErrorState, SkeletonList } from '../components/States';
import { api, keys } from '../lib/api';
import { plural } from '../lib/format';
import { useReveal } from '../lib/useReveal';
import { useSeo } from '../lib/useSeo';

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').slice(0, 100);
  const levelValue = Number(params.get('level'));
  const level: Level | null = isLevel(levelValue) ? levelValue : null;
  const [draft, setDraft] = useState({ q, level });
  const timer = useRef<number | undefined>(undefined);

  useSeo(q ? `Search: ${q}` : 'Search courses and materials');

  const update = (nextQ: string, nextLevel: Level | null, delay: number) => {
    setDraft({ q: nextQ, level: nextLevel });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const next = new URLSearchParams();
      if (nextQ.trim()) next.set('q', nextQ.trim());
      if (nextLevel) next.set('level', String(nextLevel));
      setParams(next, { replace: true });
    }, delay);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Back/forward changes the URL: follow it, unless it only differs by spacing the user is still typing.
  useEffect(() => {
    setDraft((current) => (current.q.trim() === q && current.level === level ? current : { q, level }));
  }, [q, level]);

  const active = Boolean(q.trim() || level);
  const results = useQuery({
    queryKey: keys.search(q.trim(), level),
    queryFn: ({ signal }) => api.search(q.trim(), level, signal),
    enabled: active,
    placeholderData: keepPreviousData,
  });
  useReveal([results.data]);

  const data = active ? results.data : undefined;
  const total = (data?.courses.length ?? 0) + (data?.materials.length ?? 0);
  const stale = results.isFetching && results.isPlaceholderData;

  return (
    <>
      <section className="search-hero on-dark">
        <div className="container search-hero__inner">
          <h1 className="display display-huge">
            <SplitWords>
              Find your <span className="hl">materials</span>
            </SplitWords>
          </h1>
          <p className="lede muted">Search by course code (GPH 101), course title or the name of a document.</p>
          <SearchBar
            initialQuery={draft.q}
            initialLevel={draft.level}
            showLevel={false}
            autoFocus={!q}
            onChange={(nextQ, nextLevel) => update(nextQ, nextLevel, 280)}
          />
          <div className="level-filter" role="radiogroup" aria-label="Filter by level">
            {[null, ...LEVELS].map((item) => {
              const checked = draft.level === item;
              return (
                <button
                  key={item ?? 'all'}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  className="level-chip"
                  data-active={checked || undefined}
                  onClick={() => update(draft.q, item, 0)}
                >
                  {item ? `${item} Level` : 'All levels'}
                </button>
              );
            })}
          </div>
        </div>
        <Arc tone="bone" />
      </section>

      <section className="section section--tight search-results" aria-busy={results.isFetching || undefined}>
        <div className="container">
          {!active ? (
            <EmptyState title="Start with a course code or title">
              <p>
                For example <Link to="/search?q=GPH%20101">GPH 101</Link>, “seismology” or “lab manual”. Or browse a level:
              </p>
              <div className="chip-row">
                {LEVELS.map((item) => (
                  <Link key={item} to={`/levels/${item}`} className="level-chip level-chip--light">
                    {item} Level
                  </Link>
                ))}
              </div>
            </EmptyState>
          ) : results.isPending ? (
            <SkeletonList rows={5} />
          ) : results.isError ? (
            <ErrorState error={results.error} title="Search failed" onRetry={() => void results.refetch()} />
          ) : total === 0 ? (
            <EmptyState
              title={q ? `Nothing found for “${q}”` : 'No courses at this level yet'}
              action={
                <ButtonLink
                  to={`/contact?${new URLSearchParams({ kind: 'missing_material', course: q })}#report`}
                  variant="secondary"
                  icon="flag"
                >
                  Report a missing material
                </ButtonLink>
              }
            >
              <ul className="tips">
                <li>Check the course code, for example GPH 101.</li>
                <li>Try fewer or different words.</li>
                {level && (
                  <li>
                    <button type="button" className="text-button" onClick={() => update(draft.q, null, 0)}>
                      Search all levels instead
                    </button>
                  </li>
                )}
              </ul>
            </EmptyState>
          ) : (
            <div className={stale ? 'is-stale' : undefined}>
              <p className="results-summary" aria-live="polite">
                {plural(data?.courses.length ?? 0, 'course')} and {plural(data?.materials.length ?? 0, 'material')}
                {q ? ` for “${q}”` : ''}
                {level ? ` in ${level} Level` : ''}
              </p>
              {data && data.courses.length > 0 && (
                <div className="results-group">
                  <h2 className="results-group__title display display-heading">Courses</h2>
                  <CourseList courses={data.courses} />
                </div>
              )}
              {data && data.materials.length > 0 && (
                <div className="results-group">
                  <h2 className="results-group__title display display-heading">Materials</h2>
                  <MaterialList materials={data.materials} showCourse />
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
