"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CorrectionsService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const time_1 = require("../../common/utils/time");
const http_error_1 = require("../../common/http-error");
class CorrectionsService {
    db;
    notifications;
    audit;
    settings;
    constructor(db, notifications, audit, settings) {
        this.db = db;
        this.notifications = notifications;
        this.audit = audit;
        this.settings = settings;
    }
    async create(authUser, dto) {
        if (!authUser.teacherId)
            throw (0, http_error_1.forbidden)('No teacher profile linked to this account');
        const [schedule] = await this.db
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, dto.scheduleId))
            .limit(1);
        if (!schedule)
            throw (0, http_error_1.notFound)('Schedule not found');
        if (schedule.teacherId !== authUser.teacherId) {
            throw (0, http_error_1.forbidden)('You can only request corrections for your own lectures');
        }
        const lectureDate = dto.lectureDate.slice(0, 10);
        const [attendance] = await this.db
            .select()
            .from(schema_1.lectureAttendance)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.scheduleId, dto.scheduleId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, authUser.teacherId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.lectureDate, lectureDate)))
            .limit(1);
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.attendanceCorrectionRequests).values({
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
        await this.notifications.notifyAdmins('New attendance correction request', `${authUser.fullName} submitted a correction request for ${lectureDate}.`, 'INFO', '/admin/corrections');
        await this.audit.log({
            userId: authUser.userId,
            action: 'CORRECTION_REQUESTED',
            entity: 'attendance_correction_requests',
            entityId: id,
            details: { scheduleId: dto.scheduleId, lectureDate },
        });
        return this.getById(id);
    }
    baseSelect() {
        return this.db
            .select({
            id: schema_1.attendanceCorrectionRequests.id,
            attendanceId: schema_1.attendanceCorrectionRequests.attendanceId,
            scheduleId: schema_1.attendanceCorrectionRequests.scheduleId,
            teacherId: schema_1.attendanceCorrectionRequests.teacherId,
            teacherName: schema_1.users.fullName,
            lectureDate: schema_1.attendanceCorrectionRequests.lectureDate,
            requestedStatus: schema_1.attendanceCorrectionRequests.requestedStatus,
            requestedStart: schema_1.attendanceCorrectionRequests.requestedStart,
            requestedEnd: schema_1.attendanceCorrectionRequests.requestedEnd,
            reason: schema_1.attendanceCorrectionRequests.reason,
            evidenceUrl: schema_1.attendanceCorrectionRequests.evidenceUrl,
            status: schema_1.attendanceCorrectionRequests.status,
            adminResponse: schema_1.attendanceCorrectionRequests.adminResponse,
            reviewedBy: schema_1.attendanceCorrectionRequests.reviewedBy,
            reviewedAt: schema_1.attendanceCorrectionRequests.reviewedAt,
            createdAt: schema_1.attendanceCorrectionRequests.createdAt,
            subjectName: schema_1.subjects.name,
            gradeName: schema_1.grades.name,
            sectionName: schema_1.sections.name,
            classroomName: schema_1.classrooms.name,
            startTime: schema_1.lectureSchedules.startTime,
            endTime: schema_1.lectureSchedules.endTime,
        })
            .from(schema_1.attendanceCorrectionRequests)
            .innerJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.id, schema_1.attendanceCorrectionRequests.teacherId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .innerJoin(schema_1.lectureSchedules, (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, schema_1.attendanceCorrectionRequests.scheduleId))
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureSchedules.subjectId))
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.lectureSchedules.gradeId))
            .innerJoin(schema_1.sections, (0, drizzle_orm_1.eq)(schema_1.sections.id, schema_1.lectureSchedules.sectionId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureSchedules.classroomId));
    }
    async getById(id) {
        const [row] = await this.baseSelect()
            .where((0, drizzle_orm_1.eq)(schema_1.attendanceCorrectionRequests.id, id))
            .limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Correction request not found');
        return row;
    }
    async list(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conditions = [];
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.attendanceCorrectionRequests.status, query.status));
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.attendanceCorrectionRequests.teacherId, query.teacherId));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const items = await this.baseSelect()
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.attendanceCorrectionRequests.createdAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.attendanceCorrectionRequests)
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async myRequests(authUser) {
        if (!authUser.teacherId)
            throw (0, http_error_1.forbidden)('No teacher profile linked to this account');
        return this.db
            .select()
            .from(schema_1.attendanceCorrectionRequests)
            .where((0, drizzle_orm_1.eq)(schema_1.attendanceCorrectionRequests.teacherId, authUser.teacherId))
            .orderBy((0, drizzle_orm_1.desc)(schema_1.attendanceCorrectionRequests.createdAt));
    }
    async review(id, dto, adminUser) {
        const request = await this.getById(id);
        if (request.status === 'APPROVED')
            throw (0, http_error_1.conflict)('Request already approved');
        const now = new Date();
        await this.db
            .update(schema_1.attendanceCorrectionRequests)
            .set({
            status: dto.decision,
            adminResponse: dto.adminResponse,
            reviewedBy: adminUser.userId,
            reviewedAt: now,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.attendanceCorrectionRequests.id, id));
        if (dto.decision === 'APPROVED') {
            await this.applyApproval(request, adminUser);
        }
        await this.notifications.notifyTeacherUser(request.teacherId, 'Attendance correction reviewed', `Your correction request for ${request.lectureDate} was ${dto.decision.toLowerCase().replace('_', ' ')}.`, dto.decision === 'APPROVED' ? 'SUCCESS' : 'INFO', '/teacher/attendance');
        await this.audit.log({
            userId: adminUser.userId,
            action: `CORRECTION_${dto.decision}`,
            entity: 'attendance_correction_requests',
            entityId: id,
            details: { adminResponse: dto.adminResponse },
        });
        return this.getById(id);
    }
    async applyApproval(request, adminUser) {
        const timezone = (await this.settings.get()).timezone;
        const [schedule] = await this.db
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, request.scheduleId))
            .limit(1);
        if (!schedule)
            throw (0, http_error_1.notFound)('Schedule no longer exists');
        let [attendance] = await this.db
            .select()
            .from(schema_1.lectureAttendance)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.scheduleId, request.scheduleId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, request.teacherId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.lectureDate, request.lectureDate)))
            .limit(1);
        const attendanceId = attendance?.id ?? (0, ids_1.newId)();
        const previous = attendance
            ? { status: attendance.status, actualStart: attendance.actualStart, actualEnd: attendance.actualEnd }
            : null;
        if (attendance) {
            await this.db
                .update(schema_1.lectureAttendance)
                .set({
                status: request.requestedStatus,
                actualStart: request.requestedStart ?? attendance.actualStart,
                actualEnd: request.requestedEnd ?? attendance.actualEnd,
            })
                .where((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.id, attendance.id));
        }
        else {
            await this.db.insert(schema_1.lectureAttendance).values({
                id: attendanceId,
                scheduleId: schedule.id,
                scheduleVersion: schedule.version,
                teacherId: request.teacherId,
                lectureDate: request.lectureDate,
                subjectId: schedule.subjectId,
                gradeId: schedule.gradeId,
                sectionId: schedule.sectionId,
                classroomId: schedule.classroomId,
                scheduledStart: (0, time_1.zonedDateTime)(request.lectureDate, schedule.startTime, timezone),
                scheduledEnd: (0, time_1.zonedDateTime)(request.lectureDate, schedule.endTime, timezone),
                actualStart: request.requestedStart ?? undefined,
                actualEnd: request.requestedEnd ?? undefined,
                status: request.requestedStatus,
            });
        }
        await this.db.insert(schema_1.lectureAttendanceEvents).values({
            id: (0, ids_1.newId)(),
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
exports.CorrectionsService = CorrectionsService;
//# sourceMappingURL=corrections.service.js.map