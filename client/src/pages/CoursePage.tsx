import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { SEMESTER_LABELS } from '../../../shared/types';
import { PageHero } from '../components/Blocks';
import { ArrowLink, ButtonLink } from '../components/Button';
import { CourseList, MaterialList } from '../components/Lists';
import { EmptyState, ErrorState, LoadingState, SkeletonList } from '../components/States';
import { ApiError, api, keys } from '../lib/api';
import { formatDate, plural } from '../lib/format';
import { useReveal } from '../lib/useReveal';
import { useSeo } from '../lib/useSeo';
import { NotFoundPage } from './NotFoundPage';

export function CoursePage() {
  const slug = (useParams().slug ?? '').toLowerCase();
  const query = useQuery({ queryKey: keys.course(slug), queryFn: () => api.course(slug) });
  const course = query.data;
  const siblings = useQuery({
    queryKey: keys.level(course?.level ?? 100),
    queryFn: () => api.level(course!.level),
    enabled: Boolean(course),
  });
  useSeo(course ? `${course.code}: ${course.title}` : null, course?.description ?? undefined);
  useReveal([course, siblings.data]);

  if (query.isError && query.error instanceof ApiError && query.error.status === 404) {
    return <NotFoundPage title="Course not found" message="That course may have been renamed or removed." />;
  }
  if (query.isPending) return <LoadingState label="Loading course" className="state--page" />;
  if (query.isError || !course) {
    return (
      <div className="container section">
        <ErrorState error={query.error} title="Couldn’t load this course" onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const others = (siblings.data?.courses ?? []).filter((item) => item.id !== course.id).slice(0, 5);
  const reportHref = `/contact?${new URLSearchParams({ kind: 'missing_material', course: course.code })}#report`;

  return (
    <>
      <PageHero
        crumbs={[
          { label: 'Home', to: '/' },
          { label: `${course.level} Level`, to: `/levels/${course.level}` },
          { label: course.code },
        ]}
        eyebrow={`${course.level} Level${course.semester ? ` · ${SEMESTER_LABELS[course.semester]}` : ''}`}
        title={<span className="course-code">{course.code}</span>}
        className="page-hero--course"
        ghost={String(course.level)}
      >
        <p className="page-hero__subtitle">{course.title}</p>
        {course.description && <p className="lede page-hero__desc">{course.description}</p>}
        <p className="page-hero__meta">
          {plural(course.materials.length, 'PDF material')} · Updated {formatDate(course.updatedAt)}
        </p>
      </PageHero>

      <section className="section section--tight" aria-labelledby="materials-title">
        <div className="container course-layout">
          <div className="course-layout__main">
            <div className="section-bar">
              <h2 id="materials-title" className="display display-heading">
                Materials
              </h2>
              <span className="section-bar__count">{course.materials.length}</span>
            </div>
            {course.materials.length === 0 ? (
              <EmptyState
                title="No materials uploaded yet"
                action={
                  <ButtonLink to={reportHref} variant="secondary" icon="flag">
                    Request materials for {course.code}
                  </ButtonLink>
                }
              >
                <p>The department hasn’t uploaded anything for this course yet.</p>
              </EmptyState>
            ) : (
              <MaterialList materials={course.materials} />
            )}
          </div>

          <aside className="course-layout__aside" aria-label="About this course">
            <div className="aside-card">
              <p className="aside-card__title">Something missing or broken?</p>
              <p className="muted">If a file won’t open, or a handout from class isn’t here, let the department know.</p>
              <ArrowLink to={reportHref}>Report a problem</ArrowLink>
            </div>
            {siblings.isPending ? (
              <SkeletonList rows={3} />
            ) : others.length > 0 ? (
              <div className="aside-more">
                <p className="aside-card__title">More {course.level} Level courses</p>
                <CourseList courses={others} />
                <ArrowLink to={`/levels/${course.level}`}>All {course.level} Level courses</ArrowLink>
              </div>
            ) : null}
          </aside>
        </div>
      </section>
    </>
  );
}
