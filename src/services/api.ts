import type {
  AuthUser,
  CommunityReview,
  IssueCategory,
  PortalModeInfo,
  PortalSubmission,
  ServiceType,
  SubmissionStatus,
  SummaryStats,
  UrgencyLevel,
} from '../types/portal';

let runtimePortConfig: { residentPort: number; staffPort: number } = {
  residentPort: 3000,
  staffPort: 3001,
};

export function setRuntimePortConfig(config: {
  residentPort?: number;
  staffPort?: number;
}) {
  runtimePortConfig = {
    residentPort: config.residentPort || 3000,
    staffPort: config.staffPort ?? 3001,
  };
}

function normalizeBaseUrl(raw?: string): string {
  return (raw || '').trim().replace(/\/+$/, '');
}

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

export function getPublicApiBaseUrl(): string {
  const configured = normalizeBaseUrl(
    import.meta.env.VITE_API_BASE_URL as string | undefined,
  );
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const { hostname, port, protocol } = window.location;
    if (
      isLocalHostname(hostname) &&
      runtimePortConfig.staffPort > 0 &&
      port === String(runtimePortConfig.staffPort)
    ) {
      return `${protocol}//${hostname}:${runtimePortConfig.residentPort}`;
    }
  }
  return '';
}

export function getStaffApiBaseUrl(): string {
  const configured = normalizeBaseUrl(
    import.meta.env.VITE_STAFF_API_BASE_URL as string | undefined,
  );
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const { hostname, port, protocol } = window.location;
    if (
      isLocalHostname(hostname) &&
      runtimePortConfig.staffPort > 0 &&
      port !== String(runtimePortConfig.staffPort)
    ) {
      return `${protocol}//${hostname}:${runtimePortConfig.staffPort}`;
    }
  }
  return '';
}

export function getPortalOriginUrl(target: 'resident' | 'staff'): string | null {
  if (typeof window === 'undefined') return null;
  const { hostname, protocol } = window.location;
  if (!isLocalHostname(hostname)) return null;
  const targetPort =
    target === 'staff'
      ? runtimePortConfig.staffPort
      : runtimePortConfig.residentPort;
  if (!targetPort || targetPort <= 0) return null;
  return `${protocol}//${hostname}:${targetPort}`;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  target: 'shared' | 'public' | 'staff' = 'shared',
): Promise<T> {
  const baseUrl =
    target === 'staff'
      ? getStaffApiBaseUrl()
      : target === 'public'
        ? getPublicApiBaseUrl()
        : '';
  const url = `${baseUrl}${path}`;

  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    errors?: Record<string, string>;
  };

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      fieldErrors?: Record<string, string>;
      status?: number;
    };
    err.fieldErrors = data.errors;
    err.status = res.status;
    throw err;
  }

  return data;
}

export function fetchPortalMode() {
  return requestJson<PortalModeInfo>('/api/portal/mode');
}

export function fetchPortalOverview() {
  return requestJson<{ stats: SummaryStats; recent: PortalSubmission[] }>(
    '/api/portal/overview',
  );
}

export function fetchResolvedSubmissions() {
  return requestJson<{ submissions: PortalSubmission[] }>(
    '/api/submissions/resolved',
  );
}

export function fetchStaffAuthStatus() {
  return requestJson<{
    needsSetup: boolean;
    envAdminConfigured: boolean;
    staffCount: number;
  }>('/api/auth/staff/status', {}, null, 'staff');
}

export function registerResident(payload: {
  fullName: string;
  purok: string;
  address: string;
  phone: string;
  email: string;
  password: string;
}) {
  return requestJson<{ token: string; user: AuthUser }>(
    '/api/auth/resident/register',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    null,
    'public',
  );
}

export function loginResident(payload: { email: string; password: string }) {
  return requestJson<{ token: string; user: AuthUser }>(
    '/api/auth/resident/login',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    null,
    'public',
  );
}

export function setupInitialStaff(payload: {
  fullName: string;
  officialTitle: string;
  email: string;
  password: string;
}) {
  return requestJson<{ token: string; user: AuthUser }>(
    '/api/auth/staff/setup',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    null,
    'staff',
  );
}

