import type {
  AdminUser,
  Complaint,
  ComplaintStatus,
  DashboardStats,
  FeedbackAnalytics,
  FeedbackCategory,
  OperationalStatus,
  PriorityLevel,
  VisitorFeedback,
  Washroom,
} from '../types/washroom';

// Auth token is kept strictly in JS memory (never localStorage or sessionStorage).
let authToken: string | null = null;

const RAW_API_BASE = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
export const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, '');
const DEFAULT_REQUEST_TIMEOUT_MS = 12_000;

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;
  isTimeout: boolean;

  constructor(
    message: string,
    status: number,
    options?: { isNetworkError?: boolean; isTimeout?: boolean }
  ) {
    super(message);
    this.status = status;
    this.isNetworkError = Boolean(options?.isNetworkError);
    this.isTimeout = Boolean(options?.isTimeout);
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;

  const headers: Record<string, string> = {
    'X-Requested-With': 'WashroomConnect',
    ...(fetchOptions.headers as Record<string, string> | undefined),
  };

  if (fetchOptions.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let response: Response;
  try {
    response = await fetch(buildApiUrl(path), {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);

    if (timedOut) {
      throw new ApiError(
        'The server took too long to respond. Please check your connection and try again.',
        0,
        { isNetworkError: true, isTimeout: true }
      );
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the Washroom Connect server. Please ensure the backend is running and try again.',
      0,
      { isNetworkError: true }
    );
  }

  window.clearTimeout(timer);
  if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!response.ok) {
      throw new ApiError(`Server returned an unexpected error (${response.status}).`, response.status);
    }
    throw new ApiError(
      'Received an unexpected non-JSON response from the server. Check API proxy or backend status.',
      response.status
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${response.status})`,
      response.status
    );
  }

  return data as T;
}

export const api = {
  // Dashboard & public metadata
  getDashboardStats: () => request<DashboardStats>('/api/dashboard/stats'),

  // Washroom locator
  getWashrooms: (params?: {
    building?: string;
    floor?: string;
    gender?: string;
    status?: string;
    includeInactive?: boolean;
  }) => {
    const query = new URLSearchParams();
    if (params?.building) query.set('building', params.building);
    if (params?.floor) query.set('floor', params.floor);
    if (params?.gender) query.set('gender', params.gender);
    if (params?.status) query.set('status', params.status);
    if (params?.includeInactive) query.set('include_inactive', 'true');
    const qs = query.toString();
    return request<{ washrooms: Washroom[]; buildings: string[]; floors: string[] }>(
      `/api/washrooms${qs ? `?${qs}` : ''}`
    );
  },

  getWashroomDetails: (id: number) =>
    request<{ washroom: Washroom; unresolved_complaints: Complaint[] }>(`/api/washrooms/${id}`),

  // Complaints
  submitComplaint: (payload: {
    reporter_name: string;
    washroom_id: number;
    category: string;
    description: string;
    priority: PriorityLevel;
  }) =>
    request<{ message: string; complaint: Complaint }>('/api/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  trackComplaint: (complaintId: string) =>
    request<{ complaint: Complaint }>(`/api/complaints/${encodeURIComponent(complaintId.trim())}`),

  // Auth
  getBootstrapStatus: () =>
    request<{ needsSetup: boolean; defaultEmail: string; envConfigured: boolean }>(
      '/api/auth/bootstrap-status'
    ),

  setupAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: AdminUser }>('/api/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginAdmin: (payload: { email: string; password: string }) =>
    request<{ token: string; user: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCurrentAdmin: () => request<{ user: AdminUser | null }>('/api/auth/me'),

  logoutAdmin: () =>
    request<{ message: string }>('/api/auth/logout', {
      method: 'POST',
    }),

  // Admin endpoints
  getAdminStats: () => request<DashboardStats>('/api/admin/stats'),

  getAdminComplaints: (params?: {
    search?: string;
    building?: string;
    floor?: string;
    category?: string;
    status?: string;
    priority?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.building) query.set('building', params.building);
    if (params?.floor) query.set('floor', params.floor);
    if (params?.category) query.set('category', params.category);
    if (params?.status) query.set('status', params.status);
    if (params?.priority) query.set('priority', params.priority);
    const qs = query.toString();
    return request<{ complaints: Complaint[]; total: number }>(
      `/api/admin/complaints${qs ? `?${qs}` : ''}`
    );
  },

  updateAdminComplaint: (
    complaintId: string,
    payload: {
      status?: ComplaintStatus;
      priority?: PriorityLevel;
      admin_remarks?: string;
    }
  ) =>
    request<{ message: string; complaint: Complaint }>(
      `/api/admin/complaints/${encodeURIComponent(complaintId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  createAdminWashroom: (payload: {
    washroom_code: string;
    washroom_name: string;
    building: string;
    floor: string;
    block: string;
    gender_category: string;
    accessibility: string;
    facilities: string[];
    operational_status: OperationalStatus;
    maintenance_notes: string;
  }) =>
    request<{ message: string; washroom: Washroom }>('/api/admin/washrooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminWashroom: (
    id: number,
    payload: {
      washroom_name: string;
      building: string;
      floor: string;
      block: string;
      gender_category: string;
      accessibility: string;
      facilities: string[];
      operational_status: OperationalStatus;
      maintenance_notes: string;
      is_active?: number;
    }
  ) =>
    request<{ message: string; washroom: Washroom }>(`/api/admin/washrooms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  toggleAdminWashroomActive: (id: number, isActive: boolean) =>
    request<{ message: string; washroom: Washroom }>(`/api/admin/washrooms/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive ? 1 : 0 }),
    }),

  // Anonymous Visitor Feedback
  submitFeedback: (payload: {
    rating: number;
    category: FeedbackCategory;
    washroom_id?: number | null;
    building?: string;
    floor?: string;
    comments?: string;
    website?: string;
  }) =>
    request<{ message: string; feedback: VisitorFeedback }>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminFeedback: (params?: {
    rating?: string;
    category?: string;
    building?: string;
    search?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.rating) query.set('rating', params.rating);
    if (params?.category) query.set('category', params.category);
    if (params?.building) query.set('building', params.building);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return request<{
      feedback: VisitorFeedback[];
      total: number;
      analytics: FeedbackAnalytics;
    }>(`/api/admin/feedback${qs ? `?${qs}` : ''}`);
  },

  exportAdminFeedbackCsv: async (params?: {
    rating?: string;
    category?: string;
    building?: string;
    search?: string;
  }): Promise<Blob> => {
    const query = new URLSearchParams();
    if (params?.rating) query.set('rating', params.rating);
    if (params?.category) query.set('category', params.category);
    if (params?.building) query.set('building', params.building);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();

    const headers: Record<string, string> = {
      'X-Requested-With': 'WashroomConnect',
    };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    const res = await fetch(buildApiUrl(`/api/admin/feedback/export${qs ? `?${qs}` : ''}`), {
      headers,
    });
    if (!res.ok) {
      throw new ApiError(`Export failed (${res.status})`, res.status);
    }
    return res.blob();
  },
};
