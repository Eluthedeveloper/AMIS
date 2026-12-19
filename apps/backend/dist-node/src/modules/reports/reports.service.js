"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsService = void 0;
exports.toCsv = toCsv;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
function csvEscape(value) {
    if (value === null || value === undefined)
        return '';
    const raw = value instanceof Date ? value.toISOString() : String(value);
    const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}
function toCsv(headers, rows) {
    const lines = [headers.map(csvEscape).join(',')];
    for (const row of rows)
        lines.push(row.map(csvEscape).join(','));
    return '\uFEFF' + lines.join('\r\n');
}
class ReportsService {
    db;
    constructor(db) {
        this.db = db;
    }
    filters(query) {
        const conditions = [];
        if (query.dateFrom)
            conditions.push((0, drizzle_orm_1.gte)(schema_1.lectureAttendance.lectureDate, query.dateFrom.slice(0, 10)));
        if (query.dateTo)
            conditions.push((0, drizzle_orm_1.lte)(schema_1.lectureAttendance.lectureDate, query.dateTo.slice(0, 10)));
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, query.teacherId));
        if (query.subjectId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.subjectId, query.subjectId));
        if (query.gradeId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.gradeId, query.gradeId));
        if (query.sectionId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.sectionId, query.sectionId));
        if (query.classroomId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.classroomId, query.classroomId));
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.status, query.status));
        if (query.departmentId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.teachers.departmentId, query.departmentId));
        return conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
    }
    baseSelect() {
        return this.db
            .select({
            id: schema_1.lectureAttendance.id,
            lectureDate: schema_1.lectureAttendance.lectureDate,
            teacherId: schema_1.lectureAttendance.teacherId,
            teacherName: schema_1.users.fullName,
            employeeId: schema_1.teachers.employeeId,
            subjectName: schema_1.subjects.name,
            gradeName: schema_1.grades.name,
            sectionName: schema_1.sections.name,
            classroomName: schema_1.classrooms.name,
            scheduledStart: schema_1.lectureAttendance.scheduledStart,
            scheduledEnd: schema_1.lectureAttendance.scheduledEnd,
            actualStart: schema_1.lectureAttendance.actualStart,
            actualEnd: schema_1.lectureAttendance.actualEnd,
            status: schema_1.lectureAttendance.status,
            lateMinutes: schema_1.lectureAttendance.lateMinutes,
            earlyLeaveMinutes: schema_1.lectureAttendance.earlyLeaveMinutes,
            gpsVerified: schema_1.lectureAttendance.gpsVerified,
            qrVerified: schema_1.lectureAttendance.qrVerified,
        })
            .from(schema_1.lectureAttendance)
            .innerJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.id, schema_1.lectureAttendance.teacherId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureAttendance.subjectId))
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.lectureAttendance.gradeId))
            .innerJoin(schema_1.sections, (0, drizzle_orm_1.eq)(schema_1.sections.id, schema_1.lectureAttendance.sectionId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureAttendance.classroomId));
    }
    async attendanceReport(query) {
        const where = this.filters(query);
        const rows = await this.baseSelect()
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.lectureAttendance.lectureDate), (0, drizzle_orm_1.desc)(schema_1.lectureAttendance.scheduledStart))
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
        const attended = rows.filter((r) => r.actualStart != null && r.status !== 'MISSED' && r.status !== 'MISSING_SIGN_OUT').length;
        const expected = attended + counts.missed + counts.missingSignOut;
        const byTeacherMap = new Map();
        for (const r of rows) {
            const entry = byTeacherMap.get(r.teacherId) ??
                { teacherId: r.teacherId, teacherName: r.teacherName, total: 0, attended: 0, late: 0, missed: 0 };
            entry.total += 1;
            if (r.actualStart != null && !['MISSED', 'MISSING_SIGN_OUT'].includes(r.status))
                entry.attended += 1;
            if ((r.lateMinutes ?? 0) > 0)
                entry.late += 1;
            if (['MISSED', 'MISSING_SIGN_OUT'].includes(r.status))
                entry.missed += 1;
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
                attendancePercentage: t.attended + t.missed > 0
                    ? Math.round((t.attended / (t.attended + t.missed)) * 1000) / 10
                    : null,
            })),
        };
    }
    async missedReport(query) {
        const conditions = [];
        if (query.dateFrom)
            conditions.push((0, drizzle_orm_1.gte)(schema_1.missedLectureAlerts.lectureDate, query.dateFrom.slice(0, 10)));
        if (query.dateTo)
            conditions.push((0, drizzle_orm_1.lte)(schema_1.missedLectureAlerts.lectureDate, query.dateTo.slice(0, 10)));
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.teacherId, query.teacherId));
        if (query.subjectId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.subjectId, query.subjectId));
        if (query.gradeId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.gradeId, query.gradeId));
        if (query.sectionId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.sectionId, query.sectionId));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const rows = await this.db
            .select({
            id: schema_1.missedLectureAlerts.id,
            lectureDate: schema_1.missedLectureAlerts.lectureDate,
            teacherName: schema_1.users.fullName,
            employeeId: schema_1.teachers.employeeId,
            type: schema_1.missedLectureAlerts.type,
            status: schema_1.missedLectureAlerts.status,
            message: schema_1.missedLectureAlerts.message,
            subjectName: schema_1.subjects.name,
            gradeName: schema_1.grades.name,
            sectionName: schema_1.sections.name,
            classroomName: schema_1.classrooms.name,
            createdAt: schema_1.missedLectureAlerts.createdAt,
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
            .orderBy((0, drizzle_orm_1.desc)(schema_1.missedLectureAlerts.lectureDate))
            .limit(10000);
        return { rows, summary: { total: rows.length } };
    }
}
exports.ReportsService = ReportsService;
//# sourceMappingURL=reports.service.js.map