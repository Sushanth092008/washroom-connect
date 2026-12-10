import type {
  AdminUser,
  Complaint,
  ComplaintStatus,
  DashboardStats,
  OperationalStatus,
  PriorityLevel,
  Washroom,
} from '../types/washroom';

// Auth token is kept strictly in JS memory (never localStorage or sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'WashroomConnect',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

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
};
