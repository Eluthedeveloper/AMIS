import { and, desc, eq } from 'drizzle-orm';
import { Database } from '../../database/db';
import {
  classrooms,
  lectureAttendance,
  lectureSchedules,
  subjects,
  substituteAssignments,
  teachers,
  users,
} from '../../database/schema';
import { newId } from '../../common/utils/ids';
import { AuthUser } from '../../common/types/auth.types';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../audit/audit.service';
import { CreateSubstituteDto } from './substitutes.dto';
import { badRequest, conflict, notFound } from '../../common/http-error';
export class SubstitutesService {
  constructor(
    private readonly db: Database,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(query: { date?: string; teacherId?: string }) {
    const conditions: any[] = [];
    if (query.date) conditions.push(eq(substituteAssignments.lectureDate, query.date.slice(0, 10)));
    if (query.teacherId) conditions.push(eq(substituteAssignments.substituteTeacherId, query.teacherId));
    const where = conditions.length ? and(...conditions) : undefined;

    const records = await this.db
      .select({
        id: substituteAssignments.id,
        scheduleId: substituteAssignments.scheduleId,
        lectureDate: substituteAssignments.lectureDate,
        originalTeacherId: substituteAssignments.originalTeacherId,
        substituteTeacherId: substituteAssignments.substituteTeacherId,
        reason: substituteAssignments.reason,
        createdAt: substituteAssignments.createdAt,
        subjectName: subjects.name,
        classroomName: classrooms.name,
        originalTeacherName: users.fullName,
      })
      .from(substituteAssignments)
      .innerJoin(lectureSchedules, eq(lectureSchedules.id, substituteAssignments.scheduleId))
      .innerJoin(subjects, eq(subjects.id, lectureSchedules.subjectId))
      .innerJoin(classrooms, eq(classrooms.id, lectureSchedules.classroomId))
      .innerJoin(teachers, eq(teachers.id, substituteAssignments.originalTeacherId))
      .innerJoin(users, eq(users.id, teachers.userId))
      .where(where)
      .orderBy(desc(substituteAssignments.lectureDate));

    return records;
  }

  async create(dto: CreateSubstituteDto, actor: AuthUser) {
    const [schedule] = await this.db
      .select()
      .from(lectureSchedules)
      .where(eq(lectureSchedules.id, dto.scheduleId))
      .limit(1);
    if (!schedule) throw notFound('Schedule not found');
    if (schedule.teacherId === dto.substituteTeacherId) {
      throw badRequest('Substitute must differ from the originally assigned teacher');
    }
    const [substitute] = await this.db
      .select()
      .from(teachers)
      .where(eq(teachers.id, dto.substituteTeacherId))
      .limit(1);
    if (!substitute) throw notFound('Substitute teacher not found');
    if (substitute.status !== 'ACTIVE') throw badRequest('Substitute teacher is not active');

    const lectureDate = dto.lectureDate.slice(0, 10);
    const [existing] = await this.db
      .select({ id: substituteAssignments.id })
      .from(substituteAssignments)
      .where(
        and(
          eq(substituteAssignments.scheduleId, dto.scheduleId),
          eq(substituteAssignments.lectureDate, lectureDate),
        ),
      )
      .limit(1);
    if (existing) throw conflict('A substitute is already assigned for this lecture');

    const [signedIn] = await this.db
      .select({ id: lectureAttendance.id })
      .from(lectureAttendance)
      .where(
        and(
          eq(lectureAttendance.scheduleId, dto.scheduleId),
          eq(lectureAttendance.lectureDate, lectureDate),
        ),
      )
      .limit(1);
    if (signedIn) {
      throw conflict('Attendance already exists for this lecture; cannot assign a substitute');
    }

    const id = newId();
    await this.db.insert(substituteAssignments).values({
      id,
      scheduleId: dto.scheduleId,
      lectureDate,
      originalTeacherId: schedule.teacherId,
      substituteTeacherId: dto.substituteTeacherId,
      reason: dto.reason,
      createdBy: actor.userId,
    });

    await this.notifications.notifyTeacherUser(
      dto.substituteTeacherId,
      'Substitute assignment',
      `You have been assigned as a substitute teacher on ${lectureDate}.`,
      'INFO',
      '/teacher',
    );
    await this.notifications.notifyTeacherUser(
      schedule.teacherId,
      'Substitute teacher assigned',
      `A substitute teacher has been assigned for your lecture on ${lectureDate}.`,
      'INFO',
      '/teacher',
    );
    await this.audit.log({
      userId: actor.userId,
      action: 'SUBSTITUTE_ASSIGNED',
      entity: 'substitute_assignments',
      entityId: id,
      details: dto,
    });
    return { id, message: 'Substitute assigned successfully' };
  }

  async remove(id: string, actor: AuthUser) {
    const [row] = await this.db
      .select()
      .from(substituteAssignments)
      .where(eq(substituteAssignments.id, id))
      .limit(1);
    if (!row) throw notFound('Substitute assignment not found');
    await this.db.delete(substituteAssignments).where(eq(substituteAssignments.id, id));
    await this.audit.log({
      userId: actor.userId,
      action: 'SUBSTITUTE_REMOVED',
      entity: 'substitute_assignments',
      entityId: id,
    });
    return { message: 'Substitute assignment removed' };
  }
}
