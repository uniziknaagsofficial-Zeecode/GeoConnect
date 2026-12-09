// Server-side page metadata, so search engines and link previews see a real
// title and description for every page even before the React app runs.
import { LEVELS, isLevel, type SiteSettings } from '../shared/types.js';
import type { Queryable } from './db/database.js';
import { escapeHtml } from './http.js';
import { getCourseBySlug } from './services/catalog.js';
import { getSettings } from './services/settings.js';

export interface PageMeta {
  title: string;
  description: string;
  /** Path for the canonical link; null for pages that shouldn't be indexed. */
  canonicalPath: string | null;
  status: number;
  jsonLd?: Record<string, unknown>;
}

const SITE_NAME = 'GeoConnect';

function brand(settings: SiteSettings): string {
  return settings.universityName ? `${settings.departmentName}, ${settings.universityName}` : settings.departmentName;
}

export async function metaForPath(db: Queryable, pathname: string): Promise<PageMeta> {
  const settings = await getSettings(db);
  const department = brand(settings);
  const path = pathname.replace(/\/+$/, '') || '/';

  if (path === '/') {
    return {
      title: `${SITE_NAME} · ${settings.departmentName} academic resources`,
      description: `Course notes, lecture slides and handouts for 100 to 400 Level students in the ${department}. Preview and download PDFs in one place.`,
      canonicalPath: '/',
      status: 200,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: `${SITE_NAME} · ${settings.departmentName}`,
        potentialAction: {
          '@type': 'SearchAction',
          target: '/search?q={search_term_string}',
          'query-input': 'required name=search_term_string',
        },
      },
    };
  }

  const levelMatch = path.match(/^\/levels\/(\d{3})$/);
  if (levelMatch) {
    const level = Number(levelMatch[1]);
    if (isLevel(level)) {
      return {
        title: `${level} Level courses · ${SITE_NAME}`,
        description: `All ${level} Level courses in the ${department}, with lecture notes and other PDF materials to preview and download.`,
        canonicalPath: `/levels/${level}`,
        status: 200,
      };
    }
  }

  const courseMatch = path.match(/^\/courses\/([a-z0-9-]+)$/i);
  if (courseMatch?.[1]) {
    const course = await getCourseBySlug(db, courseMatch[1].toLowerCase());
    if (course) {
      const count = course.materials.length;
      const materials = count === 1 ? '1 PDF' : `${count} PDFs`;
      return {
        title: `${course.code}: ${course.title} · ${SITE_NAME}`,
        description:
          course.description?.slice(0, 155) ??
          `${course.code} ${course.title} (${course.level} Level) course materials: ${materials} to preview and download.`,
        canonicalPath: `/courses/${course.slug}`,
        status: 200,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: course.title,
          courseCode: course.code,
          ...(course.description ? { description: course.description } : {}),
          provider: { '@type': 'CollegeOrUniversity', name: department },
        },
      };
    }
  }

  const fixed: Record<string, Omit<PageMeta, 'status'>> = {
    '/search': {
      title: `Search courses and materials · ${SITE_NAME}`,
      description: `Search ${department} courses by code or title and find lecture notes quickly.`,
      canonicalPath: null,
    },
    '/references': {
      title: `Study references · ${SITE_NAME}`,
      description: 'Diagrams and charts for geophysics students: seismic waves, refraction, gravity, magnetics, resistivity, plate tectonics, rocks and geologic time.',
      canonicalPath: '/references',
    },
    '/about': {
      title: `About · ${SITE_NAME}`,
      description: `About the ${department} and its academic resource hub.`,
      canonicalPath: '/about',
    },
    '/contact': {
      title: `Contact and report a problem · ${SITE_NAME}`,
      description: `Contact the ${department}, or report a broken link or missing course material.`,
      canonicalPath: '/contact',
    },
  };
  const known = fixed[path];
  if (known) return { ...known, status: 200 };

  if (path === '/admin' || path.startsWith('/admin/')) {
    return { title: `Admin · ${SITE_NAME}`, description: 'Resource hub administration.', canonicalPath: null, status: 200 };
  }

  return {
    title: `Page not found · ${SITE_NAME}`,
    description: 'That page does not exist.',
    canonicalPath: null,
    status: 404,
  };
}

/** Tags for <head>, replacing the <!--app-head--> marker in index.html. */
export function renderHead(meta: PageMeta, siteUrl: string): string {
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:image" content="${escapeHtml(siteUrl)}/social-card.jpg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="A drilling rig silhouetted against an orange sky at dusk" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (meta.canonicalPath) {
    const url = `${siteUrl}${meta.canonicalPath === '/' ? '/' : meta.canonicalPath}`;
    tags.push(`<link rel="canonical" href="${escapeHtml(url)}" />`, `<meta property="og:url" content="${escapeHtml(url)}" />`);
  } else {
    tags.push('<meta name="robots" content="noindex" />');
  }
  if (meta.jsonLd) {
    // Escape "<" so course text can never close the script element.
    const json = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');
    tags.push(`<script type="application/ld+json">${json}</script>`);
  }
  return tags.join('\n    ');
}

export const SITEMAP_STATIC_PATHS = ['/', ...LEVELS.map((level) => `/levels/${level}`), '/references', '/about', '/contact'];
