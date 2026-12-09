import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Level, MaterialKind, Semester } from '../../shared/types.js';
import { courseSlug } from '../../shared/types.js';
import type { Database } from '../db/database.js';
import { GEOPHYSICS_DEPARTMENT } from '../db/seed.js';
import { materialStorageKey, type FileStorage } from '../storage/fileStorage.js';
import { inspectPdf } from '../storage/pdf.js';
import { createSamplePdf } from './samplePdf.js';

interface DemoMaterial {
  title: string;
  kind: MaterialKind;
  pages: number;
}

interface DemoCourse {
  code: string;
  title: string;
  level: Level;
  semester: Semester;
  description: string;
  materials: DemoMaterial[];
}

const notes = (title: string, pages = 6): DemoMaterial => ({ title, kind: 'notes', pages });
const slides = (title: string, pages = 8): DemoMaterial => ({ title, kind: 'slides', pages });
const handout = (title: string, pages = 3): DemoMaterial => ({ title, kind: 'handout', pages });

export const DEMO_COURSES: DemoCourse[] = [
  {
    code: 'GPH 101',
    title: 'Introduction to Geophysics',
    level: 100,
    semester: 1,
    description: 'What geophysics is, the physical properties of rocks, and an overview of the main survey methods.',
    materials: [notes('Lecture notes: weeks 1–4'), slides('Overview of geophysical methods'), handout('Tutorial sheet 1')],
  },
  {
    code: 'GPH 102',
    title: 'Physics of the Earth',
    level: 100,
    semester: 2,
    description: 'The Earth’s structure, gravity, magnetism and heat, and how we measure them.',
    materials: [notes('Lecture notes: the Earth’s interior', 9), handout('Past questions')],
  },
  {
    code: 'GLY 101',
    title: 'Introduction to Geology',
    level: 100,
    semester: 1,
    description: 'Minerals, rocks and the rock cycle, for students starting geophysics.',
    materials: [slides('Minerals and rocks')],
  },
  {
    code: 'GPH 201',
    title: 'Elements of Seismology',
    level: 200,
    semester: 1,
    description: 'Elastic waves, earthquake sources, seismometers and reading seismograms.',
    materials: [notes('Seismic waves and propagation', 10), slides('Reading a seismogram'), handout('Lab 2: locating an epicentre')],
  },
  {
    code: 'GPH 203',
    title: 'Gravity and Magnetic Methods I',
    level: 200,
    semester: 1,
    description: 'Gravity and magnetic surveying, corrections and simple interpretation.',
    materials: [notes('Gravity corrections'), slides('Magnetic surveying')],
  },
  {
    code: 'GPH 204',
    title: 'Electrical Methods in Geophysics',
    level: 200,
    semester: 2,
    description: 'Resistivity and induced polarisation surveys for groundwater and engineering.',
    materials: [notes('Resistivity sounding', 7)],
  },
  {
    code: 'GPH 301',
    title: 'Seismic Refraction and Reflection',
    level: 300,
    semester: 1,
    description: 'Acquisition geometry, travel-time analysis and an introduction to reflection imaging.',
    materials: [notes('Refraction travel-time methods', 12), slides('Reflection acquisition'), handout('Assignment 1')],
  },
  {
    code: 'GPH 305',
    title: 'Geophysical Data Processing',
    level: 300,
    semester: 1,
    description: 'Sampling, filtering and Fourier methods applied to geophysical data.',
    materials: [notes('Fourier transforms and filtering', 8)],
  },
  {
    code: 'GPH 302',
    title: 'Electromagnetic Methods',
    level: 300,
    semester: 2,
    description: 'Frequency- and time-domain electromagnetic surveying and interpretation.',
    materials: [slides('EM induction basics'), handout('Field exercise brief')],
  },
  {
    code: 'GPH 310',
    title: 'Field Geophysics',
    level: 300,
    semester: 2,
    description: 'Planning, safety and data collection for geophysical fieldwork.',
    materials: [handout('Field safety checklist', 2), notes('Field log template', 4)],
  },
  {
    code: 'GPH 401',
    title: 'Petroleum Geophysics',
    level: 400,
    semester: 1,
    description: 'Seismic interpretation, well logs and prospect evaluation.',
    materials: [notes('Seismic interpretation workflow', 11), slides('Well log analysis')],
  },
  {
    code: 'GPH 403',
    title: 'Hydrogeophysics',
    level: 400,
    semester: 1,
    description: 'Geophysical methods for finding and managing groundwater.',
    materials: [notes('Aquifer characterisation'), handout('Case study reading list')],
  },
  {
    code: 'GPH 402',
    title: 'Engineering and Environmental Geophysics',
    level: 400,
    semester: 2,
    description: 'Site investigation, contamination mapping and near-surface methods.',
    materials: [slides('Near-surface investigation')],
  },
  {
    code: 'GPH 499',
    title: 'Research Project',
    level: 400,
    semester: 2,
    description: 'Guidance for the final-year research project and report.',
    materials: [handout('Project guidelines', 5)],
  },
];

