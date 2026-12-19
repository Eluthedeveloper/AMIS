import { and, count, desc, eq, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import {
  attendanceCorrectionRequests,
  classrooms,
  grades,
  lectureAttendance,
  lectureAttendanceEvents,
  lectureSchedules,
  sections,
  subjects,
  teachers,
  users,
} from '../../database/schema';
import { AuthUser } from '../../common/types/auth.types';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import { zonedDateTime } from '../../common/utils/time';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../audit/audit.service';
import { SettingsService } from '../settings/settings.service';
import { CreateCorrectionDto, ReviewCorrectionDto } from './corrections.dto';
import { conflict, forbidden, notFound } from '../../common/http-error';
export class CorrectionsService {
  constructor(
    private readonly db: Database,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  async create(authUser: AuthUser, dto: CreateCorrectionDto) {
    if (!authUser.teacherId) throw forbidden('No teacher profile linked to this account');
    const [schedule] = await this.db
      .select()
      .from(lectureSchedules)
      .where(eq(lectureSchedules.id, dto.scheduleId))
      .limit(1);
    if (!schedule) throw notFound('Schedule not found');
    if (schedule.teacherId !== authUser.teacherId) {
      throw forbidden('You can only request corrections for your own lectures');
    }
    const lectureDate = dto.lectureDate.slice(0, 10);

    const [attendance] = await this.db
      .select()
      .from(lectureAttendance)
      .where(
        and(
          eq(lectureAttendance.scheduleId, dto.scheduleId),
          eq(lectureAttendance.teacherId, authUser.teacherId),
          eq(lectureAttendance.lectureDate, lectureDate),
        ),
      )
      .limit(1);

    const id = newId();
    await this.db.insert(attendanceCorrectionRequests).values({
      id,
      attendanceId: attendance?.id,
      scheduleId: dto.scheduleId,
      teacherId: authUser.teacherId,
      lectureDate,
      requestedStatus: dto.requestedStatus,
      requestedStart: dto.requestedStart ? new Date(dto.requestedStart) : undefined,
      requestedEnd: dto.requestedEnd ? new Date(dto.requestedEnd) : undefined,
      reason: dto.reason,
      evidenceUrl: dto.evidenceUrl,
    });

    await this.notifications.notifyAdmins(
      'New attendance correction request',
      `${authUser.fullName} submitted a correction request for ${lectureDate}.`,
      'INFO',
      '/admin/corrections',
    );
    await this.audit.log({
      userId: authUser.userId,
      action: 'CORRECTION_REQUESTED',
      entity: 'attendance_correction_requests',
      entityId: id,
      details: { scheduleId: dto.scheduleId, lectureDate },
    });
    return this.getById(id);
  }

  private baseSelect() {
    return this.db
      .select({
        id: attendanceCorrectionRequests.id,
        attendanceId: attendanceCorrectionRequests.attendanceId,
        scheduleId: attendanceCorrectionRequests.scheduleId,
        teacherId: attendanceCorrectionRequests.teacherId,
        teacherName: users.fullName,
        lectureDate: attendanceCorrectionRequests.lectureDate,
        requestedStatus: attendanceCorrectionRequests.requestedStatus,
        requestedStart: attendanceCorrectionRequests.requestedStart,
        requestedEnd: attendanceCorrectionRequests.requestedEnd,
        reason: attendanceCorrectionRequests.reason,
        evidenceUrl: attendanceCorrectionRequests.evidenceUrl,
        status: attendanceCorrectionRequests.status,
        adminResponse: attendanceCorrectionRequests.adminResponse,
        reviewedBy: attendanceCorrectionRequests.reviewedBy,
        reviewedAt: attendanceCorrectionRequests.reviewedAt,
        createdAt: attendanceCorrectionRequests.createdAt,
        subjectName: subjects.name,
        gradeName: grades.name,
        sectionName: sections.name,
        classroomName: classrooms.name,
        startTime: lectureSchedules.startTime,
        endTime: lectureSchedules.endTime,
      })
      .from(attendanceCorrectionRequests)
      .innerJoin(teachers, eq(teachers.id, attendanceCorrectionRequests.teacherId))
      .innerJoin(users, eq(users.id, teachers.userId))
      .innerJoin(lectureSchedules, eq(lectureSchedules.id, attendanceCorrectionRequests.scheduleId))
      .innerJoin(subjects, eq(subjects.id, lectureSchedules.subjectId))
      .innerJoin(grades, eq(grades.id, lectureSchedules.gradeId))
      .innerJoin(sections, eq(sections.id, lectureSchedules.sectionId))
      .innerJoin(classrooms, eq(classrooms.id, lectureSchedules.classroomId));
  }

  async getById(id: string) {
    const [row] = await this.baseSelect()
      .where(eq(attendanceCorrectionRequests.id, id))
      .limit(1);
    if (!row) throw notFound('Correction request not found');
    return row;
  }

  async list(query: { page?: number; pageSize?: number; status?: string; teacherId?: string }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);
    const conditions: SQL[] = [];
    if (query.status) conditions.push(eq(attendanceCorrectionRequests.status, query.status as never));
    if (query.teacherId) conditions.push(eq(attendanceCorrectionRequests.teacherId, query.teacherId));
    const where = conditions.length ? and(...conditions) : undefined;

    const items = await this.baseSelect()
      .where(where)
      .orderBy(desc(attendanceCorrectionRequests.createdAt))
      .limit(limit)
      .offset(offset);
    const [total] = await this.db
      .select({ value: count() })
      .from(attendanceCorrectionRequests)
      .where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async myRequests(authUser: AuthUser) {
    if (!authUser.teacherId) throw forbidden('No teacher profile linked to this account');
    return this.db
      .select()
      .from(attendanceCorrectionRequests)
      .where(eq(attendanceCorrectionRequests.teacherId, authUser.teacherId))
      .orderBy(desc(attendanceCorrectionRequests.createdAt));
  }

  async review(id: string, dto: ReviewCorrectionDto, adminUser: AuthUser) {
    const request = await this.getById(id);
    if (request.status === 'APPROVED') throw conflict('Request already approved');

    const now = new Date();
    await this.db
      .update(attendanceCorrectionRequests)
      .set({
        status: dto.decision,
        adminResponse: dto.adminResponse,
        reviewedBy: adminUser.userId,
        reviewedAt: now,
      })
      .where(eq(attendanceCorrectionRequests.id, id));

    if (dto.decision === 'APPROVED') {
      await this.applyApproval(request, adminUser);
    }

    await this.notifications.notifyTeacherUser(
      request.teacherId,
      'Attendance correction reviewed',
      `Your correction request for ${request.lectureDate} was ${dto.decision.toLowerCase().replace('_', ' ')}.`,
      dto.decision === 'APPROVED' ? 'SUCCESS' : 'INFO',
      '/teacher/attendance',
    );
    await this.audit.log({
      userId: adminUser.userId,
      action: `CORRECTION_${dto.decision}`,
      entity: 'attendance_correction_requests',
      entityId: id,
      details: { adminResponse: dto.adminResponse },
    });
    return this.getById(id);
  }

  private async applyApproval(
    request: Awaited<ReturnType<CorrectionsService['getById']>>,
    adminUser: AuthUser,
  ) {
    const timezone = (await this.settings.get()).timezone;
    const [schedule] = await this.db
      .select()
      .from(lectureSchedules)
      .where(eq(lectureSchedules.id, request.scheduleId))
      .limit(1);
    if (!schedule) throw notFound('Schedule no longer exists');

    let [attendance] = await this.db
      .select()
      .from(lectureAttendance)
      .where(
        and(
          eq(lectureAttendance.scheduleId, request.scheduleId),
          eq(lectureAttendance.teacherId, request.teacherId),
          eq(lectureAttendance.lectureDate, request.lectureDate),
        ),
      )
      .limit(1);

    const attendanceId = attendance?.id ?? newId();
    const previous = attendance
      ? { status: attendance.status, actualStart: attendance.actualStart, actualEnd: attendance.actualEnd }
      : null;

    if (attendance) {
      await this.db
        .update(lectureAttendance)
        .set({
          status: request.requestedStatus,
          actualStart: request.requestedStart ?? attendance.actualStart,
          actualEnd: request.requestedEnd ?? attendance.actualEnd,
        })
        .where(eq(lectureAttendance.id, attendance.id));
    } else {
      await this.db.insert(lectureAttendance).values({
        id: attendanceId,
        scheduleId: schedule.id,
        scheduleVersion: schedule.version,
        teacherId: request.teacherId,
        lectureDate: request.lectureDate,
        subjectId: schedule.subjectId,
        gradeId: schedule.gradeId,
        sectionId: schedule.sectionId,
        classroomId: schedule.classroomId,
        scheduledStart: zonedDateTime(request.lectureDate, schedule.startTime, timezone),
        scheduledEnd: zonedDateTime(request.lectureDate, schedule.endTime, timezone),
        actualStart: request.requestedStart ?? undefined,
        actualEnd: request.requestedEnd ?? undefined,
        status: request.requestedStatus,
      });
    }

    await this.db.insert(lectureAttendanceEvents).values({
      id: newId(),
      attendanceId,
      eventType: 'CORRECTION',
      actorId: adminUser.userId,
      metadata: JSON.stringify({
        previous,
        requestedStatus: request.requestedStatus,
        requestId: request.id,
        reason: request.reason,
      }),
    });
  }
}
