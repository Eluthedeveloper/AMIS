"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const http_error_1 = require("../../common/http-error");
class AdminService {
    db;
    attendance;
    audit;
    constructor(db, attendance, audit) {
        this.db = db;
        this.attendance = attendance;
        this.audit = audit;
    }
    async dashboard(date) {
        const live = await this.attendance.liveMonitoring(date);
        const teacherRows = await this.db
            .select({ id: schema_1.teachers.id })
            .from(schema_1.teachers)
            .where((0, drizzle_orm_1.eq)(schema_1.teachers.status, 'ACTIVE'));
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
            averageLectureAttendancePercentage: scheduled > 0 ? Math.round((started / scheduled) * 1000) / 10 : null,
            live: rows,
        };
    }
    alertFilters(query) {
        const conditions = [];
        if (query.dateFrom)
            conditions.push((0, drizzle_orm_1.gte)(schema_1.missedLectureAlerts.lectureDate, query.dateFrom.slice(0, 10)));
        if (query.dateTo)
            conditions.push((0, drizzle_orm_1.lte)(schema_1.missedLectureAlerts.lectureDate, query.dateTo.slice(0, 10)));
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.teacherId, query.teacherId));
        if (query.gradeId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.gradeId, query.gradeId));
        if (query.sectionId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.sectionId, query.sectionId));
        if (query.subjectId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.subjectId, query.subjectId));
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.status, query.status));
        if (query.type)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.type, query.type));
        return conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
    }
    async missedLectures(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const where = this.alertFilters(query);
        const items = await this.db
            .select({
            id: schema_1.missedLectureAlerts.id,
            scheduleId: schema_1.missedLectureAlerts.scheduleId,
            attendanceId: schema_1.missedLectureAlerts.attendanceId,
            teacherId: schema_1.missedLectureAlerts.teacherId,
            teacherName: schema_1.users.fullName,
            employeeId: schema_1.teachers.employeeId,
            lectureDate: schema_1.missedLectureAlerts.lectureDate,
            type: schema_1.missedLectureAlerts.type,
            status: schema_1.missedLectureAlerts.status,
            message: schema_1.missedLectureAlerts.message,
            adminComment: schema_1.missedLectureAlerts.adminComment,
            resolvedAt: schema_1.missedLectureAlerts.resolvedAt,
            createdAt: schema_1.missedLectureAlerts.createdAt,
            subjectName: schema_1.subjects.name,
            gradeId: schema_1.lectureSchedules.gradeId,
            gradeName: schema_1.grades.name,
            sectionId: schema_1.lectureSchedules.sectionId,
            sectionName: schema_1.sections.name,
            classroomName: schema_1.classrooms.name,
            startTime: schema_1.lectureSchedules.startTime,
            endTime: schema_1.lectureSchedules.endTime,
        })
            .from(schema_1.missedLectureAlerts)
            .innerJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.id, schema_1.missedLectureAlerts.teacherId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .innerJoin(schema_1.lectureSchedules, (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, schema_1.missedLectureAlerts.scheduleId))
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureSchedules.subjectId))
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.lectureSchedules.gradeId))
            .innerJoin(schema_1.sections, (0, drizzle_orm_1.eq)(schema_1.sections.id, schema_1.lectureSchedules.sectionId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureSchedules.classroomId))
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.missedLectureAlerts.createdAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.missedLectureAlerts)
            .innerJoin(schema_1.lectureSchedules, (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, schema_1.missedLectureAlerts.scheduleId))
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async resolveMissed(id, dto, actor) {
        const [alert] = await this.db
            .select()
            .from(schema_1.missedLectureAlerts)
            .where((0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.id, id))
            .limit(1);
        if (!alert)
            throw (0, http_error_1.notFound)('Alert not found');
        await this.db
            .update(schema_1.missedLectureAlerts)
            .set({
            status: dto.status,
            adminComment: dto.adminComment,
            resolvedBy: dto.status === 'RESOLVED' ? actor.userId : null,
            resolvedAt: dto.status === 'RESOLVED' ? new Date() : null,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.id, id));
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
exports.AdminService = AdminService;
//# sourceMappingURL=admin.service.js.map