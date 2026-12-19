"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SchedulesService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const time_1 = require("../../common/utils/time");
const http_error_1 = require("../../common/http-error");
class SchedulesService {
    db;
    constructor(db) {
        this.db = db;
    }
    baseSelect() {
        return this.db
            .select({
            id: schema_1.lectureSchedules.id,
            academicYearId: schema_1.lectureSchedules.academicYearId,
            academicYearName: schema_1.academicYears.name,
            semesterId: schema_1.lectureSchedules.semesterId,
            semesterName: schema_1.semesters.name,
            gradeId: schema_1.lectureSchedules.gradeId,
            gradeName: schema_1.grades.name,
            sectionId: schema_1.lectureSchedules.sectionId,
            sectionName: schema_1.sections.name,
            subjectId: schema_1.lectureSchedules.subjectId,
            subjectName: schema_1.subjects.name,
            teacherId: schema_1.lectureSchedules.teacherId,
            teacherName: schema_1.users.fullName,
            teacherEmployeeId: schema_1.teachers.employeeId,
            classroomId: schema_1.lectureSchedules.classroomId,
            classroomName: schema_1.classrooms.name,
            dayOfWeek: schema_1.lectureSchedules.dayOfWeek,
            startTime: schema_1.lectureSchedules.startTime,
            endTime: schema_1.lectureSchedules.endTime,
            version: schema_1.lectureSchedules.version,
            status: schema_1.lectureSchedules.status,
            effectiveFrom: schema_1.lectureSchedules.effectiveFrom,
            effectiveTo: schema_1.lectureSchedules.effectiveTo,
            createdAt: schema_1.lectureSchedules.createdAt,
        })
            .from(schema_1.lectureSchedules)
            .innerJoin(schema_1.academicYears, (0, drizzle_orm_1.eq)(schema_1.academicYears.id, schema_1.lectureSchedules.academicYearId))
            .innerJoin(schema_1.semesters, (0, drizzle_orm_1.eq)(schema_1.semesters.id, schema_1.lectureSchedules.semesterId))
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.lectureSchedules.gradeId))
            .innerJoin(schema_1.sections, (0, drizzle_orm_1.eq)(schema_1.sections.id, schema_1.lectureSchedules.sectionId))
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureSchedules.subjectId))
            .innerJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.id, schema_1.lectureSchedules.teacherId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureSchedules.classroomId));
    }
    async list(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 50;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conditions = [];
        if (query.dayOfWeek !== undefined && !Number.isNaN(query.dayOfWeek)) {
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.dayOfWeek, query.dayOfWeek));
        }
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.teacherId, query.teacherId));
        if (query.classroomId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.classroomId, query.classroomId));
        if (query.gradeId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.gradeId, query.gradeId));
        if (query.sectionId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.sectionId, query.sectionId));
        if (query.semesterId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.semesterId, query.semesterId));
        if (query.academicYearId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.academicYearId, query.academicYearId));
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, query.status));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const items = await this.baseSelect()
            .where(where)
            .orderBy(schema_1.lectureSchedules.dayOfWeek, schema_1.lectureSchedules.startTime)
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.lectureSchedules)
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async getById(id) {
        const [row] = await this.baseSelect().where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Lecture schedule not found');
        return row;
    }
    async assertReferences(dto) {
        const [year] = await this.db
            .select({ id: schema_1.academicYears.id })
            .from(schema_1.academicYears)
            .where((0, drizzle_orm_1.eq)(schema_1.academicYears.id, dto.academicYearId))
            .limit(1);
        if (!year)
            throw (0, http_error_1.notFound)('Academic year not found');
        const [term] = await this.db
            .select({ id: schema_1.semesters.id, academicYearId: schema_1.semesters.academicYearId })
            .from(schema_1.semesters)
            .where((0, drizzle_orm_1.eq)(schema_1.semesters.id, dto.semesterId))
            .limit(1);
        if (!term)
            throw (0, http_error_1.notFound)('Semester not found');
        if (term.academicYearId !== dto.academicYearId) {
            throw (0, http_error_1.badRequest)('Semester does not belong to the selected academic year');
        }
        const [grade] = await this.db.select({ id: schema_1.grades.id }).from(schema_1.grades).where((0, drizzle_orm_1.eq)(schema_1.grades.id, dto.gradeId)).limit(1);
        if (!grade)
            throw (0, http_error_1.notFound)('Grade not found');
        const [section] = await this.db
            .select({ id: schema_1.sections.id, gradeId: schema_1.sections.gradeId })
            .from(schema_1.sections)
            .where((0, drizzle_orm_1.eq)(schema_1.sections.id, dto.sectionId))
            .limit(1);
        if (!section)
            throw (0, http_error_1.notFound)('Section not found');
        if (section.gradeId !== dto.gradeId)
            throw (0, http_error_1.badRequest)('Section does not belong to the grade');
        const [subject] = await this.db
            .select({ id: schema_1.subjects.id })
            .from(schema_1.subjects)
            .where((0, drizzle_orm_1.eq)(schema_1.subjects.id, dto.subjectId))
            .limit(1);
        if (!subject)
            throw (0, http_error_1.notFound)('Subject not found');
        const [teacher] = await this.db
            .select({ id: schema_1.teachers.id, status: schema_1.teachers.status })
            .from(schema_1.teachers)
            .where((0, drizzle_orm_1.eq)(schema_1.teachers.id, dto.teacherId))
            .limit(1);
        if (!teacher)
            throw (0, http_error_1.notFound)('Teacher not found');
        if (teacher.status !== 'ACTIVE')
            throw (0, http_error_1.badRequest)('Teacher is not active');
        const [classroom] = await this.db
            .select({ id: schema_1.classrooms.id })
            .from(schema_1.classrooms)
            .where((0, drizzle_orm_1.eq)(schema_1.classrooms.id, dto.classroomId))
            .limit(1);
        if (!classroom)
            throw (0, http_error_1.notFound)('Classroom not found');
        const [assignment] = await this.db
            .select({ id: schema_1.teacherSubjectAssignments.id })
            .from(schema_1.teacherSubjectAssignments)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.teacherSubjectAssignments.teacherId, dto.teacherId), (0, drizzle_orm_1.eq)(schema_1.teacherSubjectAssignments.subjectId, dto.subjectId)))
            .limit(1);
        if (!assignment) {
            throw (0, http_error_1.badRequest)('Teacher is not assigned to teach the selected subject');
        }
    }
    assertTime(startTime, endTime) {
        if (!(0, time_1.isValidTime)(startTime) || !(0, time_1.isValidTime)(endTime)) {
            throw (0, http_error_1.badRequest)('Times must be in HH:mm format');
        }
        if ((0, time_1.timeToMinutes)(startTime) >= (0, time_1.timeToMinutes)(endTime)) {
            throw (0, http_error_1.badRequest)('Start time must be before end time');
        }
        if ((0, time_1.timeToMinutes)(endTime) - (0, time_1.timeToMinutes)(startTime) < 20) {
            throw (0, http_error_1.badRequest)('A lecture must last at least 20 minutes');
        }
    }
    overlaps(aStart, aEnd, bStart, bEnd) {
        return (0, time_1.timeToMinutes)(aStart) < (0, time_1.timeToMinutes)(bEnd) && (0, time_1.timeToMinutes)(bStart) < (0, time_1.timeToMinutes)(aEnd);
    }
    dateRangesOverlap(aFrom, aTo, bFrom, bTo) {
        if (aTo && bFrom > aTo)
            return false;
        if (bTo && aFrom > bTo)
            return false;
        return true;
    }
    async detectConflicts(input) {
        const effectiveFrom = new Date(input.effectiveFrom);
        const effectiveTo = input.effectiveTo ? new Date(input.effectiveTo) : null;
        const candidates = await this.db
            .select({
            id: schema_1.lectureSchedules.id,
            teacherId: schema_1.lectureSchedules.teacherId,
            classroomId: schema_1.lectureSchedules.classroomId,
            sectionId: schema_1.lectureSchedules.sectionId,
            dayOfWeek: schema_1.lectureSchedules.dayOfWeek,
            startTime: schema_1.lectureSchedules.startTime,
            endTime: schema_1.lectureSchedules.endTime,
            status: schema_1.lectureSchedules.status,
            effectiveFrom: schema_1.lectureSchedules.effectiveFrom,
            effectiveTo: schema_1.lectureSchedules.effectiveTo,
        })
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.dayOfWeek, input.dayOfWeek), (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, 'ACTIVE'), (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.academicYearId, input.academicYearId), (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.semesterId, input.semesterId)));
        for (const c of candidates) {
            if (input.id && c.id === input.id)
                continue;
            if (!this.overlaps(input.startTime, input.endTime, c.startTime, c.endTime))
                continue;
            if (!this.dateRangesOverlap(effectiveFrom, effectiveTo, c.effectiveFrom, c.effectiveTo ?? null)) {
                continue;
            }
            if (c.teacherId === input.teacherId) {
                throw (0, http_error_1.conflict)(`Teacher already has a lecture from ${c.startTime} to ${c.endTime} on this day`);
            }
            if (c.classroomId === input.classroomId) {
                throw (0, http_error_1.conflict)(`Classroom is already occupied from ${c.startTime} to ${c.endTime} on this day`);
            }
            if (c.sectionId === input.sectionId) {
                throw (0, http_error_1.conflict)(`Section already has a lecture from ${c.startTime} to ${c.endTime} on this day`);
            }
        }
    }
    async snapshot(executor, scheduleId, version, changedBy, reason) {
        const [current] = await executor
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, scheduleId))
            .limit(1);
        if (!current)
            return;
        await executor
            .insert(schema_1.lectureScheduleVersions)
            .values({
            id: (0, ids_1.newId)(),
            scheduleId,
            version,
            snapshot: JSON.stringify(current),
            changedBy,
            reason,
        })
            .onDuplicateKeyUpdate({ set: { snapshot: JSON.stringify(current) } });
    }
    async create(dto, actorId) {
        this.assertTime(dto.startTime, dto.endTime);
        await this.assertReferences(dto);
        await this.detectConflicts(dto);
        const id = (0, ids_1.newId)();
        await this.db.transaction(async (tx) => {
            await tx.insert(schema_1.lectureSchedules).values({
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
                .from(schema_1.lectureSchedules)
                .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, id))
                .limit(1);
            await tx.insert(schema_1.lectureScheduleVersions).values({
                id: (0, ids_1.newId)(),
                scheduleId: id,
                version: 1,
                snapshot: JSON.stringify(created),
                changedBy: actorId,
                reason: 'Initial schedule',
            });
        });
        return this.getById(id);
    }
    async update(id, dto, actorId) {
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
                .update(schema_1.lectureSchedules)
                .set({
                ...merged,
                version: nextVersion,
                status: dto.status ?? current.status,
                effectiveFrom,
                effectiveTo,
            })
                .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, id));
            const [updated] = await tx
                .select()
                .from(schema_1.lectureSchedules)
                .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, id))
                .limit(1);
            await tx
                .insert(schema_1.lectureScheduleVersions)
                .values({
                id: (0, ids_1.newId)(),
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
    async cancel(id, reason, actorId) {
        return this.update(id, { status: 'CANCELLED', reason }, actorId);
    }
    async remove(id) {
        await this.getById(id);
        await this.db
            .update(schema_1.lectureSchedules)
            .set({ status: 'ARCHIVED' })
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, id));
        return { message: 'Schedule archived' };
    }
    async versions(id) {
        await this.getById(id);
        return this.db
            .select()
            .from(schema_1.lectureScheduleVersions)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureScheduleVersions.scheduleId, id))
            .orderBy(schema_1.lectureScheduleVersions.version);
    }
    async copyDay(dto, actorId) {
        if (dto.sourceDay === dto.targetDay)
            throw (0, http_error_1.badRequest)('Source and target days must differ');
        const conditions = [
            (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.dayOfWeek, dto.sourceDay),
            (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, 'ACTIVE'),
        ];
        if (dto.semesterId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.semesterId, dto.semesterId));
        if (dto.sectionId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.sectionId, dto.sectionId));
        const source = await this.db
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.and)(...conditions));
        const created = [];
        const skipped = [];
        for (const item of source) {
            try {
                const result = await this.create({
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
                }, actorId);
                created.push(result.id);
            }
            catch (err) {
                skipped.push({ id: item.id, reason: err instanceof Error ? err.message : 'Conflict' });
            }
        }
        return { createdCount: created.length, skippedCount: skipped.length, created, skipped };
    }
    async copySection(dto, actorId) {
        if (dto.sourceSectionId === dto.targetSectionId) {
            throw (0, http_error_1.badRequest)('Source and target sections must differ');
        }
        const [target] = await this.db
            .select()
            .from(schema_1.sections)
            .where((0, drizzle_orm_1.eq)(schema_1.sections.id, dto.targetSectionId))
            .limit(1);
        if (!target)
            throw (0, http_error_1.notFound)('Target section not found');
        const source = await this.db
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.sectionId, dto.sourceSectionId), (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, 'ACTIVE')));
        const created = [];
        const skipped = [];
        for (const item of source) {
            try {
                const result = await this.create({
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
                }, actorId);
                created.push(result.id);
            }
            catch (err) {
                skipped.push({ id: item.id, reason: err instanceof Error ? err.message : 'Conflict' });
            }
        }
        return { createdCount: created.length, skippedCount: skipped.length, created, skipped };
    }
    async teacherSchedule(teacherId, dayOfWeek) {
        const conditions = [(0, drizzle_orm_1.eq)(schema_1.lectureSchedules.teacherId, teacherId)];
        if (dayOfWeek !== undefined)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.dayOfWeek, dayOfWeek));
        return this.baseSelect()
            .where((0, drizzle_orm_1.and)(...conditions))
            .orderBy(schema_1.lectureSchedules.dayOfWeek, schema_1.lectureSchedules.startTime);
    }
}
exports.SchedulesService = SchedulesService;
//# sourceMappingURL=schedules.service.js.map