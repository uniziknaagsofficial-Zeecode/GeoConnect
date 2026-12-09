import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LEVELS, SEMESTER_LABELS, isLevel, type Level } from '../../../shared/types';
import { ButtonLink } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorState, SkeletonList } from '../components/States';
import { adminApi, keys } from '../lib/api';
import { formatCompactDate, formatNumber, plural } from '../lib/format';
import { useSeo } from '../lib/useSeo';
import { AdminPageHeader } from './ui';

export function CoursesPage() {
  const [params, setParams] = useSearchParams();
  const levelParam = Number(params.get('level'));
  const level: Level | null = isLevel(levelParam) ? levelParam : null;
  const q = params.get('q') ?? '';
  const [draft, setDraft] = useState(q);
  const searchId = useId();
  useSeo('Courses');

  // Update the address (and the list) shortly after typing stops.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft.trim() === q.trim()) return;
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (draft.trim()) next.set('q', draft.trim());
          else next.delete('q');
          return next;
        },
        { replace: true },
      );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draft, q, setParams]);

  const setLevel = (value: Level | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('level', String(value));
        else next.delete('level');
        return next;
      },
      { replace: true },
    );

  const courses = useQuery({
    queryKey: [...keys.admin.courses, level, q.trim()],
    queryFn: () => adminApi.courses({ level, q: q.trim() }),
    placeholderData: keepPreviousData,
  });

  const filtered = Boolean(level || q.trim());

  return (
    <>
      <AdminPageHeader
        eyebrow="Content"
        title="Courses & PDFs"
        actions={
          <ButtonLink to="/admin/courses/new" icon="plus">
            New course
          </ButtonLink>
        }
      >
        <p>Open a course to edit its details or upload, replace and remove its PDFs.</p>
      </AdminPageHeader>

      <div className="filter-row" role="search">
        <label className="filter-search" htmlFor={searchId}>
          <Icon name="search" />
          <span className="visually-hidden">Search courses</span>
          <input
            id={searchId}
            type="search"
            className="filter-search__input"
            placeholder="Search by code or title"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <div className="chip-row" role="group" aria-label="Filter by level">
          <button
            type="button"
            className="level-chip level-chip--light"
            data-active={level === null || undefined}
            aria-pressed={level === null}
            onClick={() => setLevel(null)}
          >
            All levels
          </button>
          {LEVELS.map((item) => (
            <button
              key={item}
              type="button"
              className="level-chip level-chip--light"
              data-active={level === item || undefined}
              aria-pressed={level === item}
              onClick={() => setLevel(item)}
            >
              {item} Level
            </button>
          ))}
        </div>
      </div>

      {courses.isPending ? (
        <SkeletonList rows={6} />
      ) : courses.isError ? (
        <ErrorState error={courses.error} title="Could not load the courses" onRetry={() => courses.refetch()} />
      ) : courses.data.length === 0 ? (
        filtered ? (
          <EmptyState title="No courses match">
            <p>Try another code or title, or clear the level filter.</p>
          </EmptyState>
        ) : (
          <EmptyState
            title="No courses yet"
            action={
              <ButtonLink to="/admin/courses/new" icon="plus">
                Add the first course
              </ButtonLink>
            }
          >
            <p>Add a course, then upload its PDFs.</p>
          </EmptyState>
        )
      ) : (
        <div className={['admin-card admin-card--flush', courses.isFetching && 'is-refreshing'].filter(Boolean).join(' ')}>
          <p className="admin-card__meta admin-list-count" aria-live="polite">
            {plural(courses.data.length, 'course')}
            {level && ` in ${level} Level`}
            {q.trim() && ` matching “${q.trim()}”`}
          </p>
          <table className="data-table course-table">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Level</th>
                <th scope="col" className="num">
                  PDFs
                </th>
                <th scope="col" className="num">
                  Downloads
                </th>
                <th scope="col">Updated</th>
                <th scope="col">
                  <span className="visually-hidden">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {courses.data.map((course) => (
                <tr key={course.id}>
                  <th scope="row">
                    <Link to={`/admin/courses/${course.id}`} className="course-table__link">
                      <span className="course-table__code">{course.code}</span>
                      <span className="course-table__title">{course.title}</span>
                    </Link>
                  </th>
                  <td data-label="Level">
                    {course.level}
                    {course.semester && <span className="muted"> · {SEMESTER_LABELS[course.semester].replace(' semester', '')}</span>}
                  </td>
                  <td className="num" data-label="PDFs">
                    {course.materialCount === 0 ? <span className="tag tag--warn">None</span> : formatNumber(course.materialCount)}
                  </td>
                  <td className="num" data-label="Downloads">
                    {formatNumber(course.downloadCount)}
                  </td>
                  <td data-label="Updated">
                    <time dateTime={course.updatedAt}>{formatCompactDate(course.updatedAt)}</time>
                  </td>
                  <td className="course-table__go" aria-hidden="true">
                    <Icon name="arrowRight" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
