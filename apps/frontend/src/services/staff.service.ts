import { http } from '@/lib/api';
import type { MyStaffSchedule, Paginated, StaffAttendance, StaffProfile, StaffSchedule } from '@/types';

export interface StaffPunchPayload {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  qrToken?: string;
}

export interface StaffSchedulePayload {
  startTime: string;
  endTime: string;
  workDays: number[];
}

export const staffAttendanceService = {
  checkIn: (payload: StaffPunchPayload) =>
    http.post<StaffAttendance>('/staff-attendance/check-in', payload),
  checkOut: (payload: StaffPunchPayload) =>
    http.post<StaffAttendance>('/staff-attendance/check-out', payload),
  today: () => http.get<StaffAttendance>('/staff-attendance/today'),
  mySchedule: () => http.get<MyStaffSchedule>('/staff-attendance/me/schedule'),
  myHistory: (params?: Record<string, unknown>) =>
    http.get<Paginated<StaffAttendance>>('/staff-attendance/me/history', params),
  adminHistory: (params?: Record<string, unknown>) =>
    http.get<Paginated<StaffAttendance>>('/admin/staff-attendance', params),
  getSchedule: (staffId: string) =>
    http.get<StaffSchedule | null>(`/admin/staff/${staffId}/schedule`),
  saveSchedule: (staffId: string, payload: StaffSchedulePayload) =>
    http.put<StaffSchedule>(`/admin/staff/${staffId}/schedule`, payload),
  generateQr: () =>
    http.post<{ token: string; payload: string; expiresAt: string; ttlSeconds: number }>('/admin/staff-attendance/qr'),
};

export const staffService = {
  list: (params?: Record<string, unknown>) => http.get<Paginated<StaffProfile>>('/staff', params),
  create: (payload: {
    fullName: string;
    email: string;
    phone?: string;
    position?: string;
    employeeId?: string;
    departmentId?: string;
    password?: string;
  }) => http.post<StaffProfile>('/staff', payload),
  update: (id: string, payload: Record<string, unknown>) => http.patch<StaffProfile>(`/staff/${id}`, payload),
  remove: (id: string) => http.delete<{ success: boolean }>(`/staff/${id}`),
};
