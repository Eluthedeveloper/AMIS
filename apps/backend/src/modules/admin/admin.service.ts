import { and, count, desc, eq, gte, lte, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import {
  classrooms,
  grades,
  lectureSchedules,
  missedLectureAlerts,
  sections,
  subjects,
  teachers,
  users,
} from '../../database/schema';
import { AttendanceService } from '../attendance/attendance.service';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import { AuthUser } from '../../common/types/auth.types';
import { AuditService } from '../audit/audit.service';
import { ResolveAlertDto } from './admin.dto';
import { notFound } from '../../common/http-error';
export class AdminService {
  constructor(
    private readonly db: Database,
    private readonly attendance: AttendanceService,
    private readonly audit: AuditService,
  ) {}

  async dashboard(date?: string) {
    const live = await this.attendance.liveMonitoring(date);
    const teacherRows = await this.db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.status, 'ACTIVE'));

    const rows = live.rows;
    const started = rows.filter((r) => Boolean(r.actualStart)).length;
    const scheduled = rows.length;
    const missed = rows.filter((r) => r.status === 'MISSED').length;

    return {
      date: live.date,
      totalTeachers: teacherRows.length,
      scheduledLecturesToday: scheduled,
      lecturesStarted: started,
      lecturesCompleted: rows.filter((r) => Boolean(r.actualEnd)).length,
      lecturesWithoutSignIn: rows.filter((r) => r.missingSignIn).length,
      lateLectures: rows.filter((r) => (r.lateMinutes ?? 0) > 0).length,
      missedLectures: missed,
      averageLectureAttendancePercentage:
        scheduled > 0 ? Math.round((started / scheduled) * 1000) / 10 : null,
      live: rows,
    };
  }

  private alertFilters(query: {
    dateFrom?: string;
    dateTo?: string;
    teacherId?: string;
    gradeId?: string;
    sectionId?: string;
    subjectId?: string;
    status?: string;
    type?: string;
  }): SQL | undefined {
    const conditions: SQL[] = [];
    if (query.dateFrom) conditions.push(gte(missedLectureAlerts.lectureDate, query.dateFrom.slice(0, 10)));
    if (query.dateTo) conditions.push(lte(missedLectureAlerts.lectureDate, query.dateTo.slice(0, 10)));
    if (query.teacherId) conditions.push(eq(missedLectureAlerts.teacherId, query.teacherId));
    if (query.gradeId) conditions.push(eq(lectureSchedules.gradeId, query.gradeId));
    if (query.sectionId) conditions.push(eq(lectureSchedules.sectionId, query.sectionId));
    if (query.subjectId) conditions.push(eq(lectureSchedules.subjectId, query.subjectId));
    if (query.status) conditions.push(eq(missedLectureAlerts.status, query.status as never));
    if (query.type) conditions.push(eq(missedLectureAlerts.type, query.type));
    return conditions.length ? and(...conditions) : undefined;
  }

  async missedLectures(query: {
    page?: number;
    pageSize?: number;
    dateFrom?: string;
    dateTo?: string;
    teacherId?: string;
    gradeId?: string;
    sectionId?: string;
    subjectId?: string;
    status?: string;
    type?: string;
  }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);
    const where = this.alertFilters(query);

    const items = await this.db
      .select({
        id: missedLectureAlerts.id,
        scheduleId: missedLectureAlerts.scheduleId,
        attendanceId: missedLectureAlerts.attendanceId,
        teacherId: missedLectureAlerts.teacherId,
        teacherName: users.fullName,
        employeeId: teachers.employeeId,
        lectureDate: missedLectureAlerts.lectureDate,
        type: missedLectureAlerts.type,
        status: missedLectureAlerts.status,
        message: missedLectureAlerts.message,
        adminComment: missedLectureAlerts.adminComment,
        resolvedAt: missedLectureAlerts.resolvedAt,
        createdAt: missedLectureAlerts.createdAt,
        subjectName: subjects.name,
        gradeId: lectureSchedules.gradeId,
        gradeName: grades.name,
        sectionId: lectureSchedules.sectionId,
        sectionName: sections.name,
        classroomName: classrooms.name,
        startTime: lectureSchedules.startTime,
        endTime: lectureSchedules.endTime,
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
      .orderBy(desc(missedLectureAlerts.createdAt))
      .limit(limit)
      .offset(offset);

    const [total] = await this.db
      .select({ value: count() })
      .from(missedLectureAlerts)
      .innerJoin(lectureSchedules, eq(lectureSchedules.id, missedLectureAlerts.scheduleId))
      .where(where);

    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async resolveMissed(id: string, dto: ResolveAlertDto, actor: AuthUser) {
    const [alert] = await this.db
      .select()
      .from(missedLectureAlerts)
      .where(eq(missedLectureAlerts.id, id))
      .limit(1);
    if (!alert) throw notFound('Alert not found');
    await this.db
      .update(missedLectureAlerts)
      .set({
        status: dto.status,
        adminComment: dto.adminComment,
        resolvedBy: dto.status === 'RESOLVED' ? actor.userId : null,
        resolvedAt: dto.status === 'RESOLVED' ? new Date() : null,
      })
      .where(eq(missedLectureAlerts.id, id));
    await this.audit.log({
      userId: actor.userId,
      action: 'MISSED_ALERT_REVIEWED',
      entity: 'missed_lecture_alerts',
      entityId: id,
      details: { status: dto.status, comment: dto.adminComment },
    });
    return { message: 'Alert updated' };
  }
}
