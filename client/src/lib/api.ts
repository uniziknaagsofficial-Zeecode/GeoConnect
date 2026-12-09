import type {
  AdminAccount,
  AdminCourse,
  AdminCourseDetail,
  AdminIdentity,
  AdminStats,
  ApiErrorBody,
  CourseDetail,
  HealthResponse,
  HomeData,
  Level,
  LevelData,
  Material,
  MaterialKind,
  Report,
  ReportKind,
  ReportStatus,
  SearchResults,
  Semester,
  SiteSettings,
  UploadLimits,
} from '../../../shared/types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(path, { credentials: 'same-origin', ...init, headers });
  } catch {
    throw new ApiError(0, 'network_error', 'Could not reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as (ApiErrorBody & T) | null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'http_error',
      body?.error?.message ?? `Something went wrong (HTTP ${response.status}).`,
      body?.error?.fields,
    );
  }
  return body as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

/** Uploads with progress reporting (fetch can't report upload progress). */
function upload<T>(method: string, path: string, form: FormData, onProgress?: (fraction: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, path);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onerror = () => reject(new ApiError(0, 'network_error', 'The upload was interrupted. Check your connection.'));
    xhr.onload = () => {
      let body: (ApiErrorBody & T) | null = null;
      try {
        body = JSON.parse(xhr.responseText) as ApiErrorBody & T;
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T);
      else
        reject(
          new ApiError(
            xhr.status,
            body?.error?.code ?? 'http_error',
            body?.error?.message ?? `Upload failed (HTTP ${xhr.status}).`,
            body?.error?.fields,
          ),
        );
    };
    xhr.send(form);
  });
}

// ---------- Public ----------

export const api = {
  health: () => request<HealthResponse>('/api/v1/health'),
  site: () => request<SiteSettings>('/api/v1/site'),
  home: () => request<HomeData>('/api/v1/home'),
  level: (level: Level) => request<LevelData>(`/api/v1/levels/${level}`),
  course: (slug: string) => request<CourseDetail>(`/api/v1/courses/${encodeURIComponent(slug)}`),
  search: (q: string, level: Level | null, signal?: AbortSignal) => {
    const params = new URLSearchParams({ q });
    if (level) params.set('level', String(level));
    return request<SearchResults>(`/api/v1/search?${params}`, { signal });
  },
  report: (input: {
    kind: ReportKind;
    courseCode: string;
    materialId: string | null;
    message: string;
    name: string;
    email: string;
    website: string;
  }) => request<{ ok: true }>('/api/v1/reports', json('POST', input)),
};

// ---------- Admin ----------

export interface CourseFormInput {
  code: string;
  title: string;
  description: string;
  level: Level;
  semester: Semester | null;
}

export const adminApi = {
  me: () => request<AdminIdentity>('/api/v1/admin/session'),
  signIn: (email: string, password: string) =>
    request<AdminIdentity>('/api/v1/admin/session', json('POST', { email, password })),
  signOut: () => request<void>('/api/v1/admin/session', { method: 'DELETE' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('/api/v1/admin/account/password', json('POST', { currentPassword, newPassword })),

  stats: () => request<AdminStats>('/api/v1/admin/stats'),
  limits: () => request<UploadLimits>('/api/v1/admin/limits'),

  courses: (filter: { level?: Level | null; q?: string } = {}) => {
    const params = new URLSearchParams();
    if (filter.level) params.set('level', String(filter.level));
    if (filter.q) params.set('q', filter.q);
    return request<AdminCourse[]>(`/api/v1/admin/courses?${params}`);
  },
  course: (id: string) => request<AdminCourseDetail>(`/api/v1/admin/courses/${id}`),
  createCourse: (input: CourseFormInput) => request<AdminCourse>('/api/v1/admin/courses', json('POST', input)),
  updateCourse: (id: string, input: CourseFormInput) =>
    request<AdminCourse>(`/api/v1/admin/courses/${id}`, json('PUT', input)),
  deleteCourse: (id: string) => request<void>(`/api/v1/admin/courses/${id}`, { method: 'DELETE' }),

  uploadMaterials: (
    courseId: string,
    files: File[],
    options: { kind: MaterialKind; title?: string },
    onProgress?: (fraction: number) => void,
  ) => {
    const form = new FormData();
    form.set('kind', options.kind);
    if (options.title) form.set('title', options.title);
    for (const file of files) form.append('files', file);
    return upload<Material[]>('POST', `/api/v1/admin/courses/${courseId}/materials`, form, onProgress);
  },
  updateMaterial: (id: string, changes: { title?: string; kind?: MaterialKind }) =>
    request<Material>(`/api/v1/admin/materials/${id}`, json('PATCH', changes)),
  replaceMaterialFile: (id: string, file: File, onProgress?: (fraction: number) => void) => {
    const form = new FormData();
    form.set('file', file);
    return upload<Material>('PUT', `/api/v1/admin/materials/${id}/file`, form, onProgress);
  },
  deleteMaterial: (id: string) => request<void>(`/api/v1/admin/materials/${id}`, { method: 'DELETE' }),

  reports: (status: ReportStatus | null) =>
    request<Report[]>(`/api/v1/admin/reports${status ? `?status=${status}` : ''}`),
  setReportStatus: (id: string, status: ReportStatus) =>
    request<void>(`/api/v1/admin/reports/${id}`, json('PATCH', { status })),

  settings: () => request<SiteSettings>('/api/v1/admin/settings'),
  saveSettings: (settings: SiteSettings) => request<SiteSettings>('/api/v1/admin/settings', json('PUT', settings)),

  admins: () => request<AdminAccount[]>('/api/v1/admin/admins'),
  createAdmin: (input: { fullName: string; email: string; password: string }) =>
    request<AdminAccount>('/api/v1/admin/admins', json('POST', input)),
  setAdminStatus: (id: string, status: 'active' | 'suspended') =>
    request<AdminAccount>(`/api/v1/admin/admins/${id}`, json('PATCH', { status })),
  resetAdminPassword: (id: string, password: string) =>
    request<void>(`/api/v1/admin/admins/${id}/password`, json('POST', { password })),
};

/** Query keys, kept in one place so mutations can invalidate the right data. */
export const keys = {
  site: ['site'] as const,
  home: ['home'] as const,
  level: (level: Level) => ['level', level] as const,
  course: (slug: string) => ['course', slug] as const,
  search: (q: string, level: Level | null) => ['search', q, level] as const,
  admin: {
    me: ['admin', 'me'] as const,
    stats: ['admin', 'stats'] as const,
    limits: ['admin', 'limits'] as const,
    courses: ['admin', 'courses'] as const,
    course: (id: string) => ['admin', 'course', id] as const,
    reports: (status: ReportStatus | null) => ['admin', 'reports', status] as const,
    settings: ['admin', 'settings'] as const,
    admins: ['admin', 'admins'] as const,
  },
};
