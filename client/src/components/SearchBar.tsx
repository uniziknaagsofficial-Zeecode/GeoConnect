import { useEffect, useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { LEVELS, isLevel, type Level } from '../../../shared/types';
import { Button } from './Button';
import { Icon } from './Icon';
import { Select, type SelectOption } from './Select';

export function searchHref(q: string, level: Level | null): string {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (level) params.set('level', String(level));
  const query = params.toString();
  return query ? `/search?${query}` : '/search';
}

const LEVEL_OPTIONS: SelectOption[] = [
  { value: '', text: 'All levels' },
  ...LEVELS.map((level) => ({
    value: String(level),
    text: `${level} Level`,
    label: (
      <>
        <span className="select__num">{level}</span> Level
      </>
    ),
  })),
];

interface SearchBarProps {
  initialQuery?: string;
  initialLevel?: Level | null;
  /** Called on every change (live search). Without it, submitting navigates to /search. */
  onChange?: (q: string, level: Level | null) => void;
  variant?: 'hero' | 'page';
  /** Hide the level dropdown when the page shows its own level filter. */
  showLevel?: boolean;
  autoFocus?: boolean;
  className?: string;
}

export function SearchBar({
  initialQuery = '',
  initialLevel = null,
  onChange,
  variant = 'page',
  showLevel = true,
  autoFocus,
  className,
}: SearchBarProps) {
  const navigate = useNavigate();
  const [q, setQ] = useState(initialQuery);
  const [level, setLevel] = useState<Level | null>(initialLevel);
  const inputId = useId();
  const levelId = useId();

  // Follow outside changes (e.g. back/forward on the search page).
  useEffect(() => setQ(initialQuery), [initialQuery]);
  useEffect(() => setLevel(initialLevel), [initialLevel]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (onChange) onChange(q, level);
    else navigate(searchHref(q, level));
  };

  return (
    <form role="search" className={['searchbar', `searchbar--${variant}`, className].filter(Boolean).join(' ')} onSubmit={submit}>
      <label htmlFor={inputId} className="visually-hidden">
        Search by course code, course title or material name
      </label>
      <div className="searchbar__field">
        <Icon name="search" className="searchbar__icon" />
        <input
          id={inputId}
          type="search"
          name="q"
          value={q}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder="Course code or title, e.g. GPH 101"
          onChange={(event) => {
            setQ(event.target.value);
            onChange?.(event.target.value, level);
          }}
        />
      </div>
      <label htmlFor={levelId} className="visually-hidden">
        Filter by level
      </label>
      <div className="searchbar__select" hidden={!showLevel}>
        <Select
          id={levelId}
          label="Filter by level"
          value={level ? String(level) : ''}
          options={LEVEL_OPTIONS}
          onChange={(value) => {
            const number = Number(value);
            const next = isLevel(number) ? number : null;
            setLevel(next);
            onChange?.(q, next);
          }}
        />
      </div>
      <Button type="submit" className="searchbar__submit" icon="arrowRight" iconAfter>
        Search
      </Button>
    </form>
  );
}
