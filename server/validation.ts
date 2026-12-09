import { z } from 'zod';
import {
  LEVELS,
  MATERIAL_KINDS,
  REPORT_KINDS,
  REPORT_STATUSES,
  SEMESTERS,
  normalizeCourseCode,
} from '../shared/types.js';

const trimmed = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const optionalText = (max: number) =>
  trimmed(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

export const levelParam = z.coerce
  .number()
  .refine((value): value is (typeof LEVELS)[number] => (LEVELS as readonly number[]).includes(value), {
    message: 'Level must be 100, 200, 300 or 400.',
  });

export const uuidParam = z.uuid('Not a valid id.');

const courseCode = z
  .string({ error: 'Enter a course code.' })
  .trim()
  .min(1, 'Enter a course code.')
  .transform((value, ctx) => {
    const code = normalizeCourseCode(value);
    if (!code) {
      ctx.addIssue({ code: 'custom', message: 'Use the form GPH 101: 2–5 letters, then 3 digits.' });
      return z.NEVER;
    }
    return code;
  });

export const courseInput = z.object({
  code: courseCode,
  title: trimmed(160).min(3, 'Enter the course title.'),
  description: optionalText(1000),
  level: levelParam,
  semester: z
    .union([z.literal(1), z.literal(2), z.null()])
    .optional()
    .transform((value) => value ?? null)
    .refine((value) => value === null || (SEMESTERS as readonly number[]).includes(value)),
});
export type CourseInput = z.infer<typeof courseInput>;

export const materialUpdate = z
  .object({
    title: trimmed(200).min(2, 'Enter a title for this document.'),
    kind: z.enum(MATERIAL_KINDS),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export const uploadFields = z.object({
  kind: z.enum(MATERIAL_KINDS).default('notes'),
  title: optionalText(200),
});

export const searchQuery = z.object({
  q: z.string().trim().max(100).default(''),
  level: z
    .union([levelParam, z.literal('').transform(() => null)])
    .optional()
    .transform((value) => value ?? null),
});

export const reportInput = z.object({
  kind: z.enum(REPORT_KINDS, { error: 'Choose what you are reporting.' }),
  courseCode: optionalText(20),
  materialId: uuidParam.optional().nullable().transform((value) => value ?? null),
  message: trimmed(2000).min(10, 'Tell us a little more (at least 10 characters).'),
  name: optionalText(120),
  email: z
    .union([z.email('Enter a valid email address, or leave it blank.'), z.literal('')])
    .optional()
    .nullable()
    .transform((value) => (value ? value.toLowerCase() : null)),
  /** Honeypot: hidden from people, filled in by bots. */
  website: z.string().optional(),
});

export const reportUpdate = z.object({ status: z.enum(REPORT_STATUSES) });

export const settingsInput = z.object({
  universityName: trimmed(160),
  departmentName: trimmed(160).min(3, 'Enter the department name.'),
  contactEmail: z.union([z.email('Enter a valid email address.'), z.literal('')]),
  contactPhone: trimmed(60),
  officeAddress: trimmed(300),
  officeHours: trimmed(160),
});

export const loginInput = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Enter your email address.').max(254),
  password: z.string().min(1, 'Enter your password.').max(500),
});

const newPassword = z
  .string()
  .min(12, 'Use at least 12 characters.')
  .max(500, 'That password is too long.');

export const passwordChange = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword,
});

export const adminCreate = z.object({
  fullName: trimmed(120).min(2, 'Enter their full name.'),
  email: z.email('Enter a valid email address.').transform((value) => value.trim().toLowerCase()),
  password: newPassword,
});

export const adminUpdate = z.object({ status: z.enum(['active', 'suspended']) });

export const passwordReset = z.object({ password: newPassword });
