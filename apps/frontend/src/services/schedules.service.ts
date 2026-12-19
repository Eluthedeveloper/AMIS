import { http } from '@/lib/api';
import type { Paginated, Schedule } from '@/types';

export const schedulesService = {
  list: (params?: Record<string, unknown>) => http.get<Paginated<Schedule>>('/lecture-schedules', params),
  get: (id: string) => http.get<Schedule>(`/lecture-schedules/${id}`),
  create: (data: Record<string, unknown>) => http.post<Schedule>('/lecture-schedules', data),
  update: (id: string, data: Record<string, unknown>) => http.patch<Schedule>(`/lecture-schedules/${id}`, data),
  cancel: (id: string, reason: string) => http.post<Schedule>(`/lecture-schedules/${id}/cancel`, { reason }),
  remove: (id: string) => http.delete<{ message: string }>(`/lecture-schedules/${id}`),
  versions: (id: string) => http.get<unknown[]>(`/lecture-schedules/${id}/versions`),
  copyDay: (data: { sourceDay: number; targetDay: number; semesterId?: string; sectionId?: string }) =>
    http.post<{ createdCount: number; skippedCount: number; skipped: { id: string; reason: string }[] }>(
      '/lecture-schedules/copy-day',
      data,
    ),
  copySection: (data: { sourceSectionId: string; targetSectionId: string }) =>
    http.post<{ createdCount: number; skippedCount: number; skipped: { id: string; reason: string }[] }>(
      '/lecture-schedules/copy-section',
      data,
    ),
  weekSchedule: () => http.get<Schedule[]>('/teachers/me/schedule'),
  todaySchedule: () =>
    http.get<{ date: string; dayOfWeek: number; lectures: Schedule[] }>('/teachers/me/schedule/today'),
};
