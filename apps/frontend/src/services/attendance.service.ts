import { http } from '@/lib/api';
import type {
  AttendanceRecord,
  AttendanceStats,
  LiveMonitoring,
  Paginated,
  TeacherToday,
} from '@/types';

export const attendanceService = {
  signIn: (
    scheduleId: string,
    payload: { latitude?: number; longitude?: number; accuracy?: number; qrToken?: string },
  ) => http.post<{ attendance: AttendanceRecord; message: string }>(`/lecture-attendance/${scheduleId}/sign-in`, payload),
  signOut: (
    scheduleId: string,
    payload: { latitude?: number; longitude?: number; accuracy?: number },
  ) => http.post<{ attendance: AttendanceRecord; message: string }>(`/lecture-attendance/${scheduleId}/sign-out`, payload),
  today: () => http.get<TeacherToday>('/lecture-attendance/today'),
  myHistory: (params?: Record<string, unknown>) =>
    http.get<Paginated<AttendanceRecord>>('/teachers/me/attendance-history', params),
  myStats: () => http.get<AttendanceStats>('/teachers/me/attendance-stats'),
  history: (params?: Record<string, unknown>) =>
    http.get<Paginated<AttendanceRecord>>('/lecture-attendance/history', params),
  liveMonitoring: (date?: string) =>
    http.get<LiveMonitoring>('/admin/live-monitoring', date ? { date } : undefined),
  runMonitor: () =>
    http.post<{ missed: { marked: number }; signOuts: { marked: number } }>('/admin/attendance/run-monitor'),
};
