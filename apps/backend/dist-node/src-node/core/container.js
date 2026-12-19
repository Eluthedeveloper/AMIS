"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.services = void 0;
const db_1 = require("./db");
const config_1 = require("./config");
const jwt_1 = require("./jwt");
const mailer_1 = require("./mailer");
const auth_service_1 = require("../../src/modules/auth/auth.service");
const users_service_1 = require("../../src/modules/users/users.service");
const teachers_service_1 = require("../../src/modules/teachers/teachers.service");
const academic_service_1 = require("../../src/modules/academic/academic.service");
const campuses_service_1 = require("../../src/modules/campuses/campuses.service");
const schedules_service_1 = require("../../src/modules/schedules/schedules.service");
const settings_service_1 = require("../../src/modules/settings/settings.service");
const notifications_service_1 = require("../../src/modules/notifications/notifications.service");
const audit_service_1 = require("../../src/modules/audit/audit.service");
const geolocation_service_1 = require("../../src/modules/geolocation/geolocation.service");
const qr_service_1 = require("../../src/modules/qr/qr.service");
const attendance_service_1 = require("../../src/modules/attendance/attendance.service");
const corrections_service_1 = require("../../src/modules/corrections/corrections.service");
const substitutes_service_1 = require("../../src/modules/substitutes/substitutes.service");
const admin_service_1 = require("../../src/modules/admin/admin.service");
const reports_service_1 = require("../../src/modules/reports/reports.service");
const staff_attendance_service_1 = require("../../src/modules/staff-attendance/staff-attendance.service");
const staff_service_1 = require("../../src/modules/staff/staff.service");
const jwtService = { sign(payload) { return (0, jwt_1.signJwt)(payload, (0, config_1.env)('JWT_ACCESS_SECRET', 'dev_access_secret_change_me'), (0, config_1.env)('JWT_ACCESS_TTL', '15m')); } };
const settings = new settings_service_1.SettingsService(db_1.db);
const notifications = new notifications_service_1.NotificationsService(db_1.db);
const audit = new audit_service_1.AuditService(db_1.db);
const geo = new geolocation_service_1.GeolocationService(db_1.db, settings);
const qr = new qr_service_1.QrService(db_1.db);
const attendance = new attendance_service_1.AttendanceService(db_1.db, settings, geo, qr, notifications, audit);
exports.services = {
    auth: new auth_service_1.AuthService(db_1.db, jwtService, {
        get: (k, d) => (0, config_1.env)(k, d),
        getOrThrow: (k) => {
            const v = (0, config_1.env)(k);
            if (!v)
                throw new Error(`${k} missing`);
            return v;
        },
    }, (0, mailer_1.createAuthMailer)()),
    users: new users_service_1.UsersService(db_1.db),
    teachers: new teachers_service_1.TeachersService(db_1.db),
    academic: new academic_service_1.AcademicService(db_1.db),
    campuses: new campuses_service_1.CampusesService(db_1.db),
    schedules: new schedules_service_1.SchedulesService(db_1.db),
    settings,
    notifications,
    audit,
    geo,
    qr,
    attendance,
    corrections: new corrections_service_1.CorrectionsService(db_1.db, notifications, audit, settings),
    substitutes: new substitutes_service_1.SubstitutesService(db_1.db, notifications, audit),
    admin: new admin_service_1.AdminService(db_1.db, attendance, audit),
    reports: new reports_service_1.ReportsService(db_1.db),
    staff: new staff_service_1.StaffService(db_1.db),
    staffAttendance: new staff_attendance_service_1.StaffAttendanceService(db_1.db, settings, geo),
};
//# sourceMappingURL=container.js.map