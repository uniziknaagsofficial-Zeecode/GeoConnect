// Types and constants shared by the server and the React client.

export const ROLES = ['student', 'lecturer', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ['pending', 'active', 'rejected', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

// ---------- Academic structure ----------

export const LEVELS = [100, 200, 300, 400] as const;
export type Level = (typeof LEVELS)[number];

export function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}

export const SEMESTERS = [1, 2] as const;
export type Semester = (typeof SEMESTERS)[number];
export const SEMESTER_LABELS: Record<Semester, string> = { 1: 'First semester', 2: 'Second semester' };

export const MATERIAL_KINDS = ['notes', 'slides', 'handout', 'other'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];
export const MATERIAL_KIND_LABELS: Record<MaterialKind, string> = {
  notes: 'Lecture notes',
  slides: 'Lecture slides',
  handout: 'Handout',
  other: 'Other document',
};

export const REPORT_KINDS = ['broken_link', 'missing_material', 'other'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export const REPORT_KIND_LABELS: Record<ReportKind, string> = {
  broken_link: 'Broken link or file',
  missing_material: 'Missing course material',
  other: 'Something else',
};

export const REPORT_STATUSES = ['open', 'resolved'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

// ---------- Public API shapes ----------

export interface CourseRef {
  slug: string;
  code: string;
  title: string;
  level: Level;
}

export interface CourseSummary extends CourseRef {
  id: string;
  semester: Semester | null;
  description: string | null;
  materialCount: number;
  updatedAt: string;
}

export interface Material {
  id: string;
  title: string;
  kind: MaterialKind;
  fileName: string;
  sizeBytes: number;
  pageCount: number | null;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
  viewUrl: string;
  downloadUrl: string;
  course: CourseRef;
}

export interface CourseDetail extends CourseSummary {
  materials: Material[];
}

export interface LevelSummary {
  level: Level;
  courseCount: number;
  materialCount: number;
}

export interface HomeData {
  levels: LevelSummary[];
  totals: { courses: number; materials: number; downloads: number };
  recent: Material[];
}

export interface LevelData {
  level: Level;
  courses: CourseSummary[];
}

export interface SearchResults {
  query: string;
  level: Level | null;
  courses: CourseSummary[];
  materials: Material[];
}

export interface SiteSettings {
  universityName: string;
  departmentName: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  officeHours: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  checks: {
    database: 'up' | 'down';
    ai: 'configured' | 'not_configured';
  };
  time: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    /** Field-level messages for validation errors, keyed by field name. */
    fields?: Record<string, string>;
  };
}

// ---------- Admin API shapes ----------

export interface AdminIdentity {
  id: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
}

export interface AdminAccount extends AdminIdentity {
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminCourse extends CourseSummary {
  downloadCount: number;
  createdAt: string;
}

export interface AdminCourseDetail extends AdminCourse {
  materials: (Material & { viewCount: number })[];
}

export interface AdminStats {
  totals: { courses: number; materials: number; downloads: number; views: number; openReports: number };
  last30Days: { downloads: number; views: number };
  /** One entry per day for the last 30 days, oldest first. */
  daily: { date: string; downloads: number; views: number }[];
  byLevel: { level: Level; courses: number; materials: number; downloads: number }[];
  topMaterials: { id: string; title: string; courseId: string; course: CourseRef; downloads: number; views: number }[];
}

export interface UploadLimits {
  maxFileBytes: number;
  maxFiles: number;
}

export interface Report {
  id: string;
  kind: ReportKind;
  courseCode: string | null;
  material: { id: string; title: string; course: CourseRef } | null;
  message: string;
  reporterName: string | null;
  reporterEmail: string | null;
  status: ReportStatus;
  createdAt: string;
  resolvedAt: string | null;
}

// ---------- Helpers shared by both sides ----------

/**
 * Normalises a course code to "ABC 123" form ("gph101", "GPH-101" → "GPH 101").
 * Returns null when the input doesn't look like a course code.
 */
export function normalizeCourseCode(input: string): string | null {
  const match = input.trim().toUpperCase().match(/^([A-Z]{2,5})\s*-?\s*(\d{3}[A-Z]?)$/);
  return match ? `${match[1]} ${match[2]}` : null;
}

export function courseSlug(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Level implied by a course code's first digit ("GPH 301" → 300), if it is one of ours. */
export function levelFromCode(code: string): Level | null {
  const digit = code.match(/\d/)?.[0];
  const level = digit ? Number(digit) * 100 : NaN;
  return isLevel(level) ? level : null;
}
