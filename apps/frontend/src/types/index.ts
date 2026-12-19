export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STAFF';
export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type AttendanceStatus =
  | 'SCHEDULED'
  | 'ON_TIME'
  | 'LATE'
  | 'MISSED'
  | 'MISSING_SIGN_OUT'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'PENDING_REVIEW';

export interface Paginated<T> {
  items: T[];
  meta: { total: number; page: number; pageSize: number; totalPages: number };
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: AccountStatus;
  phone?: string | null;
  avatarUrl?: string | null;
  mustChangePassword: boolean;
  teacherId?: string;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

export interface Teacher {
  id: string;
  userId: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone?: string | null;
  status: AccountStatus;
  profileImageUrl?: string | null;
  hireDate?: string | null;
  createdAt: string;
  departmentId?: string | null;
  departmentName?: string | null;
  subjects?: { id: string; name: string; code: string }[];
}

export interface Department {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface Semester {
  id: string;
  academicYearId: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface Grade {
  id: string;
  name: string;
  level: number;
}

export interface Section {
  id: string;
  gradeId: string;
  gradeName?: string;
  name: string;
  capacity?: number | null;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  departmentId?: string | null;
  departmentName?: string | null;
  isActive?: boolean;
}

export interface Campus {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  latitude: string | number;
  longitude: string | number;
  radiusMeters: number;
  gpsAccuracyThresholdMeters: number;
  isActive: boolean;
  classroomCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Classroom {
  id: string;
  name: string;
  code: string;
  campusId?: string | null;
  building?: string | null;
  floor?: string | null;
  capacity?: number | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  radiusMeters?: number | null;
  qrEnabled: boolean;
}

export interface AcademicLookup {
  departments: Department[];
  academicYears: AcademicYear[];
  semesters: Semester[];
  grades: Grade[];
  sections: Section[];
  subjects: Subject[];
  classrooms: Classroom[];
  campuses: Campus[];
}

export interface Schedule {
  id: string;
  academicYearId: string;
  academicYearName?: string;
  semesterId: string;
  semesterName?: string;
  gradeId: string;
  gradeName: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  teacherEmployeeId?: string;
  classroomId: string;
  classroomName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  version: number;
  status: 'ACTIVE' | 'CANCELLED' | 'ARCHIVED';
  effectiveFrom: string;
  effectiveTo?: string | null;
}

export interface AttendanceRecord {
  id: string;
  scheduleId: string;
  scheduleVersion?: number;
  lectureDate: string;
  teacherId: string;
  teacherName?: string;
  teacherEmployeeId?: string;
  employeeId?: string;
  substituteTeacherId?: string | null;
  subjectId?: string;
  subjectName?: string;
  gradeId?: string;
  gradeName?: string;
  sectionId?: string;
  sectionName?: string;
  classroomId?: string;
  classroomName?: string;
  scheduledStart: string;
  scheduledEnd: string;
  actualStart?: string | null;
  actualEnd?: string | null;
  status: AttendanceStatus;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  gpsVerified: boolean;
  qrVerified: boolean;
  startDistanceMeters?: string | number | null;
  notes?: string | null;
  createdAt?: string;
}

export interface LiveRow {
  scheduleId: string;
  attendanceId?: string | null;
  teacherId: string;
  teacherName: string;
  employeeId?: string;
  dayOfWeek?: number;
  scheduleStatus?: string;
  subjectName: string;
  gradeName: string;
  sectionName: string;
  classroomName: string;
  startTime: string;
  endTime: string;
  scheduledStart: string;
  scheduledEnd: string;
  actualStart?: string | null;
  actualEnd?: string | null;
  status: AttendanceStatus;
  lateMinutes?: number | null;
  earlyLeaveMinutes?: number | null;
  gpsVerified?: boolean;
  qrVerified?: boolean;
  missingSignIn: boolean;
  substituteTeacherId?: string | null;
}

export interface LiveMonitoring {
  date: string;
  dayOfWeek: number;
  serverTime: string;
  rows: LiveRow[];
  summary: {
    scheduled: number;
    started: number;
    completed: number;
    late: number;
    missingSignIn: number;
  };
}

export interface AdminDashboard {
  date: string;
  totalTeachers: number;
  scheduledLecturesToday: number;
  lecturesStarted: number;
  lecturesCompleted: number;
  lecturesWithoutSignIn: number;
  lateLectures: number;
  missedLectures: number;
  averageLectureAttendancePercentage: number | null;
  live: LiveRow[];
}

export interface TeacherTodayLecture {
  scheduleId: string;
  teacherId: string;
  subjectId: string;
  subjectName: string;
  gradeName: string;
  sectionName: string;
  classroomId: string;
  classroomName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  scheduleStatus: string;
  attendanceId?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  attendanceStatus?: AttendanceStatus | null;
  lateMinutes?: number | null;
  gpsVerified?: boolean | null;
  qrVerified?: boolean | null;
  scheduledStart: string;
  scheduledEnd: string;
  state: string;
}

export interface TeacherToday {
  date: string;
  dayOfWeek: number;
  serverTime: string;
  lectures: TeacherTodayLecture[];
  stats: AttendanceStats;
  substituteScheduleIds: string[];
}

export interface AttendanceStats {
  total: number;
  onTime: number;
  late: number;
  completed: number;
  missed: number;
  missingSignOut: number;
  pending: number;
  attendancePercentage: number | null;
}

export interface SchoolSettings {
  id: string;
  schoolName: string;
  address?: string | null;
  latitude: string | number;
  longitude: string | number;
  geofenceRadiusMeters: number;
  gpsAccuracyThresholdMeters: number;
  verificationPolicy:
    | 'SCHOOL_GPS'
    | 'CLASSROOM_GPS'
    | 'SCHOOL_GPS_AND_QR'
    | 'CLASSROOM_QR'
    | 'NONE';
  earlySignInWindowMinutes: number;
  gracePeriodMinutes: number;
  lateThresholdMinutes: number;
  missingSignInThresholdMinutes: number;
  requireSignOut: boolean;
  requireGps: boolean;
  requireQr: boolean;
  timezone: string;
  updatedAt?: string;
}

export interface SchoolLocation {
  schoolName: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  gpsAccuracyThresholdMeters: number;
  verificationPolicy: SchoolSettings['verificationPolicy'];
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface CorrectionRequest {
  id: string;
  attendanceId?: string | null;
  scheduleId: string;
  teacherId: string;
  teacherName?: string;
  lectureDate: string;
  requestedStatus: AttendanceStatus;
  requestedStart?: string | null;
  requestedEnd?: string | null;
  reason: string;
  evidenceUrl?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'INFO_REQUESTED';
  adminResponse?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  subjectName?: string;
  gradeName?: string;
  sectionName?: string;
  classroomName?: string;
  startTime?: string;
  endTime?: string;
}

export interface MissedAlert {
  id: string;
  scheduleId: string;
  attendanceId?: string | null;
  teacherId: string;
  teacherName: string;
  employeeId?: string;
  lectureDate: string;
  type: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  message: string;
  adminComment?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  subjectName: string;
  gradeId: string;
  gradeName: string;
  sectionId: string;
  sectionName: string;
  classroomName: string;
  startTime: string;
  endTime: string;
}

export interface SubstituteAssignment {
  id: string;
  scheduleId: string;
  lectureDate: string;
  originalTeacherId: string;
  substituteTeacherId: string;
  reason?: string | null;
  createdAt: string;
  subjectName: string;
  classroomName: string;
  originalTeacherName: string;
}

export interface GpsVerificationRecord {
  id: string;
  attendanceId?: string | null;
  teacherId: string;
  scheduleId?: string | null;
  latitude: string;
  longitude: string;
  accuracyMeters?: string | null;
  distanceMeters: string;
  status: 'VERIFIED' | 'FAILED' | 'SKIPPED';
  reason?: string | null;
  suspicious: boolean;
  ipAddress?: string | null;
  createdAt: string;
}

export interface AttendanceReport {
  rows: AttendanceRecord[];
  summary: {
    total: number;
    onTime: number;
    late: number;
    completed: number;
    missed: number;
    missingSignOut: number;
    gpsVerified: number;
    qrVerified: number;
    attendancePercentage: number | null;
  };
  byTeacher: {
    teacherId: string;
    teacherName: string;
    total: number;
    attended: number;
    late: number;
    missed: number;
    attendancePercentage: number | null;
  }[];
}

export interface VerificationResult {
  verified: boolean;
  skipped: boolean;
  status: 'VERIFIED' | 'FAILED' | 'SKIPPED';
  distanceMeters: number;
  allowedRadiusMeters: number;
  accuracyMeters: number;
  suspicious: boolean;
  message: string;
}

export interface QrToken {
  token: string;
  payload: string;
  classroomId: string;
  classroomName: string;
  scheduleId: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface StaffProfile {
  id: string;
  userId: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone: string | null;
  position: string | null;
  status: AccountStatus;
  departmentId?: string | null;
  departmentName?: string | null;
}

export interface StaffAttendance {
  id: string;
  staffId: string;
  staffName?: string;
  employeeId?: string;
  attendanceDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  status: 'CHECKED_IN' | 'CHECKED_OUT' | 'MISSING_CHECK_OUT' | null;
  gpsVerified: boolean;
  qrVerified: boolean;
}

export interface StaffSchedule {
  id: string;
  staffId: string;
  startTime: string;
  endTime: string;
  workDays: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MyStaffSchedule {
  schedule: StaffSchedule | null;
  dayOfWeek: number;
  isWorkDay: boolean;
}
