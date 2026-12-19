import { relations } from 'drizzle-orm';
import {
  boolean,
  datetime,
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';

const id = () => varchar('id', { length: 36 }).primaryKey();
const createdAt = () => timestamp('created_at').defaultNow().notNull();
const updatedAt = () => timestamp('updated_at').defaultNow().onUpdateNow().notNull();

export const userRoleEnum = mysqlEnum('role', ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STAFF']);
export const accountStatusEnum = mysqlEnum('status', ['ACTIVE', 'INACTIVE', 'SUSPENDED']);
export const attendanceStatusEnum = mysqlEnum('status', [
  'SCHEDULED',
  'ON_TIME',
  'LATE',
  'MISSED',
  'MISSING_SIGN_OUT',
  'COMPLETED',
  'CANCELLED',
  'PENDING_REVIEW',
]);
export const correctionRequestedStatusEnum = mysqlEnum('requested_status', [
  'SCHEDULED',
  'ON_TIME',
  'LATE',
  'MISSED',
  'MISSING_SIGN_OUT',
  'COMPLETED',
  'CANCELLED',
  'PENDING_REVIEW',
]);
export const verificationStatusEnum = mysqlEnum('status', ['VERIFIED', 'FAILED', 'SKIPPED']);
export const correctionStatusEnum = mysqlEnum('status', ['PENDING', 'APPROVED', 'REJECTED', 'INFO_REQUESTED']);
export const alertStatusEnum = mysqlEnum('status', ['OPEN', 'RESOLVED', 'DISMISSED']);
export const scheduleStatusEnum = mysqlEnum('status', ['ACTIVE', 'CANCELLED', 'ARCHIVED']);

export const staffAttendanceStatusEnum = mysqlEnum('staff_attendance_status', [
  'CHECKED_IN',
  'CHECKED_OUT',
  'MISSING_CHECK_OUT',
]);

export const verificationPolicyEnum = mysqlEnum('policy', [
  'SCHOOL_GPS',
  'CLASSROOM_GPS',
  'SCHOOL_GPS_AND_QR',
  'CLASSROOM_QR',
  'NONE',
]);

// ---------------------------------------------------------------------------
// Identity & Access
// ---------------------------------------------------------------------------
export const users = mysqlTable(
  'users',
  {
    id: id(),
    email: varchar('email', { length: 190 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    role: userRoleEnum.notNull().default('TEACHER'),
    status: accountStatusEnum.notNull().default('ACTIVE'),
    phone: varchar('phone', { length: 30 }),
    avatarUrl: varchar('avatar_url', { length: 500 }),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    lastLoginAt: datetime('last_login_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
    roleIdx: index('users_role_idx').on(t.role),
  }),
);

export const authSessions = mysqlTable(
  'auth_sessions',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 255 }).notNull(),
    userAgent: varchar('user_agent', { length: 500 }),
    ipAddress: varchar('ip_address', { length: 64 }),
    expiresAt: datetime('expires_at').notNull(),
    revokedAt: datetime('revoked_at'),
    replacedBy: varchar('replaced_by', { length: 36 }),
    createdAt: createdAt(),
  },
  (t) => ({
    tokenIdx: uniqueIndex('auth_sessions_token_idx').on(t.tokenHash),
    userIdx: index('auth_sessions_user_idx').on(t.userId),
    expiresIdx: index('auth_sessions_expires_at_idx').on(t.expiresAt),
  }),
);

export const passwordResetTokens = mysqlTable(
  'password_reset_tokens',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 255 }).notNull(),
    expiresAt: datetime('expires_at').notNull(),
    usedAt: datetime('used_at'),
    createdAt: createdAt(),
  },
  (t) => ({
    tokenIdx: uniqueIndex('password_reset_token_idx').on(t.tokenHash),
    expiresIdx: index('password_reset_tokens_expires_at_idx').on(t.expiresAt),
  }),
);

