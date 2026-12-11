import { Link } from 'react-router';
import { MATERIAL_KIND_LABELS, type CourseSummary, type LevelSummary, type Material } from '../../../shared/types';
import { formatBytes, formatDotDate, pagesLabel, plural } from '../lib/format';
import { ButtonAnchor, Button } from './Button';
import { LEVEL_PHOTOS } from '../lib/images';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { usePreview } from './preview/PreviewContext';
import { LEVEL_TAGLINES } from './SiteHeader';

export function LevelCards({ levels }: { levels: LevelSummary[] }) {
  return (
    <ul role="list" className="level-cards">
      {levels.map((item, i) => (
        <li key={item.level} data-reveal style={{ '--i': i } as React.CSSProperties}>
          <Link to={`/levels/${item.level}`} className="level-card" data-cursor="Open">
            <span className="level-card__fill" aria-hidden="true" />
            <span className="level-card__media" aria-hidden="true">
              <Photo
                photo={LEVEL_PHOTOS[item.level]}
                sizes="(min-width: 72rem) 22vw, (min-width: 40rem) 46vw, 92vw"
                decorative
              />
            </span>
            <span className="level-card__top">
              <span className="level-card__tagline">{LEVEL_TAGLINES[item.level]}</span>
              <span className="level-card__arrow" aria-hidden="true">
                <Icon name="arrowUpRight" />
              </span>
            </span>
            <span className="level-card__number display">{item.level}</span>
            <span className="level-card__word display">Level</span>
            <span className="level-card__meta">
              {plural(item.courseCount, 'course')} · {plural(item.materialCount, 'PDF')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function CourseList({ courses }: { courses: CourseSummary[] }) {
  return (
    <ul role="list" className="course-list">
      {courses.map((course, i) => (
        <li key={course.id} data-reveal style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
          <Link to={`/courses/${course.slug}`} className="course-row">
            <span className="course-row__code display">{course.code}</span>
            <span className="course-row__body">
              <span className="course-row__title">{course.title}</span>
              {course.description && <span className="course-row__desc">{course.description}</span>}
            </span>
            <span className="course-row__meta">{plural(course.materialCount, 'PDF')}</span>
            <span className="course-row__box" aria-hidden="true">
              <Icon name="arrowRight" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function MaterialItem({ material, showCourse = false }: { material: Material; showCourse?: boolean }) {
  const preview = usePreview();
  const facts = [MATERIAL_KIND_LABELS[material.kind], formatBytes(material.sizeBytes), pagesLabel(material.pageCount)].filter(
    Boolean,
  );
  return (
    <article className="material">
      <span className="material__badge" aria-hidden="true">
        <Icon name="file" />
        <span>PDF</span>
      </span>
      <div className="material__main">
        {showCourse && (
          <p className="material__course">
            <Link to={`/courses/${material.course.slug}`}>
              <strong>{material.course.code}</strong> {material.course.title}
            </Link>
          </p>
        )}
        <h3 className="material__title">
          <button type="button" onClick={() => preview(material)}>
            {material.title}
          </button>
        </h3>
        <p className="material__facts">
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
          <span>
            Added <time dateTime={material.createdAt}>{formatDotDate(material.createdAt)}</time>
          </span>
        </p>
        <p className="material__file" title={material.fileName}>
          {material.fileName}
        </p>
      </div>
      <div className="material__actions">
        <Button variant="secondary" size="sm" icon="eye" onClick={() => preview(material)} aria-label={`Preview ${material.title}`}>
          Preview
        </Button>
        <ButtonAnchor
          variant="primary"
          size="sm"
          icon="download"
          href={material.downloadUrl}
          download={material.fileName}
          aria-label={`Download ${material.title} (PDF, ${formatBytes(material.sizeBytes)})`}
        >
          Download
        </ButtonAnchor>
      </div>
    </article>
  );
}

export function MaterialList({ materials, showCourse }: { materials: Material[]; showCourse?: boolean }) {
  return (
    <ul role="list" className="material-list">
      {materials.map((material, i) => (
        <li key={material.id} data-reveal style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
          <MaterialItem material={material} showCourse={showCourse} />
        </li>
      ))}
    </ul>
  );
}
