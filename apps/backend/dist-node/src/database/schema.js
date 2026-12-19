"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.lectureSchedulesRelations = exports.teachersRelations = exports.usersRelations = exports.auditLogs = exports.schoolSettings = exports.notifications = exports.staffSchedules = exports.staffQrTokens = exports.staffAttendanceEvents = exports.staffAttendance = exports.staffProfiles = exports.qrTokens = exports.substituteAssignments = exports.missedLectureAlerts = exports.attendanceCorrectionRequests = exports.gpsVerificationRecords = exports.lectureAttendanceEvents = exports.lectureAttendance = exports.lectureScheduleVersions = exports.lectureSchedules = exports.teacherSubjectAssignments = exports.teachers = exports.classrooms = exports.campuses = exports.subjects = exports.sections = exports.grades = exports.semesters = exports.academicYears = exports.departments = exports.passwordResetTokens = exports.authSessions = exports.users = exports.verificationPolicyEnum = exports.staffAttendanceStatusEnum = exports.scheduleStatusEnum = exports.alertStatusEnum = exports.correctionStatusEnum = exports.verificationStatusEnum = exports.correctionRequestedStatusEnum = exports.attendanceStatusEnum = exports.accountStatusEnum = exports.userRoleEnum = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const mysql_core_1 = require("drizzle-orm/mysql-core");
const id = () => (0, mysql_core_1.varchar)('id', { length: 36 }).primaryKey();
const createdAt = () => (0, mysql_core_1.timestamp)('created_at').defaultNow().notNull();
const updatedAt = () => (0, mysql_core_1.timestamp)('updated_at').defaultNow().onUpdateNow().notNull();
exports.userRoleEnum = (0, mysql_core_1.mysqlEnum)('role', ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STAFF']);
exports.accountStatusEnum = (0, mysql_core_1.mysqlEnum)('status', ['ACTIVE', 'INACTIVE', 'SUSPENDED']);
exports.attendanceStatusEnum = (0, mysql_core_1.mysqlEnum)('status', [
    'SCHEDULED',
    'ON_TIME',
    'LATE',
    'MISSED',
    'MISSING_SIGN_OUT',
    'COMPLETED',
    'CANCELLED',
    'PENDING_REVIEW',
]);
exports.correctionRequestedStatusEnum = (0, mysql_core_1.mysqlEnum)('requested_status', [
    'SCHEDULED',
    'ON_TIME',
    'LATE',
    'MISSED',
    'MISSING_SIGN_OUT',
    'COMPLETED',
    'CANCELLED',
    'PENDING_REVIEW',
]);
exports.verificationStatusEnum = (0, mysql_core_1.mysqlEnum)('status', ['VERIFIED', 'FAILED', 'SKIPPED']);
exports.correctionStatusEnum = (0, mysql_core_1.mysqlEnum)('status', ['PENDING', 'APPROVED', 'REJECTED', 'INFO_REQUESTED']);
exports.alertStatusEnum = (0, mysql_core_1.mysqlEnum)('status', ['OPEN', 'RESOLVED', 'DISMISSED']);
exports.scheduleStatusEnum = (0, mysql_core_1.mysqlEnum)('status', ['ACTIVE', 'CANCELLED', 'ARCHIVED']);
exports.staffAttendanceStatusEnum = (0, mysql_core_1.mysqlEnum)('staff_attendance_status', [
    'CHECKED_IN',
    'CHECKED_OUT',
    'MISSING_CHECK_OUT',
]);
exports.verificationPolicyEnum = (0, mysql_core_1.mysqlEnum)('policy', [
    'SCHOOL_GPS',
    'CLASSROOM_GPS',
    'SCHOOL_GPS_AND_QR',
    'CLASSROOM_QR',
    'NONE',
]);
exports.users = (0, mysql_core_1.mysqlTable)('users', {
    id: id(),
    email: (0, mysql_core_1.varchar)('email', { length: 190 }).notNull(),
    passwordHash: (0, mysql_core_1.varchar)('password_hash', { length: 255 }).notNull(),
    fullName: (0, mysql_core_1.varchar)('full_name', { length: 150 }).notNull(),
    role: exports.userRoleEnum.notNull().default('TEACHER'),
    status: exports.accountStatusEnum.notNull().default('ACTIVE'),
    phone: (0, mysql_core_1.varchar)('phone', { length: 30 }),
    avatarUrl: (0, mysql_core_1.varchar)('avatar_url', { length: 500 }),
    mustChangePassword: (0, mysql_core_1.boolean)('must_change_password').notNull().default(false),
    lastLoginAt: (0, mysql_core_1.datetime)('last_login_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    emailIdx: (0, mysql_core_1.uniqueIndex)('users_email_idx').on(t.email),
    roleIdx: (0, mysql_core_1.index)('users_role_idx').on(t.role),
}));
exports.authSessions = (0, mysql_core_1.mysqlTable)('auth_sessions', {
    id: id(),
    userId: (0, mysql_core_1.varchar)('user_id', { length: 36 })
        .notNull()
        .references(() => exports.users.id, { onDelete: 'cascade' }),
    tokenHash: (0, mysql_core_1.varchar)('token_hash', { length: 255 }).notNull(),
    userAgent: (0, mysql_core_1.varchar)('user_agent', { length: 500 }),
    ipAddress: (0, mysql_core_1.varchar)('ip_address', { length: 64 }),
    expiresAt: (0, mysql_core_1.datetime)('expires_at').notNull(),
    revokedAt: (0, mysql_core_1.datetime)('revoked_at'),
    replacedBy: (0, mysql_core_1.varchar)('replaced_by', { length: 36 }),
    createdAt: createdAt(),
}, (t) => ({
    tokenIdx: (0, mysql_core_1.uniqueIndex)('auth_sessions_token_idx').on(t.tokenHash),
    userIdx: (0, mysql_core_1.index)('auth_sessions_user_idx').on(t.userId),
    expiresIdx: (0, mysql_core_1.index)('auth_sessions_expires_at_idx').on(t.expiresAt),
}));
exports.passwordResetTokens = (0, mysql_core_1.mysqlTable)('password_reset_tokens', {
    id: id(),
    userId: (0, mysql_core_1.varchar)('user_id', { length: 36 })
        .notNull()
        .references(() => exports.users.id, { onDelete: 'cascade' }),
    tokenHash: (0, mysql_core_1.varchar)('token_hash', { length: 255 }).notNull(),
    expiresAt: (0, mysql_core_1.datetime)('expires_at').notNull(),
    usedAt: (0, mysql_core_1.datetime)('used_at'),
    createdAt: createdAt(),
}, (t) => ({
    tokenIdx: (0, mysql_core_1.uniqueIndex)('password_reset_token_idx').on(t.tokenHash),
    expiresIdx: (0, mysql_core_1.index)('password_reset_tokens_expires_at_idx').on(t.expiresAt),
}));
exports.departments = (0, mysql_core_1.mysqlTable)('departments', {
    id: id(),
    name: (0, mysql_core_1.varchar)('name', { length: 150 }).notNull(),
    code: (0, mysql_core_1.varchar)('code', { length: 20 }).notNull(),
    isActive: (0, mysql_core_1.boolean)('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({ codeIdx: (0, mysql_core_1.uniqueIndex)('departments_code_idx').on(t.code) }));
exports.academicYears = (0, mysql_core_1.mysqlTable)('academic_years', {
    id: id(),
    name: (0, mysql_core_1.varchar)('name', { length: 50 }).notNull(),
    startDate: (0, mysql_core_1.datetime)('start_date').notNull(),
    endDate: (0, mysql_core_1.datetime)('end_date').notNull(),
    isActive: (0, mysql_core_1.boolean)('is_active').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({ nameIdx: (0, mysql_core_1.uniqueIndex)('academic_years_name_idx').on(t.name) }));
exports.semesters = (0, mysql_core_1.mysqlTable)('semesters', {
    id: id(),
    academicYearId: (0, mysql_core_1.varchar)('academic_year_id', { length: 36 })
        .notNull()
        .references(() => exports.academicYears.id, { onDelete: 'cascade' }),
    name: (0, mysql_core_1.varchar)('name', { length: 50 }).notNull(),
    startDate: (0, mysql_core_1.datetime)('start_date').notNull(),
    endDate: (0, mysql_core_1.datetime)('end_date').notNull(),
    isActive: (0, mysql_core_1.boolean)('is_active').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({ yearIdx: (0, mysql_core_1.index)('semesters_year_idx').on(t.academicYearId) }));
exports.grades = (0, mysql_core_1.mysqlTable)('grades', {
    id: id(),
    name: (0, mysql_core_1.varchar)('name', { length: 50 }).notNull(),
    level: (0, mysql_core_1.int)('level').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({ levelIdx: (0, mysql_core_1.uniqueIndex)('grades_level_idx').on(t.level) }));
exports.sections = (0, mysql_core_1.mysqlTable)('sections', {
    id: id(),
    gradeId: (0, mysql_core_1.varchar)('grade_id', { length: 36 })
        .notNull()
        .references(() => exports.grades.id, { onDelete: 'cascade' }),
    name: (0, mysql_core_1.varchar)('name', { length: 50 }).notNull(),
    capacity: (0, mysql_core_1.int)('capacity').default(40),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({ gradeIdx: (0, mysql_core_1.index)('sections_grade_idx').on(t.gradeId) }));
exports.subjects = (0, mysql_core_1.mysqlTable)('subjects', {
    id: id(),
    name: (0, mysql_core_1.varchar)('name', { length: 150 }).notNull(),
    code: (0, mysql_core_1.varchar)('code', { length: 30 }).notNull(),
    departmentId: (0, mysql_core_1.varchar)('department_id', { length: 36 }).references(() => exports.departments.id, {
        onDelete: 'set null',
    }),
    isActive: (0, mysql_core_1.boolean)('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({ codeIdx: (0, mysql_core_1.uniqueIndex)('subjects_code_idx').on(t.code) }));
exports.campuses = (0, mysql_core_1.mysqlTable)('campuses', {
    id: id(),
    name: (0, mysql_core_1.varchar)('name', { length: 150 }).notNull(),
    code: (0, mysql_core_1.varchar)('code', { length: 30 }).notNull(),
    address: (0, mysql_core_1.varchar)('address', { length: 500 }),
    latitude: (0, mysql_core_1.decimal)('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: (0, mysql_core_1.decimal)('longitude', { precision: 10, scale: 7 }).notNull(),
    radiusMeters: (0, mysql_core_1.int)('radius_meters').notNull().default(200),
    gpsAccuracyThresholdMeters: (0, mysql_core_1.int)('gps_accuracy_threshold').notNull().default(150),
    isActive: (0, mysql_core_1.boolean)('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({ codeIdx: (0, mysql_core_1.uniqueIndex)('campuses_code_idx').on(t.code) }));
exports.classrooms = (0, mysql_core_1.mysqlTable)('classrooms', {
    id: id(),
    name: (0, mysql_core_1.varchar)('name', { length: 100 }).notNull(),
    code: (0, mysql_core_1.varchar)('code', { length: 30 }).notNull(),
    campusId: (0, mysql_core_1.varchar)('campus_id', { length: 36 }).references(() => exports.campuses.id, {
        onDelete: 'set null',
    }),
    building: (0, mysql_core_1.varchar)('building', { length: 100 }),
    floor: (0, mysql_core_1.varchar)('floor', { length: 30 }),
    capacity: (0, mysql_core_1.int)('capacity').default(40),
    latitude: (0, mysql_core_1.decimal)('latitude', { precision: 10, scale: 7 }),
    longitude: (0, mysql_core_1.decimal)('longitude', { precision: 10, scale: 7 }),
    radiusMeters: (0, mysql_core_1.int)('radius_meters').default(50),
    qrEnabled: (0, mysql_core_1.boolean)('qr_enabled').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    codeIdx: (0, mysql_core_1.uniqueIndex)('classrooms_code_idx').on(t.code),
    campusIdx: (0, mysql_core_1.index)('classrooms_campus_idx').on(t.campusId),
}));
exports.teachers = (0, mysql_core_1.mysqlTable)('teachers', {
    id: id(),
    userId: (0, mysql_core_1.varchar)('user_id', { length: 36 })
        .notNull()
        .references(() => exports.users.id, { onDelete: 'cascade' }),
    employeeId: (0, mysql_core_1.varchar)('employee_id', { length: 30 }).notNull(),
    departmentId: (0, mysql_core_1.varchar)('department_id', { length: 36 }).references(() => exports.departments.id, {
        onDelete: 'set null',
    }),
    phone: (0, mysql_core_1.varchar)('phone', { length: 30 }),
    profileImageUrl: (0, mysql_core_1.varchar)('profile_image_url', { length: 500 }),
    status: exports.accountStatusEnum.notNull().default('ACTIVE'),
    hireDate: (0, mysql_core_1.datetime)('hire_date'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    userIdx: (0, mysql_core_1.uniqueIndex)('teachers_user_idx').on(t.userId),
    employeeIdx: (0, mysql_core_1.uniqueIndex)('teachers_employee_idx').on(t.employeeId),
    deptIdx: (0, mysql_core_1.index)('teachers_dept_idx').on(t.departmentId),
}));
exports.teacherSubjectAssignments = (0, mysql_core_1.mysqlTable)('teacher_subject_assignments', {
    id: id(),
    teacherId: (0, mysql_core_1.varchar)('teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'cascade' }),
    subjectId: (0, mysql_core_1.varchar)('subject_id', { length: 36 })
        .notNull()
        .references(() => exports.subjects.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
}, (t) => ({
    uniq: (0, mysql_core_1.uniqueIndex)('teacher_subject_uniq').on(t.teacherId, t.subjectId),
}));
exports.lectureSchedules = (0, mysql_core_1.mysqlTable)('lecture_schedules', {
    id: id(),
    academicYearId: (0, mysql_core_1.varchar)('academic_year_id', { length: 36 })
        .notNull()
        .references(() => exports.academicYears.id, { onDelete: 'restrict' }),
    semesterId: (0, mysql_core_1.varchar)('semester_id', { length: 36 })
        .notNull()
        .references(() => exports.semesters.id, { onDelete: 'restrict' }),
    gradeId: (0, mysql_core_1.varchar)('grade_id', { length: 36 })
        .notNull()
        .references(() => exports.grades.id, { onDelete: 'restrict' }),
    sectionId: (0, mysql_core_1.varchar)('section_id', { length: 36 })
        .notNull()
        .references(() => exports.sections.id, { onDelete: 'restrict' }),
    subjectId: (0, mysql_core_1.varchar)('subject_id', { length: 36 })
        .notNull()
        .references(() => exports.subjects.id, { onDelete: 'restrict' }),
    teacherId: (0, mysql_core_1.varchar)('teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'restrict' }),
    classroomId: (0, mysql_core_1.varchar)('classroom_id', { length: 36 })
        .notNull()
        .references(() => exports.classrooms.id, { onDelete: 'restrict' }),
    dayOfWeek: (0, mysql_core_1.int)('day_of_week').notNull(),
    startTime: (0, mysql_core_1.varchar)('start_time', { length: 5 }).notNull(),
    endTime: (0, mysql_core_1.varchar)('end_time', { length: 5 }).notNull(),
    version: (0, mysql_core_1.int)('version').notNull().default(1),
    status: exports.scheduleStatusEnum.notNull().default('ACTIVE'),
    effectiveFrom: (0, mysql_core_1.datetime)('effective_from').notNull(),
    effectiveTo: (0, mysql_core_1.datetime)('effective_to'),
    createdBy: (0, mysql_core_1.varchar)('created_by', { length: 36 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    teacherDayIdx: (0, mysql_core_1.index)('schedules_teacher_day_idx').on(t.teacherId, t.dayOfWeek),
    classroomDayIdx: (0, mysql_core_1.index)('schedules_classroom_day_idx').on(t.classroomId, t.dayOfWeek),
    sectionIdx: (0, mysql_core_1.index)('schedules_section_idx').on(t.sectionId),
    semesterIdx: (0, mysql_core_1.index)('schedules_semester_idx').on(t.semesterId),
}));
exports.lectureScheduleVersions = (0, mysql_core_1.mysqlTable)('lecture_schedule_versions', {
    id: id(),
    scheduleId: (0, mysql_core_1.varchar)('schedule_id', { length: 36 })
        .notNull()
        .references(() => exports.lectureSchedules.id, { onDelete: 'cascade' }),
    version: (0, mysql_core_1.int)('version').notNull(),
    snapshot: (0, mysql_core_1.text)('snapshot').notNull(),
    changedBy: (0, mysql_core_1.varchar)('changed_by', { length: 36 }),
    reason: (0, mysql_core_1.varchar)('reason', { length: 500 }),
    createdAt: createdAt(),
}, (t) => ({
    scheduleIdx: (0, mysql_core_1.index)('schedule_versions_schedule_idx').on(t.scheduleId),
    uniq: (0, mysql_core_1.uniqueIndex)('schedule_versions_uniq').on(t.scheduleId, t.version),
}));
exports.lectureAttendance = (0, mysql_core_1.mysqlTable)('lecture_attendance', {
    id: id(),
    scheduleId: (0, mysql_core_1.varchar)('schedule_id', { length: 36 })
        .notNull()
        .references(() => exports.lectureSchedules.id, { onDelete: 'restrict' }),
    scheduleVersion: (0, mysql_core_1.int)('schedule_version').notNull().default(1),
    teacherId: (0, mysql_core_1.varchar)('teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'restrict' }),
    substituteTeacherId: (0, mysql_core_1.varchar)('substitute_teacher_id', { length: 36 }).references(() => exports.teachers.id, { onDelete: 'set null' }),
    lectureDate: (0, mysql_core_1.varchar)('lecture_date', { length: 10 }).notNull(),
    subjectId: (0, mysql_core_1.varchar)('subject_id', { length: 36 })
        .notNull()
        .references(() => exports.subjects.id, { onDelete: 'restrict' }),
    gradeId: (0, mysql_core_1.varchar)('grade_id', { length: 36 })
        .notNull()
        .references(() => exports.grades.id, { onDelete: 'restrict' }),
    sectionId: (0, mysql_core_1.varchar)('section_id', { length: 36 })
        .notNull()
        .references(() => exports.sections.id, { onDelete: 'restrict' }),
    classroomId: (0, mysql_core_1.varchar)('classroom_id', { length: 36 })
        .notNull()
        .references(() => exports.classrooms.id, { onDelete: 'restrict' }),
    scheduledStart: (0, mysql_core_1.datetime)('scheduled_start').notNull(),
    scheduledEnd: (0, mysql_core_1.datetime)('scheduled_end').notNull(),
    actualStart: (0, mysql_core_1.datetime)('actual_start'),
    actualEnd: (0, mysql_core_1.datetime)('actual_end'),
    status: exports.attendanceStatusEnum.notNull().default('SCHEDULED'),
    lateMinutes: (0, mysql_core_1.int)('late_minutes').notNull().default(0),
    earlyLeaveMinutes: (0, mysql_core_1.int)('early_leave_minutes').notNull().default(0),
    gpsVerified: (0, mysql_core_1.boolean)('gps_verified').notNull().default(false),
    qrVerified: (0, mysql_core_1.boolean)('qr_verified').notNull().default(false),
    startLatitude: (0, mysql_core_1.decimal)('start_latitude', { precision: 10, scale: 7 }),
    startLongitude: (0, mysql_core_1.decimal)('start_longitude', { precision: 10, scale: 7 }),
    startAccuracy: (0, mysql_core_1.decimal)('start_accuracy', { precision: 8, scale: 2 }),
    startDistanceMeters: (0, mysql_core_1.decimal)('start_distance', { precision: 10, scale: 2 }),
    endLatitude: (0, mysql_core_1.decimal)('end_latitude', { precision: 10, scale: 7 }),
    endLongitude: (0, mysql_core_1.decimal)('end_longitude', { precision: 10, scale: 7 }),
    endDistanceMeters: (0, mysql_core_1.decimal)('end_distance', { precision: 10, scale: 2 }),
    notes: (0, mysql_core_1.varchar)('notes', { length: 500 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    uniqueLecture: (0, mysql_core_1.uniqueIndex)('attendance_unique_idx').on(t.scheduleId, t.teacherId, t.lectureDate),
    teacherDateIdx: (0, mysql_core_1.index)('attendance_teacher_date_idx').on(t.teacherId, t.lectureDate),
    dateIdx: (0, mysql_core_1.index)('attendance_date_idx').on(t.lectureDate),
    statusIdx: (0, mysql_core_1.index)('attendance_status_idx').on(t.status),
}));
exports.lectureAttendanceEvents = (0, mysql_core_1.mysqlTable)('lecture_attendance_events', {
    id: id(),
    attendanceId: (0, mysql_core_1.varchar)('attendance_id', { length: 36 })
        .notNull()
        .references(() => exports.lectureAttendance.id, { onDelete: 'cascade' }),
    eventType: (0, mysql_core_1.varchar)('event_type', { length: 40 }).notNull(),
    actorId: (0, mysql_core_1.varchar)('actor_id', { length: 36 }),
    metadata: (0, mysql_core_1.text)('metadata'),
    createdAt: createdAt(),
}, (t) => ({ attendanceIdx: (0, mysql_core_1.index)('attendance_events_attendance_idx').on(t.attendanceId) }));
exports.gpsVerificationRecords = (0, mysql_core_1.mysqlTable)('gps_verification_records', {
    id: id(),
    attendanceId: (0, mysql_core_1.varchar)('attendance_id', { length: 36 }).references(() => exports.lectureAttendance.id, { onDelete: 'set null' }),
    teacherId: (0, mysql_core_1.varchar)('teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'cascade' }),
    scheduleId: (0, mysql_core_1.varchar)('schedule_id', { length: 36 }).references(() => exports.lectureSchedules.id, {
        onDelete: 'set null',
    }),
    latitude: (0, mysql_core_1.decimal)('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: (0, mysql_core_1.decimal)('longitude', { precision: 10, scale: 7 }).notNull(),
    accuracyMeters: (0, mysql_core_1.decimal)('accuracy', { precision: 8, scale: 2 }),
    distanceMeters: (0, mysql_core_1.decimal)('distance', { precision: 10, scale: 2 }).notNull(),
    status: exports.verificationStatusEnum.notNull(),
    reason: (0, mysql_core_1.varchar)('reason', { length: 255 }),
    suspicious: (0, mysql_core_1.boolean)('suspicious').notNull().default(false),
    ipAddress: (0, mysql_core_1.varchar)('ip_address', { length: 64 }),
    createdAt: createdAt(),
}, (t) => ({
    teacherIdx: (0, mysql_core_1.index)('gps_teacher_idx').on(t.teacherId),
    attendanceIdx: (0, mysql_core_1.index)('gps_attendance_idx').on(t.attendanceId),
}));
exports.attendanceCorrectionRequests = (0, mysql_core_1.mysqlTable)('attendance_correction_requests', {
    id: id(),
    attendanceId: (0, mysql_core_1.varchar)('attendance_id', { length: 36 }).references(() => exports.lectureAttendance.id, { onDelete: 'set null' }),
    scheduleId: (0, mysql_core_1.varchar)('schedule_id', { length: 36 })
        .notNull()
        .references(() => exports.lectureSchedules.id, { onDelete: 'cascade' }),
    teacherId: (0, mysql_core_1.varchar)('teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'cascade' }),
    lectureDate: (0, mysql_core_1.varchar)('lecture_date', { length: 10 }).notNull(),
    requestedStatus: exports.correctionRequestedStatusEnum.notNull(),
    requestedStart: (0, mysql_core_1.datetime)('requested_start'),
    requestedEnd: (0, mysql_core_1.datetime)('requested_end'),
    reason: (0, mysql_core_1.text)('reason').notNull(),
    evidenceUrl: (0, mysql_core_1.varchar)('evidence_url', { length: 500 }),
    status: exports.correctionStatusEnum.notNull().default('PENDING'),
    adminResponse: (0, mysql_core_1.text)('admin_response'),
    reviewedBy: (0, mysql_core_1.varchar)('reviewed_by', { length: 36 }),
    reviewedAt: (0, mysql_core_1.datetime)('reviewed_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    teacherIdx: (0, mysql_core_1.index)('corrections_teacher_idx').on(t.teacherId),
    statusIdx: (0, mysql_core_1.index)('corrections_status_idx').on(t.status),
}));
exports.missedLectureAlerts = (0, mysql_core_1.mysqlTable)('missed_lecture_alerts', {
    id: id(),
    scheduleId: (0, mysql_core_1.varchar)('schedule_id', { length: 36 })
        .notNull()
        .references(() => exports.lectureSchedules.id, { onDelete: 'cascade' }),
    attendanceId: (0, mysql_core_1.varchar)('attendance_id', { length: 36 }).references(() => exports.lectureAttendance.id, { onDelete: 'set null' }),
    teacherId: (0, mysql_core_1.varchar)('teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'cascade' }),
    lectureDate: (0, mysql_core_1.varchar)('lecture_date', { length: 10 }).notNull(),
    type: (0, mysql_core_1.varchar)('type', { length: 40 }).notNull(),
    status: exports.alertStatusEnum.notNull().default('OPEN'),
    message: (0, mysql_core_1.varchar)('message', { length: 500 }),
    adminComment: (0, mysql_core_1.text)('admin_comment'),
    resolvedBy: (0, mysql_core_1.varchar)('resolved_by', { length: 36 }),
    resolvedAt: (0, mysql_core_1.datetime)('resolved_at'),
    createdAt: createdAt(),
}, (t) => ({
    uniq: (0, mysql_core_1.uniqueIndex)('alerts_unique_idx').on(t.scheduleId, t.teacherId, t.lectureDate, t.type),
    statusIdx: (0, mysql_core_1.index)('alerts_status_idx').on(t.status),
    dateIdx: (0, mysql_core_1.index)('alerts_date_idx').on(t.lectureDate),
}));
exports.substituteAssignments = (0, mysql_core_1.mysqlTable)('substitute_assignments', {
    id: id(),
    scheduleId: (0, mysql_core_1.varchar)('schedule_id', { length: 36 })
        .notNull()
        .references(() => exports.lectureSchedules.id, { onDelete: 'cascade' }),
    lectureDate: (0, mysql_core_1.varchar)('lecture_date', { length: 10 }).notNull(),
    originalTeacherId: (0, mysql_core_1.varchar)('original_teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'cascade' }),
    substituteTeacherId: (0, mysql_core_1.varchar)('substitute_teacher_id', { length: 36 })
        .notNull()
        .references(() => exports.teachers.id, { onDelete: 'cascade' }),
    reason: (0, mysql_core_1.varchar)('reason', { length: 500 }),
    createdBy: (0, mysql_core_1.varchar)('created_by', { length: 36 }),
    createdAt: createdAt(),
}, (t) => ({
    uniq: (0, mysql_core_1.uniqueIndex)('substitute_uniq').on(t.scheduleId, t.lectureDate),
    dateIdx: (0, mysql_core_1.index)('substitute_date_idx').on(t.lectureDate),
}));
exports.qrTokens = (0, mysql_core_1.mysqlTable)('qr_tokens', {
    id: id(),
    classroomId: (0, mysql_core_1.varchar)('classroom_id', { length: 36 })
        .notNull()
        .references(() => exports.classrooms.id, { onDelete: 'cascade' }),
    scheduleId: (0, mysql_core_1.varchar)('schedule_id', { length: 36 })
        .notNull()
        .references(() => exports.lectureSchedules.id, { onDelete: 'cascade' }),
    tokenHash: (0, mysql_core_1.varchar)('token_hash', { length: 255 }).notNull(),
    expiresAt: (0, mysql_core_1.datetime)('expires_at').notNull(),
    usedAt: (0, mysql_core_1.datetime)('used_at'),
    usedBy: (0, mysql_core_1.varchar)('used_by', { length: 36 }),
    createdBy: (0, mysql_core_1.varchar)('created_by', { length: 36 }),
    createdAt: createdAt(),
}, (t) => ({
    tokenIdx: (0, mysql_core_1.uniqueIndex)('qr_token_hash_idx').on(t.tokenHash),
    scheduleIdx: (0, mysql_core_1.index)('qr_schedule_idx').on(t.scheduleId),
    expiresIdx: (0, mysql_core_1.index)('qr_tokens_expires_at_idx').on(t.expiresAt),
}));
exports.staffProfiles = (0, mysql_core_1.mysqlTable)('staff_profiles', {
    id: id(),
    userId: (0, mysql_core_1.varchar)('user_id', { length: 36 })
        .notNull()
        .references(() => exports.users.id, { onDelete: 'cascade' }),
    employeeId: (0, mysql_core_1.varchar)('employee_id', { length: 30 }).notNull(),
    departmentId: (0, mysql_core_1.varchar)('department_id', { length: 36 }).references(() => exports.departments.id, { onDelete: 'set null' }),
    phone: (0, mysql_core_1.varchar)('phone', { length: 30 }),
    position: (0, mysql_core_1.varchar)('position', { length: 120 }),
    status: exports.accountStatusEnum.notNull().default('ACTIVE'),
    hireDate: (0, mysql_core_1.datetime)('hire_date'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    userIdx: (0, mysql_core_1.uniqueIndex)('staff_profiles_user_idx').on(t.userId),
    employeeIdx: (0, mysql_core_1.uniqueIndex)('staff_profiles_employee_idx').on(t.employeeId),
    deptIdx: (0, mysql_core_1.index)('staff_profiles_dept_idx').on(t.departmentId),
}));
exports.staffAttendance = (0, mysql_core_1.mysqlTable)('staff_attendance', {
    id: id(),
    staffId: (0, mysql_core_1.varchar)('staff_id', { length: 36 })
        .notNull()
        .references(() => exports.staffProfiles.id, { onDelete: 'cascade' }),
    attendanceDate: (0, mysql_core_1.varchar)('attendance_date', { length: 10 }).notNull(),
    checkInAt: (0, mysql_core_1.datetime)('check_in_at'),
    checkOutAt: (0, mysql_core_1.datetime)('check_out_at'),
    status: exports.staffAttendanceStatusEnum.notNull().default('CHECKED_IN'),
    gpsVerified: (0, mysql_core_1.boolean)('gps_verified').notNull().default(false),
    qrVerified: (0, mysql_core_1.boolean)('qr_verified').notNull().default(false),
    checkInLatitude: (0, mysql_core_1.decimal)('check_in_latitude', { precision: 10, scale: 7 }),
    checkInLongitude: (0, mysql_core_1.decimal)('check_in_longitude', { precision: 10, scale: 7 }),
    checkInAccuracy: (0, mysql_core_1.decimal)('check_in_accuracy', { precision: 8, scale: 2 }),
    checkInDistanceMeters: (0, mysql_core_1.decimal)('check_in_distance', { precision: 10, scale: 2 }),
    checkOutLatitude: (0, mysql_core_1.decimal)('check_out_latitude', { precision: 10, scale: 7 }),
    checkOutLongitude: (0, mysql_core_1.decimal)('check_out_longitude', { precision: 10, scale: 7 }),
    checkOutDistanceMeters: (0, mysql_core_1.decimal)('check_out_distance', { precision: 10, scale: 2 }),
    notes: (0, mysql_core_1.varchar)('notes', { length: 500 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    uniq: (0, mysql_core_1.uniqueIndex)('staff_attendance_unique_idx').on(t.staffId, t.attendanceDate),
    dateIdx: (0, mysql_core_1.index)('staff_attendance_date_idx').on(t.attendanceDate),
    statusIdx: (0, mysql_core_1.index)('staff_attendance_status_idx').on(t.status),
}));
exports.staffAttendanceEvents = (0, mysql_core_1.mysqlTable)('staff_attendance_events', {
    id: id(),
    attendanceId: (0, mysql_core_1.varchar)('attendance_id', { length: 36 })
        .notNull()
        .references(() => exports.staffAttendance.id, { onDelete: 'cascade' }),
    eventType: (0, mysql_core_1.varchar)('event_type', { length: 40 }).notNull(),
    actorId: (0, mysql_core_1.varchar)('actor_id', { length: 36 }),
    metadata: (0, mysql_core_1.text)('metadata'),
    createdAt: createdAt(),
}, (t) => ({ attendanceIdx: (0, mysql_core_1.index)('staff_attendance_events_idx').on(t.attendanceId) }));
exports.staffQrTokens = (0, mysql_core_1.mysqlTable)('staff_qr_tokens', {
    id: id(),
    tokenHash: (0, mysql_core_1.varchar)('token_hash', { length: 255 }).notNull(),
    expiresAt: (0, mysql_core_1.datetime)('expires_at').notNull(),
    usedAt: (0, mysql_core_1.datetime)('used_at'),
    usedBy: (0, mysql_core_1.varchar)('used_by', { length: 36 }),
    createdBy: (0, mysql_core_1.varchar)('created_by', { length: 36 }),
    createdAt: createdAt(),
}, (t) => ({
    tokenIdx: (0, mysql_core_1.uniqueIndex)('staff_qr_token_idx').on(t.tokenHash),
    expiresIdx: (0, mysql_core_1.index)('staff_qr_tokens_expires_at_idx').on(t.expiresAt),
}));
exports.staffSchedules = (0, mysql_core_1.mysqlTable)('staff_schedules', {
    id: id(),
    staffId: (0, mysql_core_1.varchar)('staff_id', { length: 36 })
        .notNull()
        .references(() => exports.staffProfiles.id, { onDelete: 'cascade' }),
    startTime: (0, mysql_core_1.varchar)('start_time', { length: 5 }).notNull(),
    endTime: (0, mysql_core_1.varchar)('end_time', { length: 5 }).notNull(),
    workDays: (0, mysql_core_1.varchar)('work_days', { length: 20 }).notNull().default('1,2,3,4,5'),
    createdBy: (0, mysql_core_1.varchar)('created_by', { length: 36 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => ({
    staffIdx: (0, mysql_core_1.uniqueIndex)('staff_schedules_staff_idx').on(t.staffId),
}));
exports.notifications = (0, mysql_core_1.mysqlTable)('notifications', {
    id: id(),
    userId: (0, mysql_core_1.varchar)('user_id', { length: 36 })
        .notNull()
        .references(() => exports.users.id, { onDelete: 'cascade' }),
    title: (0, mysql_core_1.varchar)('title', { length: 200 }).notNull(),
    message: (0, mysql_core_1.text)('message').notNull(),
    type: (0, mysql_core_1.varchar)('type', { length: 50 }).notNull().default('INFO'),
    link: (0, mysql_core_1.varchar)('link', { length: 255 }),
    isRead: (0, mysql_core_1.boolean)('is_read').notNull().default(false),
    createdAt: createdAt(),
}, (t) => ({
    userIdx: (0, mysql_core_1.index)('notifications_user_idx').on(t.userId, t.isRead),
}));
exports.schoolSettings = (0, mysql_core_1.mysqlTable)('school_settings', {
    id: (0, mysql_core_1.varchar)('id', { length: 36 }).primaryKey().default('singleton'),
    schoolName: (0, mysql_core_1.varchar)('school_name', { length: 200 }).notNull().default('Bright Victory Academy'),
    address: (0, mysql_core_1.varchar)('address', { length: 500 }),
    latitude: (0, mysql_core_1.decimal)('latitude', { precision: 10, scale: 7 }).notNull().default('9.0300000'),
    longitude: (0, mysql_core_1.decimal)('longitude', { precision: 10, scale: 7 }).notNull().default('38.7400000'),
    geofenceRadiusMeters: (0, mysql_core_1.int)('geofence_radius_meters').notNull().default(150),
    gpsAccuracyThresholdMeters: (0, mysql_core_1.int)('gps_accuracy_threshold').notNull().default(100),
    verificationPolicy: exports.verificationPolicyEnum.notNull().default('SCHOOL_GPS'),
    earlySignInWindowMinutes: (0, mysql_core_1.int)('early_sign_in_window').notNull().default(15),
    gracePeriodMinutes: (0, mysql_core_1.int)('grace_period').notNull().default(5),
    lateThresholdMinutes: (0, mysql_core_1.int)('late_threshold').notNull().default(5),
    missingSignInThresholdMinutes: (0, mysql_core_1.int)('missing_sign_in_threshold').notNull().default(15),
    requireSignOut: (0, mysql_core_1.boolean)('require_sign_out').notNull().default(true),
    requireGps: (0, mysql_core_1.boolean)('require_gps').notNull().default(true),
    requireQr: (0, mysql_core_1.boolean)('require_qr').notNull().default(false),
    timezone: (0, mysql_core_1.varchar)('timezone', { length: 60 }).notNull().default('Africa/Addis_Ababa'),
    updatedAt: updatedAt(),
});
exports.auditLogs = (0, mysql_core_1.mysqlTable)('audit_logs', {
    id: id(),
    userId: (0, mysql_core_1.varchar)('user_id', { length: 36 }),
    action: (0, mysql_core_1.varchar)('action', { length: 100 }).notNull(),
    entity: (0, mysql_core_1.varchar)('entity', { length: 100 }),
    entityId: (0, mysql_core_1.varchar)('entity_id', { length: 36 }),
    details: (0, mysql_core_1.text)('details'),
    ipAddress: (0, mysql_core_1.varchar)('ip_address', { length: 64 }),
    userAgent: (0, mysql_core_1.varchar)('user_agent', { length: 500 }),
    createdAt: createdAt(),
}, (t) => ({
    userIdx: (0, mysql_core_1.index)('audit_user_idx').on(t.userId),
    entityIdx: (0, mysql_core_1.index)('audit_entity_idx').on(t.entity, t.entityId),
    createdIdx: (0, mysql_core_1.index)('audit_created_idx').on(t.createdAt),
}));
exports.usersRelations = (0, drizzle_orm_1.relations)(exports.users, ({ one, many }) => ({
    teacher: one(exports.teachers, { fields: [exports.users.id], references: [exports.teachers.userId] }),
    sessions: many(exports.authSessions),
    notifications: many(exports.notifications),
}));
exports.teachersRelations = (0, drizzle_orm_1.relations)(exports.teachers, ({ one, many }) => ({
    user: one(exports.users, { fields: [exports.teachers.userId], references: [exports.users.id] }),
    department: one(exports.departments, { fields: [exports.teachers.departmentId], references: [exports.departments.id] }),
    schedules: many(exports.lectureSchedules),
}));
exports.lectureSchedulesRelations = (0, drizzle_orm_1.relations)(exports.lectureSchedules, ({ one, many }) => ({
    teacher: one(exports.teachers, { fields: [exports.lectureSchedules.teacherId], references: [exports.teachers.id] }),
    subject: one(exports.subjects, { fields: [exports.lectureSchedules.subjectId], references: [exports.subjects.id] }),
    grade: one(exports.grades, { fields: [exports.lectureSchedules.gradeId], references: [exports.grades.id] }),
    section: one(exports.sections, { fields: [exports.lectureSchedules.sectionId], references: [exports.sections.id] }),
    classroom: one(exports.classrooms, { fields: [exports.lectureSchedules.classroomId], references: [exports.classrooms.id] }),
    attendance: many(exports.lectureAttendance),
}));
//# sourceMappingURL=schema.js.map