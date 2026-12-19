import { http } from '@/lib/api';
import type {
  CorrectionRequest,
  Notification,
  Paginated,
  QrToken,
  SchoolLocation,
  SchoolSettings,
  SubstituteAssignment,
  VerificationResult,
} from '@/types';

export const notificationsService = {
  list: (params?: Record<string, unknown>) =>
    http.get<{ items: Notification[]; unread: number; meta: { total: number } }>('/notifications', params),
  unreadCount: () => http.get<{ unread: number }>('/notifications/unread-count'),
  markRead: (id: string) => http.patch<{ message: string }>(`/notifications/${id}/read`),
  markAllRead: () => http.patch<{ message: string }>('/notifications/read-all'),
};

export const correctionsService = {
  create: (data: Record<string, unknown>) =>
    http.post<CorrectionRequest>('/attendance-corrections', data),
  mine: () => http.get<CorrectionRequest[]>('/attendance-corrections/mine'),
  list: (params?: Record<string, unknown>) =>
    http.get<Paginated<CorrectionRequest>>('/admin/corrections', params),
  review: (
    id: string,
    payload: { decision: 'APPROVED' | 'REJECTED' | 'INFO_REQUESTED'; adminResponse?: string },
  ) => http.patch<CorrectionRequest>(`/admin/corrections/${id}/review`, payload),
};

export const substitutesService = {
  list: (params?: Record<string, unknown>) =>
    http.get<SubstituteAssignment[]>('/admin/substitutes', params),
  create: (data: Record<string, unknown>) =>
    http.post<{ id: string; message: string }>('/substitutes', data),
  remove: (id: string) => http.delete<{ message: string }>(`/substitutes/${id}`),
};

export const settingsService = {
  get: () => http.get<SchoolSettings>('/settings'),
  update: (data: Record<string, unknown>) => http.patch<SchoolSettings>('/settings', data),
  schoolLocation: () => http.get<SchoolLocation>('/settings/school-location'),
  updateLocation: (data: Record<string, unknown>) =>
    http.patch<SchoolSettings>('/settings/school-location', data),
};

export const geoService = {
  verify: (payload: {
    latitude: number;
    longitude: number;
    accuracy: number;
    scheduleId?: string;
    classroomId?: string;
  }) => http.post<VerificationResult>('/geolocation/verify', payload),
};

export const qrService = {
  generate: (classroomId: string, scheduleId: string) =>
    http.post<QrToken>(`/classrooms/${classroomId}/qr-token`, { scheduleId }),
  verify: (token: string, scheduleId: string) =>
    http.post<{ valid: boolean; message?: string; classroomId?: string; expiresAt?: string }>(
      '/qr/verify',
      { token, scheduleId },
    ),
};

export const usersService = {
  list: (params?: Record<string, unknown>) => http.get<Paginated<Record<string, unknown>>>('/users', params),
  create: (data: Record<string, unknown>) => http.post<Record<string, unknown>>('/users', data),
  update: (id: string, data: Record<string, unknown>) =>
    http.patch<Record<string, unknown>>(`/users/${id}`, data),
  remove: (id: string) => http.delete<{ message: string }>(`/users/${id}`),
};