// ---------------------------------------------------------------------------
// Academic structure
// ---------------------------------------------------------------------------
export const departments = mysqlTable(
  'departments',
  {
    id: id(),
    name: varchar('name', { length: 150 }).notNull(),
    code: varchar('code', { length: 20 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ codeIdx: uniqueIndex('departments_code_idx').on(t.code) }),
);

export const academicYears = mysqlTable(
  'academic_years',
  {
    id: id(),
    name: varchar('name', { length: 50 }).notNull(),
    startDate: datetime('start_date').notNull(),
    endDate: datetime('end_date').notNull(),
    isActive: boolean('is_active').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ nameIdx: uniqueIndex('academic_years_name_idx').on(t.name) }),
);

export const semesters = mysqlTable(
  'semesters',
  {
    id: id(),
    academicYearId: varchar('academic_year_id', { length: 36 })
      .notNull()
      .references(() => academicYears.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 50 }).notNull(),
    startDate: datetime('start_date').notNull(),
    endDate: datetime('end_date').notNull(),
    isActive: boolean('is_active').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ yearIdx: index('semesters_year_idx').on(t.academicYearId) }),
);

export const grades = mysqlTable(
  'grades',
  {
    id: id(),
    name: varchar('name', { length: 50 }).notNull(),
    level: int('level').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ levelIdx: uniqueIndex('grades_level_idx').on(t.level) }),
);

export const sections = mysqlTable(
  'sections',
  {
    id: id(),
    gradeId: varchar('grade_id', { length: 36 })
      .notNull()
      .references(() => grades.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 50 }).notNull(),
    capacity: int('capacity').default(40),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ gradeIdx: index('sections_grade_idx').on(t.gradeId) }),
);

export const subjects = mysqlTable(
  'subjects',
  {
    id: id(),
    name: varchar('name', { length: 150 }).notNull(),
    code: varchar('code', { length: 30 }).notNull(),
    departmentId: varchar('department_id', { length: 36 }).references(() => departments.id, {
      onDelete: 'set null',
    }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ codeIdx: uniqueIndex('subjects_code_idx').on(t.code) }),
);

export const campuses = mysqlTable(
  'campuses',
  {
    id: id(),
    name: varchar('name', { length: 150 }).notNull(),
    code: varchar('code', { length: 30 }).notNull(),
    address: varchar('address', { length: 500 }),
    latitude: decimal('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: decimal('longitude', { precision: 10, scale: 7 }).notNull(),
    radiusMeters: int('radius_meters').notNull().default(200),
    gpsAccuracyThresholdMeters: int('gps_accuracy_threshold').notNull().default(150),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ codeIdx: uniqueIndex('campuses_code_idx').on(t.code) }),
);

export const classrooms = mysqlTable(
  'classrooms',
  {
    id: id(),
    name: varchar('name', { length: 100 }).notNull(),
    code: varchar('code', { length: 30 }).notNull(),
    campusId: varchar('campus_id', { length: 36 }).references(() => campuses.id, {
      onDelete: 'set null',
    }),
    building: varchar('building', { length: 100 }),
    floor: varchar('floor', { length: 30 }),
    capacity: int('capacity').default(40),
    latitude: decimal('latitude', { precision: 10, scale: 7 }),
    longitude: decimal('longitude', { precision: 10, scale: 7 }),
    radiusMeters: int('radius_meters').default(50),
    qrEnabled: boolean('qr_enabled').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    codeIdx: uniqueIndex('classrooms_code_idx').on(t.code),
    campusIdx: index('classrooms_campus_idx').on(t.campusId),
  }),
);

// ---------------------------------------------------------------------------
// Teachers
// ---------------------------------------------------------------------------
export const teachers = mysqlTable(
  'teachers',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    employeeId: varchar('employee_id', { length: 30 }).notNull(),
    departmentId: varchar('department_id', { length: 36 }).references(() => departments.id, {
      onDelete: 'set null',
    }),
    phone: varchar('phone', { length: 30 }),
    profileImageUrl: varchar('profile_image_url', { length: 500 }),
    status: accountStatusEnum.notNull().default('ACTIVE'),
    hireDate: datetime('hire_date'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    userIdx: uniqueIndex('teachers_user_idx').on(t.userId),
    employeeIdx: uniqueIndex('teachers_employee_idx').on(t.employeeId),
    deptIdx: index('teachers_dept_idx').on(t.departmentId),
  }),
);

