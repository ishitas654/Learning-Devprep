import type {
  AdminUser, ImportResult, ModuleInput, Progress, Question, QuestionInput, QuestionQuery, Stats, TechModule,
} from './types';

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: { path: string; message: string }[]) {
    super(message);
  }
}

/** Random anonymous id so bookmarks/completion are stored per browser (no personal data). */
export function getClientId() {
  let id = localStorage.getItem('devprep-client-id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('devprep-client-id', id);
  }
  return id;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'devprep',
      'X-Client-Id': getClientId(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) {
    const details = data?.details;
    const detailText = Array.isArray(details) ? details.map((d: any) => d.message).join(', ') : '';
    throw new ApiError(res.status, data?.error ? (detailText ? `${data.error}: ${detailText}` : data.error) : res.statusText, details);
  }
  return data as T;
}

const qs = (q: QuestionQuery & { count?: number }) => {
  const p = new URLSearchParams();
  if (q.module) p.set('module', q.module);
  if (q.q) p.set('q', q.q);
  if (q.difficulty?.length) p.set('difficulty', q.difficulty.join(','));
  if (q.importance?.length) p.set('importance', q.importance.join(','));
  if (q.category?.length) p.set('category', q.category.join(','));
  if (q.tag) p.set('tag', q.tag);
  if (q.ids) p.set('ids', q.ids.join(','));
  if (q.limit) p.set('limit', String(q.limit));
  if (q.count) p.set('count', String(q.count));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  auth: {
    me: () => request<{ user: AdminUser | null }>('GET', '/auth/me'),
    login: (email: string, password: string) => request<{ user: AdminUser }>('POST', '/auth/login', { email, password }),
    logout: () => request<{ ok: true }>('POST', '/auth/logout'),
  },
  modules: {
    list: () => request<TechModule[]>('GET', '/modules'),
    create: (m: ModuleInput) => request<TechModule>('POST', '/modules', m),
    update: (id: number, m: ModuleInput) => request<TechModule>('PUT', `/modules/${id}`, m),
    remove: (id: number, moveTo?: number) =>
      request<{ ok: true; moved: number; deletedQuestions: number }>('DELETE', `/modules/${id}${moveTo ? `?moveTo=${moveTo}` : ''}`),
  },
  questions: {
    list: (q: QuestionQuery = {}) => request<{ items: Question[]; total: number }>('GET', `/questions${qs(q)}`),
    random: (q: QuestionQuery & { count?: number } = {}) =>
      request<{ items: Question[]; total: number }>('GET', `/questions/random${qs(q)}`),
    create: (q: QuestionInput) => request<Question>('POST', '/questions', q),
    update: (id: number, q: QuestionInput) => request<Question>('PUT', `/questions/${id}`, q),
    remove: (id: number) => request<{ ok: true }>('DELETE', `/questions/${id}`),
    move: (ids: number[], moduleId: number) => request<{ ok: true; moved: number }>('POST', '/questions/move', { ids, moduleId }),
  },
  categories: (module?: string) =>
    request<{ category: string; count: number }[]>('GET', `/categories${module ? `?module=${encodeURIComponent(module)}` : ''}`),
  stats: () => request<Stats>('GET', '/stats'),
  progress: {
    get: () => request<Progress>('GET', '/progress'),
    set: (id: number, patch: { bookmarked?: boolean; completed?: boolean }) =>
      request<{ questionId: number; bookmarked: boolean; completed: boolean }>('PUT', `/progress/${id}`, patch),
    reset: () => request<{ ok: true }>('DELETE', '/progress'),
  },
  importCsv: (csv: string, duplicates: 'skip' | 'update') => request<ImportResult>('POST', '/import/csv', { csv, duplicates }),
  exportUrl: (module?: string) => `/api/export/csv${module ? `?module=${encodeURIComponent(module)}` : ''}`,
};
