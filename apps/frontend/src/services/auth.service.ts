import { http } from '@/lib/api';
import type { AuthResponse, User } from '@/types';

export const authService = {
  login: (email: string, password: string) =>
    http.post<AuthResponse>('/auth/login', { email, password }),
  refresh: () => http.post<AuthResponse>('/auth/refresh', {}),
  logout: (refreshToken?: string) => http.post<{ message: string }>('/auth/logout', { refreshToken }),
  me: () => http.get<User>('/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    http.post<{ message: string }>('/auth/change-password', { currentPassword, newPassword }),
  forgotPassword: (email: string) =>
    http.post<{ message: string; resetToken?: string }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    http.post<{ message: string }>('/auth/reset-password', { token, password }),
};
