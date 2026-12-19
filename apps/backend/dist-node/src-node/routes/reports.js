"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const reports_dto_1 = require("../../src/modules/reports/reports.dto");
const reports_service_1 = require("../../src/modules/reports/reports.service");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const reportRoutes = async (app) => {
    app.get('/reports/lecture-attendance', { config: ADMIN }, async (request, reply) => {
        const query = await (0, validation_1.parseDto)(reports_dto_1.ReportQueryDto, request.query);
        const report = await container_1.services.reports.attendanceReport(query);
        if (query.format === 'csv') {
            reply.header('Content-Type', 'text/csv; charset=utf-8');
            reply.header('Content-Disposition', 'attachment; filename="lecture-attendance.csv"');
            return (0, reports_service_1.toCsv)([
                'Date',
                'Teacher',
                'Employee ID',
                'Subject',
                'Grade',
                'Section',
                'Classroom',
                'Scheduled Start',
                'Actual Start',
                'Scheduled End',
                'Actual End',
                'Status',
                'Late Minutes',
                'Early Leave Minutes',
                'GPS Verified',
                'QR Verified',
            ], report.rows.map((r) => [
                r.lectureDate,
                r.teacherName,
                r.employeeId,
                r.subjectName,
                r.gradeName,
                r.sectionName,
                r.classroomName,
                r.scheduledStart,
                r.actualStart,
                r.scheduledEnd,
                r.actualEnd,
                r.status,
                r.lateMinutes,
                r.earlyLeaveMinutes,
                r.gpsVerified ? 'YES' : 'NO',
                r.qrVerified ? 'YES' : 'NO',
            ]));
        }
        return report;
    });
    app.get('/reports/teacher-summary', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(reports_dto_1.ReportQueryDto, request.query);
        const report = await container_1.services.reports.attendanceReport(query);
        return { byTeacher: report.byTeacher, summary: report.summary };
    });
    app.get('/reports/missed-lectures', { config: ADMIN }, async (request, reply) => {
        const query = await (0, validation_1.parseDto)(reports_dto_1.ReportQueryDto, request.query);
        const report = await container_1.services.reports.missedReport(query);
        if (query.format === 'csv') {
            reply.header('Content-Type', 'text/csv; charset=utf-8');
            reply.header('Content-Disposition', 'attachment; filename="missed-lectures.csv"');
            return (0, reports_service_1.toCsv)(['Date', 'Teacher', 'Employee ID', 'Type', 'Status', 'Subject', 'Grade', 'Section', 'Classroom', 'Message'], report.rows.map((r) => [
                r.lectureDate,
                r.teacherName,
                r.employeeId,
                r.type,
                r.status,
                r.subjectName,
                r.gradeName,
                r.sectionName,
                r.classroomName,
                r.message,
            ]));
        }
        return report;
    });
};
exports.reportRoutes = reportRoutes;
//# sourceMappingURL=reports.js.map