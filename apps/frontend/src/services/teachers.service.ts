import { http } from '@/lib/api';
import type { Paginated, Teacher } from '@/types';

export const teachersService = {
  list: (params?: Record<string, unknown>) => http.get<Paginated<Teacher>>('/teachers', params),
  get: (id: string) => http.get<Teacher>(`/teachers/${id}`),
  me: () => http.get<Teacher>('/teachers/me'),
  create: (data: Record<string, unknown>) => http.post<Teacher>('/teachers', data),
  update: (id: string, data: Record<string, unknown>) => http.patch<Teacher>(`/teachers/${id}`, data),
  remove: (id: string) => http.delete<Teacher>(`/teachers/${id}`),
  assignSubjects: (id: string, subjectIds: string[]) =>
    http.patch<Teacher>(`/teachers/${id}/subjects`, { subjectIds }),
};