export function loginStaff(payload: { email: string; password: string }) {
  return requestJson<{ token: string; user: AuthUser }>(
    '/api/auth/staff/login',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    null,
    'staff',
  );
}

export function trackSubmissionByReference(
  referenceNumber: string,
  token?: string | null,
) {
  return requestJson<{ submission: PortalSubmission }>(
    `/api/submissions/track/${encodeURIComponent(referenceNumber.trim())}`,
    {},
    token,
  );
}

export function searchSubmissions(query: string, token?: string | null) {
  return requestJson<{ query: string; submissions: PortalSubmission[] }>(
    `/api/submissions/search?q=${encodeURIComponent(query.trim())}`,
    {},
    token,
  );
}

export function fetchSubmissionKeywords() {
  return requestJson<{ keywords: string[] }>('/api/submissions/keywords');
}

export function fetchMySubmissions(token: string) {
  return requestJson<{ submissions: PortalSubmission[] }>(
    '/api/submissions/mine',
    {},
    token,
    'public',
  );
}

export function createIssueSubmission(
  payload: {
    title: string;
    category: IssueCategory;
    purok: string;
    location: string;
    description: string;
    urgency: UrgencyLevel;
    photoDataUrl?: string;
    photoName?: string;
  },
  token: string,
) {
  return requestJson<{ submission: PortalSubmission }>(
    '/api/submissions',
    {
      method: 'POST',
      body: JSON.stringify({ kind: 'issue', ...payload }),
    },
    token,
    'public',
  );
}

export function createServiceSubmission(
  payload: {
    serviceType: ServiceType;
    purok: string;
    location: string;
    purpose: string;
    preferredPickupDate: string;
    notes: string;
  },
  token: string,
) {
  return requestJson<{ submission: PortalSubmission }>(
    '/api/submissions',
    {
      method: 'POST',
      body: JSON.stringify({ kind: 'service', ...payload }),
    },
    token,
    'public',
  );
}

export function submitCommunityFeedbackApi(
  submissionId: string,
  payload: {
    rating?: number;
    comment?: string;
    authorName?: string;
    isUrgent?: boolean;
  },
  token?: string | null,
) {
  return requestJson<{ submission: PortalSubmission }>(
    `/api/submissions/${encodeURIComponent(submissionId)}/feedback`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
    'public',
  );
}

export function fetchStaffSubmissions(token: string) {
  return requestJson<{ submissions: PortalSubmission[] }>(
    '/api/staff/submissions',
    {},
    token,
    'staff',
  );
}

export function updateSubmissionStatusApi(
  submissionId: string,
  payload: {
    status: SubmissionStatus;
    remarkNote: string;
    photoDataUrl?: string;
    photoName?: string;
  },
  token: string,
) {
  return requestJson<{ submission: PortalSubmission }>(
    `/api/staff/submissions/${encodeURIComponent(submissionId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token,
    'staff',
  );
}

export function fetchStaffSummary(token: string) {
  return requestJson<{ stats: SummaryStats; submissions: PortalSubmission[] }>(
    '/api/staff/summary',
    {},
    token,
    'staff',
  );
}

export function fetchStaffDirectory(token: string) {
  return requestJson<{ staffUsers: AuthUser[] }>(
    '/api/staff/users',
    {},
    token,
    'staff',
  );
}

export function createStaffOfficialApi(
  payload: {
    fullName: string;
    officialTitle: string;
    email: string;
    password: string;
  },
  token: string,
) {
  return requestJson<{ staffUser: AuthUser }>(
    '/api/staff/users',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
    'staff',
  );
}

export function resetSampleSubmissionsApi(token: string) {
  return requestJson<{ submissions: PortalSubmission[] }>(
    '/api/staff/reset-sample',
    { method: 'POST' },
    token,
    'staff',
  );
}

export function fetchCommunityReviews() {
  return requestJson<{ reviews: CommunityReview[] }>('/api/reviews');
}

export function createCommunityReviewApi(
  payload: {
    purok: string;
    serviceTag: string;
    comment: string;
    rating?: number;
  },
  token: string,
) {
  return requestJson<{ review: CommunityReview }>(
    '/api/reviews',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
    'public',
  );
}
