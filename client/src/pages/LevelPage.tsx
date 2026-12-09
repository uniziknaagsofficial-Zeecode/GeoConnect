import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { NavLink, useParams } from 'react-router';
import { LEVELS, SEMESTER_LABELS, isLevel, type CourseSummary, type Level } from '../../../shared/types';
import { PageHero, SplitSection } from '../components/Blocks';
import { ButtonLink } from '../components/Button';
import { Icon } from '../components/Icon';
import { CourseList } from '../components/Lists';
import { LEVEL_TAGLINES } from '../components/SiteHeader';
import { EmptyState, ErrorState, SkeletonList } from '../components/States';
import { api, keys } from '../lib/api';
import { LEVEL_PHOTOS } from '../lib/images';
import { plural } from '../lib/format';
import { useReveal } from '../lib/useReveal';
import { useSeo } from '../lib/useSeo';
import { NotFoundPage } from './NotFoundPage';

function groupBySemester(courses: CourseSummary[]) {
  const groups: { key: string; label: string; courses: CourseSummary[] }[] = [];
  for (const course of courses) {
    const key = String(course.semester ?? 'other');
    const label = course.semester ? SEMESTER_LABELS[course.semester] : 'Other courses';
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, label, courses: [] };
      groups.push(group);
    }
    group.courses.push(course);
  }
  return groups;
}

function matches(course: CourseSummary, filter: string) {
  const needle = filter.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!needle) return true;
  const compact = needle.replace(/\s/g, '');
  return (
    course.code.toLowerCase().replace(/\s/g, '').includes(compact) ||
    course.title.toLowerCase().includes(needle) ||
    (course.description ?? '').toLowerCase().includes(needle)
  );
}

export function LevelPage() {
  const params = useParams();
  const value = Number(params.level);
  if (!isLevel(value)) return <NotFoundPage />;
  return <LevelView key={value} level={value} />;
}

function LevelView({ level }: { level: Level }) {
  const query = useQuery({ queryKey: keys.level(level), queryFn: () => api.level(level) });
  const [filter, setFilter] = useState('');
  useSeo(`${level} Level courses`, `All ${level} Level courses and their lecture materials.`);

  const courses = query.data?.courses ?? [];
  const visible = useMemo(() => courses.filter((course) => matches(course, filter)), [courses, filter]);
  const groups = useMemo(() => groupBySemester(visible), [visible]);
  const materialCount = courses.reduce((sum, course) => sum + course.materialCount, 0);
  useReveal([query.data, filter]);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: `${level} Level` }]}
        eyebrow={LEVEL_TAGLINES[level]}
        ghost={String(level)}
        photo={LEVEL_PHOTOS[level]}
        title={
          <>
            <span className="hl">{level}</span> Level
          </>
        }
      >
        <p className="page-hero__meta">
          {query.data ? `${plural(courses.length, 'course')} · ${plural(materialCount, 'PDF material')}` : ' '}
        </p>
        <nav className="level-switch" aria-label="Other levels">
          {LEVELS.map((item) => (
            <NavLink key={item} to={`/levels/${item}`} className="level-switch__item">
              {item}
            </NavLink>
          ))}
        </nav>
      </PageHero>

      <section className="section section--tight">
        <div className="container">
          {query.isPending ? (
            <SkeletonList rows={6} />
          ) : query.isError ? (
            <ErrorState error={query.error} title="Couldn’t load this level" onRetry={() => void query.refetch()} />
          ) : courses.length === 0 ? (
            <EmptyState
              title={`No ${level} Level courses yet`}
              action={
                <ButtonLink to={`/contact?kind=missing_material#report`} variant="secondary" icon="flag">
                  Tell the department
                </ButtonLink>
              }
            >
              <p>Courses for this level haven’t been added. If you expected to find one here, let us know.</p>
            </EmptyState>
          ) : (
            <>
              <div className="filter-bar">
                <label className="filter-input">
                  <Icon name="search" />
                  <span className="visually-hidden">Filter {level} Level courses</span>
                  <input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder={`Filter ${level} Level courses by code or title`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <p className="filter-bar__count" aria-live="polite">
                  {filter ? `${plural(visible.length, 'course')} match` : plural(courses.length, 'course')}
                </p>
              </div>
              {groups.length === 0 ? (
                <EmptyState title="No courses match that filter">
                  <p>
                    Try a course code like “{courses[0]?.code}”, or{' '}
                    <button type="button" className="text-button" onClick={() => setFilter('')}>
                      clear the filter
                    </button>
                    .
                  </p>
                </EmptyState>
              ) : (
                groups.map((group) => (
                  <SplitSection key={group.key} heading={group.label} className="split--level">
                    <CourseList courses={group.courses} />
                  </SplitSection>
                ))
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