export const teacherSubjectAssignments = mysqlTable(
  'teacher_subject_assignments',
  {
    id: id(),
    teacherId: varchar('teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    subjectId: varchar('subject_id', { length: 36 })
      .notNull()
      .references(() => subjects.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => ({
    uniq: uniqueIndex('teacher_subject_uniq').on(t.teacherId, t.subjectId),
  }),
);

// ---------------------------------------------------------------------------
// Scheduling
// ---------------------------------------------------------------------------
export const lectureSchedules = mysqlTable(
  'lecture_schedules',
  {
    id: id(),
    academicYearId: varchar('academic_year_id', { length: 36 })
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    semesterId: varchar('semester_id', { length: 36 })
      .notNull()
      .references(() => semesters.id, { onDelete: 'restrict' }),
    gradeId: varchar('grade_id', { length: 36 })
      .notNull()
      .references(() => grades.id, { onDelete: 'restrict' }),
    sectionId: varchar('section_id', { length: 36 })
      .notNull()
      .references(() => sections.id, { onDelete: 'restrict' }),
    subjectId: varchar('subject_id', { length: 36 })
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    teacherId: varchar('teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'restrict' }),
    classroomId: varchar('classroom_id', { length: 36 })
      .notNull()
      .references(() => classrooms.id, { onDelete: 'restrict' }),
    dayOfWeek: int('day_of_week').notNull(), // 0=Sunday .. 6=Saturday
    startTime: varchar('start_time', { length: 5 }).notNull(), // HH:mm
    endTime: varchar('end_time', { length: 5 }).notNull(),
    version: int('version').notNull().default(1),
    status: scheduleStatusEnum.notNull().default('ACTIVE'),
    effectiveFrom: datetime('effective_from').notNull(),
    effectiveTo: datetime('effective_to'),
    createdBy: varchar('created_by', { length: 36 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    teacherDayIdx: index('schedules_teacher_day_idx').on(t.teacherId, t.dayOfWeek),
    classroomDayIdx: index('schedules_classroom_day_idx').on(t.classroomId, t.dayOfWeek),
    sectionIdx: index('schedules_section_idx').on(t.sectionId),
    semesterIdx: index('schedules_semester_idx').on(t.semesterId),
  }),
);

export const lectureScheduleVersions = mysqlTable(
  'lecture_schedule_versions',
  {
    id: id(),
    scheduleId: varchar('schedule_id', { length: 36 })
      .notNull()
      .references(() => lectureSchedules.id, { onDelete: 'cascade' }),
    version: int('version').notNull(),
    snapshot: text('snapshot').notNull(), // JSON snapshot of schedule at this version
    changedBy: varchar('changed_by', { length: 36 }),
    reason: varchar('reason', { length: 500 }),
    createdAt: createdAt(),
  },
  (t) => ({
    scheduleIdx: index('schedule_versions_schedule_idx').on(t.scheduleId),
    uniq: uniqueIndex('schedule_versions_uniq').on(t.scheduleId, t.version),
  }),
);

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------
export const lectureAttendance = mysqlTable(
  'lecture_attendance',
  {
    id: id(),
    scheduleId: varchar('schedule_id', { length: 36 })
      .notNull()
      .references(() => lectureSchedules.id, { onDelete: 'restrict' }),
    scheduleVersion: int('schedule_version').notNull().default(1),
    teacherId: varchar('teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'restrict' }),
    substituteTeacherId: varchar('substitute_teacher_id', { length: 36 }).references(
      () => teachers.id,
      { onDelete: 'set null' },
    ),
    lectureDate: varchar('lecture_date', { length: 10 }).notNull(), // YYYY-MM-DD school-local date
    subjectId: varchar('subject_id', { length: 36 })
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    gradeId: varchar('grade_id', { length: 36 })
      .notNull()
      .references(() => grades.id, { onDelete: 'restrict' }),
    sectionId: varchar('section_id', { length: 36 })
      .notNull()
      .references(() => sections.id, { onDelete: 'restrict' }),
    classroomId: varchar('classroom_id', { length: 36 })
      .notNull()
      .references(() => classrooms.id, { onDelete: 'restrict' }),
    scheduledStart: datetime('scheduled_start').notNull(),
    scheduledEnd: datetime('scheduled_end').notNull(),
    actualStart: datetime('actual_start'),
    actualEnd: datetime('actual_end'),
    status: attendanceStatusEnum.notNull().default('SCHEDULED'),
    lateMinutes: int('late_minutes').notNull().default(0),
    earlyLeaveMinutes: int('early_leave_minutes').notNull().default(0),
    gpsVerified: boolean('gps_verified').notNull().default(false),
    qrVerified: boolean('qr_verified').notNull().default(false),
    startLatitude: decimal('start_latitude', { precision: 10, scale: 7 }),
    startLongitude: decimal('start_longitude', { precision: 10, scale: 7 }),
    startAccuracy: decimal('start_accuracy', { precision: 8, scale: 2 }),
    startDistanceMeters: decimal('start_distance', { precision: 10, scale: 2 }),
    endLatitude: decimal('end_latitude', { precision: 10, scale: 7 }),
    endLongitude: decimal('end_longitude', { precision: 10, scale: 7 }),
    endDistanceMeters: decimal('end_distance', { precision: 10, scale: 2 }),
    notes: varchar('notes', { length: 500 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    uniqueLecture: uniqueIndex('attendance_unique_idx').on(t.scheduleId, t.teacherId, t.lectureDate),
    teacherDateIdx: index('attendance_teacher_date_idx').on(t.teacherId, t.lectureDate),
    dateIdx: index('attendance_date_idx').on(t.lectureDate),
    statusIdx: index('attendance_status_idx').on(t.status),
  }),
);

export const lectureAttendanceEvents = mysqlTable(
  'lecture_attendance_events',
  {
    id: id(),
    attendanceId: varchar('attendance_id', { length: 36 })
      .notNull()
      .references(() => lectureAttendance.id, { onDelete: 'cascade' }),
    eventType: varchar('event_type', { length: 40 }).notNull(), // SIGN_IN, SIGN_OUT, CORRECTION, AUTO_MISSED, SUBSTITUTE
    actorId: varchar('actor_id', { length: 36 }),
    metadata: text('metadata'),
    createdAt: createdAt(),
  },
  (t) => ({ attendanceIdx: index('attendance_events_attendance_idx').on(t.attendanceId) }),
);

export const gpsVerificationRecords = mysqlTable(
  'gps_verification_records',
  {
    id: id(),
    attendanceId: varchar('attendance_id', { length: 36 }).references(
      () => lectureAttendance.id,
      { onDelete: 'set null' },
    ),
    teacherId: varchar('teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    scheduleId: varchar('schedule_id', { length: 36 }).references(() => lectureSchedules.id, {
      onDelete: 'set null',
    }),
    latitude: decimal('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: decimal('longitude', { precision: 10, scale: 7 }).notNull(),
    accuracyMeters: decimal('accuracy', { precision: 8, scale: 2 }),
    distanceMeters: decimal('distance', { precision: 10, scale: 2 }).notNull(),
    status: verificationStatusEnum.notNull(),
    reason: varchar('reason', { length: 255 }),
    suspicious: boolean('suspicious').notNull().default(false),
    ipAddress: varchar('ip_address', { length: 64 }),
    createdAt: createdAt(),
  },
  (t) => ({
    teacherIdx: index('gps_teacher_idx').on(t.teacherId),
    attendanceIdx: index('gps_attendance_idx').on(t.attendanceId),
  }),
);

// ---------------------------------------------------------------------------
// Corrections / Alerts / Substitutes
// ---------------------------------------------------------------------------
export const attendanceCorrectionRequests = mysqlTable(
  'attendance_correction_requests',
  {
    id: id(),
    attendanceId: varchar('attendance_id', { length: 36 }).references(
      () => lectureAttendance.id,
      { onDelete: 'set null' },
    ),
    scheduleId: varchar('schedule_id', { length: 36 })
      .notNull()
      .references(() => lectureSchedules.id, { onDelete: 'cascade' }),
    teacherId: varchar('teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    lectureDate: varchar('lecture_date', { length: 10 }).notNull(),
    requestedStatus: correctionRequestedStatusEnum.notNull(),
    requestedStart: datetime('requested_start'),
    requestedEnd: datetime('requested_end'),
    reason: text('reason').notNull(),
    evidenceUrl: varchar('evidence_url', { length: 500 }),
    status: correctionStatusEnum.notNull().default('PENDING'),
    adminResponse: text('admin_response'),
    reviewedBy: varchar('reviewed_by', { length: 36 }),
    reviewedAt: datetime('reviewed_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    teacherIdx: index('corrections_teacher_idx').on(t.teacherId),
    statusIdx: index('corrections_status_idx').on(t.status),
  }),
);

export const missedLectureAlerts = mysqlTable(
  'missed_lecture_alerts',
  {
    id: id(),
    scheduleId: varchar('schedule_id', { length: 36 })
      .notNull()
      .references(() => lectureSchedules.id, { onDelete: 'cascade' }),
    attendanceId: varchar('attendance_id', { length: 36 }).references(
      () => lectureAttendance.id,
      { onDelete: 'set null' },
    ),
    teacherId: varchar('teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    lectureDate: varchar('lecture_date', { length: 10 }).notNull(),
    type: varchar('type', { length: 40 }).notNull(), // MISSED_SIGN_IN, LATE_SIGN_IN, MISSING_SIGN_OUT
    status: alertStatusEnum.notNull().default('OPEN'),
    message: varchar('message', { length: 500 }),
    adminComment: text('admin_comment'),
    resolvedBy: varchar('resolved_by', { length: 36 }),
    resolvedAt: datetime('resolved_at'),
    createdAt: createdAt(),
  },
  (t) => ({
    uniq: uniqueIndex('alerts_unique_idx').on(t.scheduleId, t.teacherId, t.lectureDate, t.type),
    statusIdx: index('alerts_status_idx').on(t.status),
    dateIdx: index('alerts_date_idx').on(t.lectureDate),
  }),
);

export const substituteAssignments = mysqlTable(
  'substitute_assignments',
  {
    id: id(),
    scheduleId: varchar('schedule_id', { length: 36 })
      .notNull()
      .references(() => lectureSchedules.id, { onDelete: 'cascade' }),
    lectureDate: varchar('lecture_date', { length: 10 }).notNull(),
    originalTeacherId: varchar('original_teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    substituteTeacherId: varchar('substitute_teacher_id', { length: 36 })
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    reason: varchar('reason', { length: 500 }),
    createdBy: varchar('created_by', { length: 36 }),
    createdAt: createdAt(),
  },
  (t) => ({
    uniq: uniqueIndex('substitute_uniq').on(t.scheduleId, t.lectureDate),
    dateIdx: index('substitute_date_idx').on(t.lectureDate),
  }),
);

// ---------------------------------------------------------------------------
// QR / Notifications / Settings / Audit
// ---------------------------------------------------------------------------
export const qrTokens = mysqlTable(
  'qr_tokens',
  {
    id: id(),
    classroomId: varchar('classroom_id', { length: 36 })
      .notNull()
      .references(() => classrooms.id, { onDelete: 'cascade' }),
    scheduleId: varchar('schedule_id', { length: 36 })
      .notNull()
      .references(() => lectureSchedules.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 255 }).notNull(),
    expiresAt: datetime('expires_at').notNull(),
    usedAt: datetime('used_at'),
    usedBy: varchar('used_by', { length: 36 }),
    createdBy: varchar('created_by', { length: 36 }),
    createdAt: createdAt(),
  },
  (t) => ({
    tokenIdx: uniqueIndex('qr_token_hash_idx').on(t.tokenHash),
    scheduleIdx: index('qr_schedule_idx').on(t.scheduleId),
    expiresIdx: index('qr_tokens_expires_at_idx').on(t.expiresAt),
  }),
);


// ---------------------------------------------------------------------------
// Staff (non-teaching employees) daily attendance
// ---------------------------------------------------------------------------
export const staffProfiles = mysqlTable(
  'staff_profiles',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    employeeId: varchar('employee_id', { length: 30 }).notNull(),
    departmentId: varchar('department_id', { length: 36 }).references(() => departments.id, { onDelete: 'set null' }),
    phone: varchar('phone', { length: 30 }),
    position: varchar('position', { length: 120 }),
    status: accountStatusEnum.notNull().default('ACTIVE'),
    hireDate: datetime('hire_date'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    userIdx: uniqueIndex('staff_profiles_user_idx').on(t.userId),
    employeeIdx: uniqueIndex('staff_profiles_employee_idx').on(t.employeeId),
    deptIdx: index('staff_profiles_dept_idx').on(t.departmentId),
  }),
);

export const staffAttendance = mysqlTable(
  'staff_attendance',
  {
    id: id(),
    staffId: varchar('staff_id', { length: 36 })
      .notNull()
      .references(() => staffProfiles.id, { onDelete: 'cascade' }),
    attendanceDate: varchar('attendance_date', { length: 10 }).notNull(),
    checkInAt: datetime('check_in_at'),
    checkOutAt: datetime('check_out_at'),
    status: staffAttendanceStatusEnum.notNull().default('CHECKED_IN'),
    gpsVerified: boolean('gps_verified').notNull().default(false),
    qrVerified: boolean('qr_verified').notNull().default(false),
    checkInLatitude: decimal('check_in_latitude', { precision: 10, scale: 7 }),
    checkInLongitude: decimal('check_in_longitude', { precision: 10, scale: 7 }),
    checkInAccuracy: decimal('check_in_accuracy', { precision: 8, scale: 2 }),
    checkInDistanceMeters: decimal('check_in_distance', { precision: 10, scale: 2 }),
    checkOutLatitude: decimal('check_out_latitude', { precision: 10, scale: 7 }),
    checkOutLongitude: decimal('check_out_longitude', { precision: 10, scale: 7 }),
    checkOutDistanceMeters: decimal('check_out_distance', { precision: 10, scale: 2 }),
    notes: varchar('notes', { length: 500 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    uniq: uniqueIndex('staff_attendance_unique_idx').on(t.staffId, t.attendanceDate),
    dateIdx: index('staff_attendance_date_idx').on(t.attendanceDate),
    statusIdx: index('staff_attendance_status_idx').on(t.status),
  }),
);

export const staffAttendanceEvents = mysqlTable(
  'staff_attendance_events',
  {
    id: id(),
    attendanceId: varchar('attendance_id', { length: 36 })
      .notNull()
      .references(() => staffAttendance.id, { onDelete: 'cascade' }),
    eventType: varchar('event_type', { length: 40 }).notNull(),
    actorId: varchar('actor_id', { length: 36 }),
    metadata: text('metadata'),
    createdAt: createdAt(),
  },
  (t) => ({ attendanceIdx: index('staff_attendance_events_idx').on(t.attendanceId) }),
);

export const staffQrTokens = mysqlTable(
  'staff_qr_tokens',
  {
    id: id(),
    tokenHash: varchar('token_hash', { length: 255 }).notNull(),
    expiresAt: datetime('expires_at').notNull(),
    usedAt: datetime('used_at'),
    usedBy: varchar('used_by', { length: 36 }),
    createdBy: varchar('created_by', { length: 36 }),
    createdAt: createdAt(),
  },
  (t) => ({
    tokenIdx: uniqueIndex('staff_qr_token_idx').on(t.tokenHash),
    expiresIdx: index('staff_qr_tokens_expires_at_idx').on(t.expiresAt),
  }),
);

export const staffSchedules = mysqlTable(
  'staff_schedules',
  {
    id: id(),
    staffId: varchar('staff_id', { length: 36 })
      .notNull()
      .references(() => staffProfiles.id, { onDelete: 'cascade' }),
    startTime: varchar('start_time', { length: 5 }).notNull(),
    endTime: varchar('end_time', { length: 5 }).notNull(),
    workDays: varchar('work_days', { length: 20 }).notNull().default('1,2,3,4,5'),
    createdBy: varchar('created_by', { length: 36 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    staffIdx: uniqueIndex('staff_schedules_staff_idx').on(t.staffId),
  }),
);


export const notifications = mysqlTable(
  'notifications',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    message: text('message').notNull(),
    type: varchar('type', { length: 50 }).notNull().default('INFO'),
    link: varchar('link', { length: 255 }),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => ({
    userIdx: index('notifications_user_idx').on(t.userId, t.isRead),
  }),
);

export const schoolSettings = mysqlTable('school_settings', {
  id: varchar('id', { length: 36 }).primaryKey().default('singleton'),
  schoolName: varchar('school_name', { length: 200 }).notNull().default('Bright Victory Academy'),
  address: varchar('address', { length: 500 }),
  latitude: decimal('latitude', { precision: 10, scale: 7 }).notNull().default('9.0300000'),
  longitude: decimal('longitude', { precision: 10, scale: 7 }).notNull().default('38.7400000'),
  geofenceRadiusMeters: int('geofence_radius_meters').notNull().default(150),
  gpsAccuracyThresholdMeters: int('gps_accuracy_threshold').notNull().default(100),
  verificationPolicy: verificationPolicyEnum.notNull().default('SCHOOL_GPS'),
  earlySignInWindowMinutes: int('early_sign_in_window').notNull().default(15),
  gracePeriodMinutes: int('grace_period').notNull().default(5),
  lateThresholdMinutes: int('late_threshold').notNull().default(5),
  missingSignInThresholdMinutes: int('missing_sign_in_threshold').notNull().default(15),
  requireSignOut: boolean('require_sign_out').notNull().default(true),
  requireGps: boolean('require_gps').notNull().default(true),
  requireQr: boolean('require_qr').notNull().default(false),
  timezone: varchar('timezone', { length: 60 }).notNull().default('Africa/Addis_Ababa'),
  updatedAt: updatedAt(),
});

export const auditLogs = mysqlTable(
  'audit_logs',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 }),
    action: varchar('action', { length: 100 }).notNull(),
    entity: varchar('entity', { length: 100 }),
    entityId: varchar('entity_id', { length: 36 }),
    details: text('details'),
    ipAddress: varchar('ip_address', { length: 64 }),
    userAgent: varchar('user_agent', { length: 500 }),
    createdAt: createdAt(),
  },
  (t) => ({
    userIdx: index('audit_user_idx').on(t.userId),
    entityIdx: index('audit_entity_idx').on(t.entity, t.entityId),
    createdIdx: index('audit_created_idx').on(t.createdAt),
  }),
);

// ---------------------------------------------------------------------------
// Relations (used by relational queries where relevant)
// ---------------------------------------------------------------------------
export const usersRelations = relations(users, ({ one, many }) => ({
  teacher: one(teachers, { fields: [users.id], references: [teachers.userId] }),
  sessions: many(authSessions),
  notifications: many(notifications),
}));

export const teachersRelations = relations(teachers, ({ one, many }) => ({
  user: one(users, { fields: [teachers.userId], references: [users.id] }),
  department: one(departments, { fields: [teachers.departmentId], references: [departments.id] }),
  schedules: many(lectureSchedules),
}));

export const lectureSchedulesRelations = relations(lectureSchedules, ({ one, many }) => ({
  teacher: one(teachers, { fields: [lectureSchedules.teacherId], references: [teachers.id] }),
  subject: one(subjects, { fields: [lectureSchedules.subjectId], references: [subjects.id] }),
  grade: one(grades, { fields: [lectureSchedules.gradeId], references: [grades.id] }),
  section: one(sections, { fields: [lectureSchedules.sectionId], references: [sections.id] }),
  classroom: one(classrooms, { fields: [lectureSchedules.classroomId], references: [classrooms.id] }),
  attendance: many(lectureAttendance),
}));

export type User = typeof users.$inferSelect;
export type Teacher = typeof teachers.$inferSelect;
export type LectureSchedule = typeof lectureSchedules.$inferSelect;
export type LectureAttendance = typeof lectureAttendance.$inferSelect;
export type SchoolSettings = typeof schoolSettings.$inferSelect;
