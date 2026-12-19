import { http, requestText } from '@/lib/api';
import type { AttendanceReport } from '@/types';

const toQuery = (params: Record<string, unknown>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.append(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
};

export const reportsService = {
  attendance: (params: Record<string, unknown>) =>
    http.get<AttendanceReport>('/reports/lecture-attendance', params),
  teacherSummary: (params: Record<string, unknown>) =>
    http.get<{ byTeacher: AttendanceReport['byTeacher']; summary: AttendanceReport['summary'] }>(
      '/reports/teacher-summary',
      params,
    ),
  missed: (params: Record<string, unknown>) =>
    http.get<{ rows: Record<string, unknown>[]; summary: { total: number } }>(
      '/reports/missed-lectures',
      params,
    ),
  downloadAttendanceCsv: (params: Record<string, unknown>) =>
    requestText({ method: 'GET', url: `/reports/lecture-attendance${toQuery({ ...params, format: 'csv' })}` }),
  downloadMissedCsv: (params: Record<string, unknown>) =>
    requestText({ method: 'GET', url: `/reports/missed-lectures${toQuery({ ...params, format: 'csv' })}` }),
};
