import { http } from '@/lib/api';
import type { AdminDashboard, GpsVerificationRecord, MissedAlert, Paginated } from '@/types';

export const adminService = {
  dashboard: (date?: string) =>
    http.get<AdminDashboard>('/admin/dashboard', date ? { date } : undefined),
  missedLectures: (params?: Record<string, unknown>) =>
    http.get<Paginated<MissedAlert>>('/admin/missed-lectures', params),
  resolveMissed: (
    id: string,
    payload: { status: 'OPEN' | 'RESOLVED' | 'DISMISSED'; adminComment?: string },
  ) => http.patch<{ message: string }>(`/admin/missed-lectures/${id}/resolve`, payload),
  gpsVerifications: (params?: Record<string, unknown>) =>
    http.get<Paginated<GpsVerificationRecord>>('/admin/gps-verifications', params),
  auditLogs: (params?: Record<string, unknown>) =>
    http.get<Paginated<{ id: string; action: string; entity?: string; userName?: string; createdAt: string }>>(
      '/admin/audit-logs',
      params,
    ),
};
