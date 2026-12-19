import { and, count, eq, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import {
  academicYears,
  classrooms,
  grades,
  lectureScheduleVersions,
  lectureSchedules,
  sections,
  semesters,
  subjects,
  teacherSubjectAssignments,
  teachers,
  users,
} from '../../database/schema';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import { isValidTime, timeToMinutes } from '../../common/utils/time';
import { badRequest, conflict, notFound } from '../../common/http-error';

import {
  CopyDayDto,
  CopySectionDto,
  CreateScheduleDto,
  UpdateScheduleDto,
} from './schedules.dto';

interface ListQuery {
  page?: number;
  pageSize?: number;
  dayOfWeek?: number;
  teacherId?: string;
  classroomId?: string;
  gradeId?: string;
  sectionId?: string;
  semesterId?: string;
  academicYearId?: string;
  status?: string;
}export class SchedulesService {
  constructor(private readonly db: Database) {}

  private baseSelect() {
    return this.db
      .select({
        id: lectureSchedules.id,
        academicYearId: lectureSchedules.academicYearId,
        academicYearName: academicYears.name,
        semesterId: lectureSchedules.semesterId,
        semesterName: semesters.name,
        gradeId: lectureSchedules.gradeId,
        gradeName: grades.name,
        sectionId: lectureSchedules.sectionId,
        sectionName: sections.name,
        subjectId: lectureSchedules.subjectId,
        subjectName: subjects.name,
        teacherId: lectureSchedules.teacherId,
        teacherName: users.fullName,
        teacherEmployeeId: teachers.employeeId,
        classroomId: lectureSchedules.classroomId,
        classroomName: classrooms.name,
        dayOfWeek: lectureSchedules.dayOfWeek,
        startTime: lectureSchedules.startTime,
        endTime: lectureSchedules.endTime,
        version: lectureSchedules.version,
        status: lectureSchedules.status,
        effectiveFrom: lectureSchedules.effectiveFrom,
        effectiveTo: lectureSchedules.effectiveTo,
        createdAt: lectureSchedules.createdAt,
      })
      .from(lectureSchedules)
      .innerJoin(academicYears, eq(academicYears.id, lectureSchedules.academicYearId))
      .innerJoin(semesters, eq(semesters.id, lectureSchedules.semesterId))
      .innerJoin(grades, eq(grades.id, lectureSchedules.gradeId))
      .innerJoin(sections, eq(sections.id, lectureSchedules.sectionId))
      .innerJoin(subjects, eq(subjects.id, lectureSchedules.subjectId))
      .innerJoin(teachers, eq(teachers.id, lectureSchedules.teacherId))
      .innerJoin(users, eq(users.id, teachers.userId))
      .innerJoin(classrooms, eq(classrooms.id, lectureSchedules.classroomId));
  }

  async list(query: ListQuery) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const { limit, offset } = paginate(page, pageSize);

    const conditions: SQL[] = [];
    if (query.dayOfWeek !== undefined && !Number.isNaN(query.dayOfWeek)) {
      conditions.push(eq(lectureSchedules.dayOfWeek, query.dayOfWeek));
    }
    if (query.teacherId) conditions.push(eq(lectureSchedules.teacherId, query.teacherId));
    if (query.classroomId) conditions.push(eq(lectureSchedules.classroomId, query.classroomId));
    if (query.gradeId) conditions.push(eq(lectureSchedules.gradeId, query.gradeId));
    if (query.sectionId) conditions.push(eq(lectureSchedules.sectionId, query.sectionId));
    if (query.semesterId) conditions.push(eq(lectureSchedules.semesterId, query.semesterId));
    if (query.academicYearId) conditions.push(eq(lectureSchedules.academicYearId, query.academicYearId));
    if (query.status) conditions.push(eq(lectureSchedules.status, query.status as never));
    const where = conditions.length ? and(...conditions) : undefined;

    const items = await this.baseSelect()
      .where(where)
      .orderBy(lectureSchedules.dayOfWeek, lectureSchedules.startTime)
      .limit(limit)
      .offset(offset);

    const [total] = await this.db
      .select({ value: count() })
      .from(lectureSchedules)
      .where(where);

    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async getById(id: string) {
    const [row] = await this.baseSelect().where(eq(lectureSchedules.id, id)).limit(1);
    if (!row) throw notFound('Lecture schedule not found');
    return row;
  }

  private async assertReferences(dto: {
    academicYearId: string;
    semesterId: string;
    gradeId: string;
    sectionId: string;
    subjectId: string;
    teacherId: string;
    classroomId: string;
  }) {
    const [year] = await this.db
      .select({ id: academicYears.id })
      .from(academicYears)
      .where(eq(academicYears.id, dto.academicYearId))
      .limit(1);
    if (!year) throw notFound('Academic year not found');

    const [term] = await this.db
      .select({ id: semesters.id, academicYearId: semesters.academicYearId })
      .from(semesters)
      .where(eq(semesters.id, dto.semesterId))
      .limit(1);
    if (!term) throw notFound('Semester not found');
    if (term.academicYearId !== dto.academicYearId) {
      throw badRequest('Semester does not belong to the selected academic year');
    }

    const [grade] = await this.db.select({ id: grades.id }).from(grades).where(eq(grades.id, dto.gradeId)).limit(1);
    if (!grade) throw notFound('Grade not found');

    const [section] = await this.db
      .select({ id: sections.id, gradeId: sections.gradeId })
      .from(sections)
      .where(eq(sections.id, dto.sectionId))
      .limit(1);
    if (!section) throw notFound('Section not found');
    if (section.gradeId !== dto.gradeId) throw badRequest('Section does not belong to the grade');

    const [subject] = await this.db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, dto.subjectId))
      .limit(1);
    if (!subject) throw notFound('Subject not found');

    const [teacher] = await this.db
      .select({ id: teachers.id, status: teachers.status })
      .from(teachers)
      .where(eq(teachers.id, dto.teacherId))
      .limit(1);
    if (!teacher) throw notFound('Teacher not found');
    if (teacher.status !== 'ACTIVE') throw badRequest('Teacher is not active');

    const [classroom] = await this.db
      .select({ id: classrooms.id })
      .from(classrooms)
      .where(eq(classrooms.id, dto.classroomId))
      .limit(1);
    if (!classroom) throw notFound('Classroom not found');

    const [assignment] = await this.db
      .select({ id: teacherSubjectAssignments.id })
      .from(teacherSubjectAssignments)
      .where(
        and(
          eq(teacherSubjectAssignments.teacherId, dto.teacherId),
          eq(teacherSubjectAssignments.subjectId, dto.subjectId),
        ),
      )
      .limit(1);
    if (!assignment) {
      throw badRequest('Teacher is not assigned to teach the selected subject');
    }
  }

  private assertTime(startTime: string, endTime: string) {
    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      throw badRequest('Times must be in HH:mm format');
    }
    if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
      throw badRequest('Start time must be before end time');
    }
    if (timeToMinutes(endTime) - timeToMinutes(startTime) < 20) {
      throw badRequest('A lecture must last at least 20 minutes');
    }
  }

  private overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) {
    return timeToMinutes(aStart) < timeToMinutes(bEnd) && timeToMinutes(bStart) < timeToMinutes(aEnd);
  }

  private dateRangesOverlap(
    aFrom: Date,
    aTo: Date | null,
    bFrom: Date,
    bTo: Date | null,
  ): boolean {
    if (aTo && bFrom > aTo) return false;
    if (bTo && aFrom > bTo) return false;
    return true;
  }

  private async detectConflicts(input: {
    id?: string;
    academicYearId: string;
    semesterId: string;
    teacherId: string;
    classroomId: string;
    sectionId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    effectiveFrom: string | Date;
    effectiveTo?: string | Date | null;
  }) {
    const effectiveFrom = new Date(input.effectiveFrom);
    const effectiveTo = input.effectiveTo ? new Date(input.effectiveTo) : null;
    const candidates = await this.db
      .select({
        id: lectureSchedules.id,
        teacherId: lectureSchedules.teacherId,
        classroomId: lectureSchedules.classroomId,
        sectionId: lectureSchedules.sectionId,
        dayOfWeek: lectureSchedules.dayOfWeek,
        startTime: lectureSchedules.startTime,
        endTime: lectureSchedules.endTime,
        status: lectureSchedules.status,
        effectiveFrom: lectureSchedules.effectiveFrom,
        effectiveTo: lectureSchedules.effectiveTo,
      })
      .from(lectureSchedules)
      .where(
        and(
          eq(lectureSchedules.dayOfWeek, input.dayOfWeek),
          eq(lectureSchedules.status, 'ACTIVE'),
          eq(lectureSchedules.academicYearId, input.academicYearId),
          eq(lectureSchedules.semesterId, input.semesterId),
        ),
      );

    for (const c of candidates) {
      if (input.id && c.id === input.id) continue;
      if (!this.overlaps(input.startTime, input.endTime, c.startTime, c.endTime)) continue;
      if (
        !this.dateRangesOverlap(
          effectiveFrom,
          effectiveTo,
          c.effectiveFrom,
          c.effectiveTo ?? null,
        )
      ) {
        continue;
      }
      if (c.teacherId === input.teacherId) {
        throw conflict(
          `Teacher already has a lecture from ${c.startTime} to ${c.endTime} on this day`,
        );
      }
      if (c.classroomId === input.classroomId) {
        throw conflict(
          `Classroom is already occupied from ${c.startTime} to ${c.endTime} on this day`,
        );
      }
      if (c.sectionId === input.sectionId) {
        throw conflict(
          `Section already has a lecture from ${c.startTime} to ${c.endTime} on this day`,
        );
      }
    }
  }

  private async snapshot(
    executor: Pick<Database, 'select' | 'insert'>,
    scheduleId: string,
    version: number,
    changedBy?: string,
    reason?: string,
  ) {
    const [current] = await executor
      .select()
      .from(lectureSchedules)
      .where(eq(lectureSchedules.id, scheduleId))
      .limit(1);
    if (!current) return;
    await executor
      .insert(lectureScheduleVersions)
      .values({
        id: newId(),
        scheduleId,
        version,
        snapshot: JSON.stringify(current),
        changedBy,
        reason,
      })
      .onDuplicateKeyUpdate({ set: { snapshot: JSON.stringify(current) } });
  }

  async create(dto: CreateScheduleDto, actorId?: string) {
    this.assertTime(dto.startTime, dto.endTime);
    await this.assertReferences(dto);
    await this.detectConflicts(dto);

    const id = newId();
    await this.db.transaction(async (tx) => {
      await tx.insert(lectureSchedules).values({
        id,
        academicYearId: dto.academicYearId,
        semesterId: dto.semesterId,
        gradeId: dto.gradeId,
        sectionId: dto.sectionId,
        subjectId: dto.subjectId,
        teacherId: dto.teacherId,
        classroomId: dto.classroomId,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
        effectiveFrom: new Date(dto.effectiveFrom),
        effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : undefined,
        createdBy: actorId,
        version: 1,
      });
      const [created] = await tx
        .select()
        .from(lectureSchedules)
        .where(eq(lectureSchedules.id, id))
        .limit(1);
      await tx.insert(lectureScheduleVersions).values({
        id: newId(),
        scheduleId: id,
        version: 1,
        snapshot: JSON.stringify(created),
        changedBy: actorId,
        reason: 'Initial schedule',
      });
    });
    return this.getById(id);
  }

  async update(id: string, dto: UpdateScheduleDto, actorId?: string) {
    const current = await this.getById(id);
    const merged = {
      academicYearId: dto.academicYearId ?? current.academicYearId,
      semesterId: dto.semesterId ?? current.semesterId,
      gradeId: dto.gradeId ?? current.gradeId,
      sectionId: dto.sectionId ?? current.sectionId,
      subjectId: dto.subjectId ?? current.subjectId,
      teacherId: dto.teacherId ?? current.teacherId,
      classroomId: dto.classroomId ?? current.classroomId,
      dayOfWeek: dto.dayOfWeek ?? current.dayOfWeek,
      startTime: dto.startTime ?? current.startTime,
      endTime: dto.endTime ?? current.endTime,
    };
    const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : current.effectiveFrom;
    const effectiveTo = dto.effectiveTo ? new Date(dto.effectiveTo) : current.effectiveTo;

    this.assertTime(merged.startTime, merged.endTime);
    await this.assertReferences(merged);
    if (merged.dayOfWeek !== current.dayOfWeek || dto.status !== 'CANCELLED') {
      await this.detectConflicts({ id, ...merged, effectiveFrom, effectiveTo });
    }

    const nextVersion = current.version + 1;
    await this.db.transaction(async (tx) => {
      await this.snapshot(tx, id, current.version, actorId, dto.reason ?? 'Schedule update');
      await tx
        .update(lectureSchedules)
        .set({
          ...merged,
          version: nextVersion,
          status: dto.status ?? current.status,
          effectiveFrom,
          effectiveTo,
        })
        .where(eq(lectureSchedules.id, id));
      const [updated] = await tx
        .select()
        .from(lectureSchedules)
        .where(eq(lectureSchedules.id, id))
        .limit(1);
      await tx
        .insert(lectureScheduleVersions)
        .values({
          id: newId(),
          scheduleId: id,
          version: nextVersion,
          snapshot: JSON.stringify(updated),
          changedBy: actorId,
          reason: dto.reason ?? 'Schedule update',
        })
        .onDuplicateKeyUpdate({ set: { snapshot: JSON.stringify(updated) } });
    });

    return this.getById(id);
  }

  async cancel(id: string, reason: string, actorId?: string) {
    return this.update(id, { status: 'CANCELLED', reason } as any, actorId);
  }

  async remove(id: string) {
    await this.getById(id);
    await this.db
      .update(lectureSchedules)
      .set({ status: 'ARCHIVED' })
      .where(eq(lectureSchedules.id, id));
    return { message: 'Schedule archived' };
  }

  async versions(id: string) {
    await this.getById(id);
    return this.db
      .select()
      .from(lectureScheduleVersions)
      .where(eq(lectureScheduleVersions.scheduleId, id))
      .orderBy(lectureScheduleVersions.version);
  }

  async copyDay(dto: CopyDayDto, actorId?: string) {
    if (dto.sourceDay === dto.targetDay) throw badRequest('Source and target days must differ');
    const conditions: SQL[] = [
      eq(lectureSchedules.dayOfWeek, dto.sourceDay),
      eq(lectureSchedules.status, 'ACTIVE'),
    ];
    if (dto.semesterId) conditions.push(eq(lectureSchedules.semesterId, dto.semesterId));
    if (dto.sectionId) conditions.push(eq(lectureSchedules.sectionId, dto.sectionId));

    const source = await this.db
      .select()
      .from(lectureSchedules)
      .where(and(...conditions));

    const created: string[] = [];
    const skipped: { id: string; reason: string }[] = [];
    for (const item of source) {
      try {
        const result = await this.create(
          {
            academicYearId: item.academicYearId,
            semesterId: item.semesterId,
            gradeId: item.gradeId,
            sectionId: item.sectionId,
            subjectId: item.subjectId,
            teacherId: item.teacherId,
            classroomId: item.classroomId,
            dayOfWeek: dto.targetDay,
            startTime: item.startTime,
            endTime: item.endTime,
            effectiveFrom: item.effectiveFrom.toISOString().slice(0, 10),
            effectiveTo: item.effectiveTo ? item.effectiveTo.toISOString().slice(0, 10) : undefined,
          },
          actorId,
        );
        created.push(result.id);
      } catch (err) {
        skipped.push({ id: item.id, reason: err instanceof Error ? err.message : 'Conflict' });
      }
    }
    return { createdCount: created.length, skippedCount: skipped.length, created, skipped };
  }

  async copySection(dto: CopySectionDto, actorId?: string) {
    if (dto.sourceSectionId === dto.targetSectionId) {
      throw badRequest('Source and target sections must differ');
    }
    const [target] = await this.db
      .select()
      .from(sections)
      .where(eq(sections.id, dto.targetSectionId))
      .limit(1);
    if (!target) throw notFound('Target section not found');

    const source = await this.db
      .select()
      .from(lectureSchedules)
      .where(
        and(eq(lectureSchedules.sectionId, dto.sourceSectionId), eq(lectureSchedules.status, 'ACTIVE')),
      );

    const created: string[] = [];
    const skipped: { id: string; reason: string }[] = [];
    for (const item of source) {
      try {
        const result = await this.create(
          {
            academicYearId: item.academicYearId,
            semesterId: item.semesterId,
            gradeId: target.gradeId,
            sectionId: dto.targetSectionId,
            subjectId: item.subjectId,
            teacherId: item.teacherId,
            classroomId: item.classroomId,
            dayOfWeek: item.dayOfWeek,
            startTime: item.startTime,
            endTime: item.endTime,
            effectiveFrom: item.effectiveFrom.toISOString().slice(0, 10),
            effectiveTo: item.effectiveTo ? item.effectiveTo.toISOString().slice(0, 10) : undefined,
          },
          actorId,
        );
        created.push(result.id);
      } catch (err) {
        skipped.push({ id: item.id, reason: err instanceof Error ? err.message : 'Conflict' });
      }
    }
    return { createdCount: created.length, skippedCount: skipped.length, created, skipped };
  }

  async teacherSchedule(teacherId: string, dayOfWeek?: number) {
    const conditions: SQL[] = [eq(lectureSchedules.teacherId, teacherId)];
    if (dayOfWeek !== undefined) conditions.push(eq(lectureSchedules.dayOfWeek, dayOfWeek));
    return this.baseSelect()
      .where(and(...conditions))
      .orderBy(lectureSchedules.dayOfWeek, lectureSchedules.startTime);
  }
}
