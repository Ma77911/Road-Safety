const TOKEN_KEY = 'road_safety_admin_token';
const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login') {
      clearToken();
      window.dispatchEvent(new Event('road_safety_unauthorized'));
    }
    const message = data?.error?.message || data?.message || `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data?.error?.fields);
  }
  return data as T;
}

export interface AuthUser {
  _id?: string;
  id?: string;
  fullName?: string;
  username?: string;
  email: string;
  role: string;
}

export const api = {
  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: () => apiFetch<{ user?: AuthUser } | AuthUser>('/api/auth/me'),

  getAdminStats: () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
    return apiFetch<any>(`/api/admin/stats?tz=${encodeURIComponent(tz)}`);
  },

  getUsers: (search = '', role = 'all', status = 'All', page = 1) =>
    apiFetch<any>(
      `/api/admin/users?search=${encodeURIComponent(search)}&role=${encodeURIComponent(role)}&status=${encodeURIComponent(status)}&page=${page}`
    ),

  createAdminUser: (body: {
    fullName: string;
    username: string;
    email: string;
    phoneNumber: string;
    password: string;
    dateOfBirth: string;
    role: 'user' | 'admin';
  }) =>
    apiFetch<any>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateAdminUser: (id: string, body: { role?: string; fullName?: string; accountStatus?: string; phoneNumber?: string }) =>
    apiFetch<any>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  getAdminHazards: (search = '', type = 'All', severity = 'All', status = 'All') =>
    apiFetch<any>(
      `/api/admin/hazards?search=${encodeURIComponent(search)}&type=${encodeURIComponent(type)}&severity=${encodeURIComponent(severity)}&status=${encodeURIComponent(status)}`
    ),

  createAdminHazard: (body: {
    hazardType: string;
    severityLevel: string;
    description: string;
    address: string;
    latitude: number;
    longitude: number;
  }) =>
    apiFetch<any>('/api/admin/hazards', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateAdminHazard: (
    id: string,
    body: {
      hazardType?: string;
      severityLevel?: string;
      hazardStatus?: string;
      description?: string;
      address?: string;
      latitude?: number;
      longitude?: number;
    }
  ) =>
    apiFetch<any>(`/api/admin/hazards/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  getNearbyHazards: (lat = 24.0889, lng = 32.8998, radius = 5000) =>
    apiFetch<any>(`/api/hazards/nearby?lat=${lat}&lng=${lng}&radius=${radius}`),

  updateHazard: (id: string, body: { severityLevel?: string; hazardStatus?: string; description?: string }) =>
    apiFetch<any>(`/api/hazards/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteHazard: (id: string) =>
    apiFetch<any>(`/api/hazards/${id}`, { method: 'DELETE' }),

  getReports: (status = 'all') =>
    apiFetch<any>(`/api/admin/reports?status=${encodeURIComponent(status)}`),

  reviewReport: (id: string, decision: 'approved' | 'rejected', comment?: string) =>
    apiFetch<any>(`/api/reports/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, comment }),
    }),

  getResolutionRequests: (status = 'all') =>
    apiFetch<any>(`/api/admin/resolutions?status=${encodeURIComponent(status)}`),

  reviewResolutionRequest: (id: string, decision: 'approved' | 'rejected', adminComment?: string) =>
    apiFetch<any>(`/api/resolution-requests/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, adminComment }),
    }),

  getAdminPosts: (status = 'pending') =>
    apiFetch<any>(`/api/posts/admin?status=${encodeURIComponent(status)}`),

  reviewPost: (id: string, decision: 'approved' | 'rejected' | 'pending') =>
    apiFetch<any>(`/api/posts/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    }),

  deletePost: (id: string) =>
    apiFetch<any>(`/api/posts/${id}`, { method: 'DELETE' }),

  getAdminDetections: () => apiFetch<any>('/api/admin/detections'),

  getAdminUserRoutes: () => apiFetch<any>('/api/admin/user-routes'),

  getNotifications: (unreadOnly = false) =>
    apiFetch<any>(`/api/notifications${unreadOnly ? '?unread=true' : ''}`),

  markNotificationRead: (id: string) =>
    apiFetch<any>(`/api/notifications/${id}/read`, { method: 'PATCH' }),

  markAllNotificationsRead: () =>
    apiFetch<any>('/api/notifications/read-all', { method: 'PATCH' }),
};
