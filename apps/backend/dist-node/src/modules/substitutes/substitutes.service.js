"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubstitutesService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const http_error_1 = require("../../common/http-error");
class SubstitutesService {
    db;
    notifications;
    audit;
    constructor(db, notifications, audit) {
        this.db = db;
        this.notifications = notifications;
        this.audit = audit;
    }
    async list(query) {
        const conditions = [];
        if (query.date)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.substituteAssignments.lectureDate, query.date.slice(0, 10)));
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.substituteAssignments.substituteTeacherId, query.teacherId));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const records = await this.db
            .select({
            id: schema_1.substituteAssignments.id,
            scheduleId: schema_1.substituteAssignments.scheduleId,
            lectureDate: schema_1.substituteAssignments.lectureDate,
            originalTeacherId: schema_1.substituteAssignments.originalTeacherId,
            substituteTeacherId: schema_1.substituteAssignments.substituteTeacherId,
            reason: schema_1.substituteAssignments.reason,
            createdAt: schema_1.substituteAssignments.createdAt,
            subjectName: schema_1.subjects.name,
            classroomName: schema_1.classrooms.name,
            originalTeacherName: schema_1.users.fullName,
        })
            .from(schema_1.substituteAssignments)
            .innerJoin(schema_1.lectureSchedules, (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, schema_1.substituteAssignments.scheduleId))
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureSchedules.subjectId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureSchedules.classroomId))
            .innerJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.id, schema_1.substituteAssignments.originalTeacherId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.substituteAssignments.lectureDate));
        return records;
    }
    async create(dto, actor) {
        const [schedule] = await this.db
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, dto.scheduleId))
            .limit(1);
        if (!schedule)
            throw (0, http_error_1.notFound)('Schedule not found');
        if (schedule.teacherId === dto.substituteTeacherId) {
            throw (0, http_error_1.badRequest)('Substitute must differ from the originally assigned teacher');
        }
        const [substitute] = await this.db
            .select()
            .from(schema_1.teachers)
            .where((0, drizzle_orm_1.eq)(schema_1.teachers.id, dto.substituteTeacherId))
            .limit(1);
        if (!substitute)
            throw (0, http_error_1.notFound)('Substitute teacher not found');
        if (substitute.status !== 'ACTIVE')
            throw (0, http_error_1.badRequest)('Substitute teacher is not active');
        const lectureDate = dto.lectureDate.slice(0, 10);
        const [existing] = await this.db
            .select({ id: schema_1.substituteAssignments.id })
            .from(schema_1.substituteAssignments)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.substituteAssignments.scheduleId, dto.scheduleId), (0, drizzle_orm_1.eq)(schema_1.substituteAssignments.lectureDate, lectureDate)))
            .limit(1);
        if (existing)
            throw (0, http_error_1.conflict)('A substitute is already assigned for this lecture');
        const [signedIn] = await this.db
            .select({ id: schema_1.lectureAttendance.id })
            .from(schema_1.lectureAttendance)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.scheduleId, dto.scheduleId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.lectureDate, lectureDate)))
            .limit(1);
        if (signedIn) {
            throw (0, http_error_1.conflict)('Attendance already exists for this lecture; cannot assign a substitute');
        }
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.substituteAssignments).values({
            id,
            scheduleId: dto.scheduleId,
            lectureDate,
            originalTeacherId: schedule.teacherId,
            substituteTeacherId: dto.substituteTeacherId,
            reason: dto.reason,
            createdBy: actor.userId,
        });
        await this.notifications.notifyTeacherUser(dto.substituteTeacherId, 'Substitute assignment', `You have been assigned as a substitute teacher on ${lectureDate}.`, 'INFO', '/teacher');
        await this.notifications.notifyTeacherUser(schedule.teacherId, 'Substitute teacher assigned', `A substitute teacher has been assigned for your lecture on ${lectureDate}.`, 'INFO', '/teacher');
        await this.audit.log({
            userId: actor.userId,
            action: 'SUBSTITUTE_ASSIGNED',
            entity: 'substitute_assignments',
            entityId: id,
            details: dto,
        });
        return { id, message: 'Substitute assigned successfully' };
    }
    async remove(id, actor) {
        const [row] = await this.db
            .select()
            .from(schema_1.substituteAssignments)
            .where((0, drizzle_orm_1.eq)(schema_1.substituteAssignments.id, id))
            .limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Substitute assignment not found');
        await this.db.delete(schema_1.substituteAssignments).where((0, drizzle_orm_1.eq)(schema_1.substituteAssignments.id, id));
        await this.audit.log({
            userId: actor.userId,
            action: 'SUBSTITUTE_REMOVED',
            entity: 'substitute_assignments',
            entityId: id,
        });
        return { message: 'Substitute assignment removed' };
    }
}
exports.SubstitutesService = SubstitutesService;
//# sourceMappingURL=substitutes.service.js.map