import { and, desc, eq, gte, lte, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import {
  classrooms,
  grades,
  lectureAttendance,
  lectureSchedules,
  missedLectureAlerts,
  sections,
  subjects,
  teachers,
  users,
} from '../../database/schema';

export interface ReportQuery {
  dateFrom?: string;
  dateTo?: string;
  teacherId?: string;
  subjectId?: string;
  gradeId?: string;
  sectionId?: string;
  classroomId?: string;
  status?: string;
  departmentId?: string;
}

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const raw = value instanceof Date ? value.toISOString() : String(value);
  // Guard against spreadsheet formula injection (cells starting with =, +, -, @, tab or CR).
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) lines.push(row.map(csvEscape).join(','));
  return '\uFEFF' + lines.join('\r\n');
}export class ReportsService {
  constructor(private readonly db: Database) {}

  private filters(query: ReportQuery): SQL | undefined {
    const conditions: SQL[] = [];
    if (query.dateFrom) conditions.push(gte(lectureAttendance.lectureDate, query.dateFrom.slice(0, 10)));
    if (query.dateTo) conditions.push(lte(lectureAttendance.lectureDate, query.dateTo.slice(0, 10)));
    if (query.teacherId) conditions.push(eq(lectureAttendance.teacherId, query.teacherId));
    if (query.subjectId) conditions.push(eq(lectureAttendance.subjectId, query.subjectId));
    if (query.gradeId) conditions.push(eq(lectureAttendance.gradeId, query.gradeId));
    if (query.sectionId) conditions.push(eq(lectureAttendance.sectionId, query.sectionId));
    if (query.classroomId) conditions.push(eq(lectureAttendance.classroomId, query.classroomId));
    if (query.status) conditions.push(eq(lectureAttendance.status, query.status as never));
    if (query.departmentId) conditions.push(eq(teachers.departmentId, query.departmentId));
    return conditions.length ? and(...conditions) : undefined;
  }

  private baseSelect() {
    return this.db
      .select({
        id: lectureAttendance.id,
        lectureDate: lectureAttendance.lectureDate,
        teacherId: lectureAttendance.teacherId,
        teacherName: users.fullName,
        employeeId: teachers.employeeId,
        subjectName: subjects.name,
        gradeName: grades.name,
        sectionName: sections.name,
        classroomName: classrooms.name,
        scheduledStart: lectureAttendance.scheduledStart,
        scheduledEnd: lectureAttendance.scheduledEnd,
        actualStart: lectureAttendance.actualStart,
        actualEnd: lectureAttendance.actualEnd,
        status: lectureAttendance.status,
        lateMinutes: lectureAttendance.lateMinutes,
        earlyLeaveMinutes: lectureAttendance.earlyLeaveMinutes,
        gpsVerified: lectureAttendance.gpsVerified,
        qrVerified: lectureAttendance.qrVerified,
      })
      .from(lectureAttendance)
      .innerJoin(teachers, eq(teachers.id, lectureAttendance.teacherId))
      .innerJoin(users, eq(users.id, teachers.userId))
      .innerJoin(subjects, eq(subjects.id, lectureAttendance.subjectId))
      .innerJoin(grades, eq(grades.id, lectureAttendance.gradeId))
      .innerJoin(sections, eq(sections.id, lectureAttendance.sectionId))
      .innerJoin(classrooms, eq(classrooms.id, lectureAttendance.classroomId));
  }

  async attendanceReport(query: ReportQuery) {
    const where = this.filters(query);
    const rows = await this.baseSelect()
      .where(where)
      .orderBy(desc(lectureAttendance.lectureDate), desc(lectureAttendance.scheduledStart))
      .limit(10000);

    const counts = {
      total: rows.length,
      onTime: rows.filter((r) => r.status === 'ON_TIME').length,
      late: rows.filter((r) => (r.lateMinutes ?? 0) > 0).length,
      completed: rows.filter((r) => r.status === 'COMPLETED').length,
      missed: rows.filter((r) => r.status === 'MISSED').length,
      missingSignOut: rows.filter((r) => r.status === 'MISSING_SIGN_OUT').length,
      gpsVerified: rows.filter((r) => r.gpsVerified).length,
      qrVerified: rows.filter((r) => r.qrVerified).length,
    };
    const attended = rows.filter(
      (r) =>
        r.actualStart != null && r.status !== 'MISSED' && r.status !== 'MISSING_SIGN_OUT',
    ).length;
    const expected = attended + counts.missed + counts.missingSignOut;

    const byTeacherMap = new Map<string, { teacherId: string; teacherName: string; total: number; attended: number; late: number; missed: number }>();
    for (const r of rows) {
      const entry =
        byTeacherMap.get(r.teacherId) ??
        { teacherId: r.teacherId, teacherName: r.teacherName, total: 0, attended: 0, late: 0, missed: 0 };
      entry.total += 1;
      if (r.actualStart != null && !['MISSED', 'MISSING_SIGN_OUT'].includes(r.status)) entry.attended += 1;
      if ((r.lateMinutes ?? 0) > 0) entry.late += 1;
      if (['MISSED', 'MISSING_SIGN_OUT'].includes(r.status)) entry.missed += 1;
      byTeacherMap.set(r.teacherId, entry);
    }

    return {
      rows,
      summary: {
        ...counts,
        attendancePercentage: expected > 0 ? Math.round((attended / expected) * 1000) / 10 : null,
      },
      byTeacher: Array.from(byTeacherMap.values()).map((t) => ({
        ...t,
        attendancePercentage:
          t.attended + t.missed > 0
            ? Math.round((t.attended / (t.attended + t.missed)) * 1000) / 10
            : null,
      })),
    };
  }

  async missedReport(query: ReportQuery) {
    const conditions: SQL[] = [];
    if (query.dateFrom) conditions.push(gte(missedLectureAlerts.lectureDate, query.dateFrom.slice(0, 10)));
    if (query.dateTo) conditions.push(lte(missedLectureAlerts.lectureDate, query.dateTo.slice(0, 10)));
    if (query.teacherId) conditions.push(eq(missedLectureAlerts.teacherId, query.teacherId));
    if (query.subjectId) conditions.push(eq(lectureSchedules.subjectId, query.subjectId));
    if (query.gradeId) conditions.push(eq(lectureSchedules.gradeId, query.gradeId));
    if (query.sectionId) conditions.push(eq(lectureSchedules.sectionId, query.sectionId));
    const where = conditions.length ? and(...conditions) : undefined;

    const rows = await this.db
      .select({
        id: missedLectureAlerts.id,
        lectureDate: missedLectureAlerts.lectureDate,
        teacherName: users.fullName,
        employeeId: teachers.employeeId,
        type: missedLectureAlerts.type,
        status: missedLectureAlerts.status,
        message: missedLectureAlerts.message,
        subjectName: subjects.name,
        gradeName: grades.name,
        sectionName: sections.name,
        classroomName: classrooms.name,
        createdAt: missedLectureAlerts.createdAt,
      })
      .from(missedLectureAlerts)
      .innerJoin(teachers, eq(teachers.id, missedLectureAlerts.teacherId))
      .innerJoin(users, eq(users.id, teachers.userId))
      .innerJoin(lectureSchedules, eq(lectureSchedules.id, missedLectureAlerts.scheduleId))
      .innerJoin(subjects, eq(subjects.id, lectureSchedules.subjectId))
      .innerJoin(grades, eq(grades.id, lectureSchedules.gradeId))
      .innerJoin(sections, eq(sections.id, lectureSchedules.sectionId))
      .innerJoin(classrooms, eq(classrooms.id, lectureSchedules.classroomId))
      .where(where)
      .orderBy(desc(missedLectureAlerts.lectureDate))
      .limit(10000);

    return { rows, summary: { total: rows.length } };
  }
}
