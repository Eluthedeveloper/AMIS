import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { ReportQueryDto } from '../../src/modules/reports/reports.dto';
import { toCsv } from '../../src/modules/reports/reports.service';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const reportRoutes: FastifyPluginAsync = async (app) => {
  app.get('/reports/lecture-attendance', { config: ADMIN }, async (request, reply) => {
    const query = await parseDto(ReportQueryDto, request.query);
    const report = await services.reports.attendanceReport(query);

    if (query.format === 'csv') {
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', 'attachment; filename="lecture-attendance.csv"');
      return toCsv(
        [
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
        ],
        report.rows.map((r) => [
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
        ]),
      );
    }
    return report;
  });

  app.get('/reports/teacher-summary', { config: ADMIN }, async (request) => {
    const query = await parseDto(ReportQueryDto, request.query);
    const report = await services.reports.attendanceReport(query);
    return { byTeacher: report.byTeacher, summary: report.summary };
  });

  app.get('/reports/missed-lectures', { config: ADMIN }, async (request, reply) => {
    const query = await parseDto(ReportQueryDto, request.query);
    const report = await services.reports.missedReport(query);

    if (query.format === 'csv') {
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', 'attachment; filename="missed-lectures.csv"');
      return toCsv(
        ['Date', 'Teacher', 'Employee ID', 'Type', 'Status', 'Subject', 'Grade', 'Section', 'Classroom', 'Message'],
        report.rows.map((r) => [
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
        ]),
      );
    }
    return report;
  });
};
