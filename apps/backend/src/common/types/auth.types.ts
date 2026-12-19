export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STAFF';

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  role: Role;
  mustChangePassword: boolean;
  teacherId?: string;
  staffId?: string;
  sessionId?: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  sid: string;
  iat?: number;
  exp?: number;
}
