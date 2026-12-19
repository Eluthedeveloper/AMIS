import { http } from '@/lib/api';
import type {
  AcademicLookup,
  AcademicYear,
  Classroom,
  Department,
  Grade,
  Paginated,
  Section,
  Semester,
  Subject,
} from '@/types';

export const academicService = {
  lookup: () => http.get<AcademicLookup>('/academic/lookup'),

  departments: {
    list: (params?: Record<string, unknown>) => http.get<Paginated<Department>>('/departments', params),
    create: (data: Record<string, unknown>) => http.post<Department>('/departments', data),
    update: (id: string, data: Record<string, unknown>) => http.patch<Department>(`/departments/${id}`, data),
    remove: (id: string) => http.delete<{ message: string }>(`/departments/${id}`),
  },
  years: {
    list: () => http.get<AcademicYear[]>('/academic-years'),
    create: (data: Record<string, unknown>) => http.post<AcademicYear>('/academic-years', data),
    update: (id: string, data: Record<string, unknown>) => http.patch<AcademicYear>(`/academic-years/${id}`, data),
    remove: (id: string) => http.delete<{ message: string }>(`/academic-years/${id}`),
  },
  semesters: {
    list: (academicYearId?: string) =>
      http.get<Semester[]>('/semesters', academicYearId ? { academicYearId } : undefined),
    create: (data: Record<string, unknown>) => http.post<Semester>('/semesters', data),
    update: (id: string, data: Record<string, unknown>) => http.patch<Semester>(`/semesters/${id}`, data),
    remove: (id: string) => http.delete<{ message: string }>(`/semesters/${id}`),
  },
  grades: {
    list: () => http.get<Grade[]>('/grades'),
    create: (data: Record<string, unknown>) => http.post<Grade>('/grades', data),
    update: (id: string, data: Record<string, unknown>) => http.patch<Grade>(`/grades/${id}`, data),
    remove: (id: string) => http.delete<{ message: string }>(`/grades/${id}`),
  },
  sections: {
    list: (gradeId?: string) => http.get<Section[]>('/sections', gradeId ? { gradeId } : undefined),
    create: (data: Record<string, unknown>) => http.post<Section>('/sections', data),
    update: (id: string, data: Record<string, unknown>) => http.patch<Section>(`/sections/${id}`, data),
    remove: (id: string) => http.delete<{ message: string }>(`/sections/${id}`),
  },
  subjects: {
    list: (params?: Record<string, unknown>) => http.get<Paginated<Subject>>('/subjects', params),
    create: (data: Record<string, unknown>) => http.post<Subject>('/subjects', data),
    update: (id: string, data: Record<string, unknown>) => http.patch<Subject>(`/subjects/${id}`, data),
    remove: (id: string) => http.delete<{ message: string }>(`/subjects/${id}`),
  },
  classrooms: {
    list: (params?: Record<string, unknown>) => http.get<Paginated<Classroom>>('/classrooms', params),
    create: (data: Record<string, unknown>) => http.post<Classroom>('/classrooms', data),
    update: (id: string, data: Record<string, unknown>) => http.patch<Classroom>(`/classrooms/${id}`, data),
    remove: (id: string) => http.delete<{ message: string }>(`/classrooms/${id}`),
  },
};