const DAY = 24 * 60 * 60 * 1000;

/** Adds the sample courses, PDFs and some view/download history. Skips if any courses exist. */
export async function seedDemo(db: Database, storage: FileStorage): Promise<{ courses: number; materials: number } | null> {
  const [existing] = await db.query<{ count: number }>('SELECT count(*)::int AS count FROM courses');
  if ((existing?.count ?? 0) > 0) return null;

  let seed = 1;
  let materialCount = 0;
  const now = Date.now();
  await mkdir(path.dirname(storage.pathFor(materialStorageKey(randomUUID()))), { recursive: true });

  for (const [courseIndex, course] of DEMO_COURSES.entries()) {
    const [row] = await db.query<{ id: string }>(
      `INSERT INTO courses (department_id, code, slug, title, description, level, semester)
       VALUES ((SELECT id FROM departments WHERE slug = $1), $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [GEOPHYSICS_DEPARTMENT.slug, course.code, courseSlug(course.code), course.title, course.description, course.level, course.semester],
    );
    if (!row) throw new Error(`Could not insert ${course.code}`);

    for (const [i, material] of course.materials.entries()) {
      seed += 1;
      const id = randomUUID();
      const key = materialStorageKey(id);
      const filePath = storage.pathFor(key);
      const bytes = await createSamplePdf({
        courseCode: course.code,
        courseTitle: course.title,
        title: material.title,
        pages: material.pages,
        seed,
      });
      await writeFile(filePath, bytes);
      const info = await inspectPdf(filePath, material.title);
      const fileName = `${courseSlug(course.code)}-${material.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}.pdf`;
      // Spread upload dates over the past few weeks so "Recently uploaded" looks lived-in.
      const createdAt = new Date(now - ((courseIndex * 3 + i * 5) % 40) * DAY - seed * 3_600_000);

      const downloads = (seed * 37) % 55;
      const views = downloads + ((seed * 53) % 70);
      await db.transaction(async (tx) => {
        await tx.query(
          `INSERT INTO materials (id, course_id, title, kind, storage_key, file_name, size_bytes, page_count, sha256,
                                  download_count, view_count, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)`,
          [id, row.id, material.title, material.kind, key, fileName, info.sizeBytes, info.pageCount, info.sha256, downloads, views, createdAt],
        );
        const kinds = [...Array<string>(downloads).fill('download'), ...Array<string>(views).fill('view')];
        // Spread over the last 30 days (never before the upload), at varied times of day.
        const ageInDays = Math.max(1, Math.min(30, Math.floor((now - createdAt.getTime()) / DAY)));
        const times = kinds.map((_, k) => {
          const daysAgo = (k * 7 + seed * 11) % ageInDays;
          const minutesEarlier = (k * 97 + seed * 31) % (10 * 60);
          return new Date(Math.max(createdAt.getTime(), now - daysAgo * DAY - minutesEarlier * 60_000)).toISOString();
        });
        await tx.query(
          `INSERT INTO material_events (material_id, kind, created_at)
           SELECT $1, kind, at FROM unnest($2::text[], $3::timestamptz[]) AS e(kind, at)`,
          [id, kinds, times],
        );
      });
      materialCount += 1;
    }
  }
  return { courses: DEMO_COURSES.length, materials: materialCount };
}
