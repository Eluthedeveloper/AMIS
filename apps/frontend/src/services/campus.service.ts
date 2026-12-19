import { http } from '@/lib/api';
import type { Campus } from '@/types';

export const campusService = {
  list: () => http.get<Campus[]>('/campuses'),
  create: (data: Record<string, unknown>) => http.post<Campus>('/campuses', data),
  update: (id: string, data: Record<string, unknown>) => http.patch<Campus>(`/campuses/${id}`, data),
  remove: (id: string) => http.delete<{ message: string }>(`/campuses/${id}`),
};
