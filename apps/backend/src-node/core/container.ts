import { db } from './db';
import { env } from './config';
import { signJwt } from './jwt';
import { createAuthMailer } from './mailer';
import { AuthService } from '../../src/modules/auth/auth.service';
import { UsersService } from '../../src/modules/users/users.service';
import { TeachersService } from '../../src/modules/teachers/teachers.service';
import { AcademicService } from '../../src/modules/academic/academic.service';
import { CampusesService } from '../../src/modules/campuses/campuses.service';
import { SchedulesService } from '../../src/modules/schedules/schedules.service';
import { SettingsService } from '../../src/modules/settings/settings.service';
import { NotificationsService } from '../../src/modules/notifications/notifications.service';
import { AuditService } from '../../src/modules/audit/audit.service';
import { GeolocationService } from '../../src/modules/geolocation/geolocation.service';
import { QrService } from '../../src/modules/qr/qr.service';
import { AttendanceService } from '../../src/modules/attendance/attendance.service';
import { CorrectionsService } from '../../src/modules/corrections/corrections.service';
import { SubstitutesService } from '../../src/modules/substitutes/substitutes.service';
import { AdminService } from '../../src/modules/admin/admin.service';
import { ReportsService } from '../../src/modules/reports/reports.service';
import { StaffAttendanceService } from '../../src/modules/staff-attendance/staff-attendance.service';
import { StaffService } from '../../src/modules/staff/staff.service';

const jwtService = { sign(payload: Record<string, unknown>) { return signJwt(payload, env('JWT_ACCESS_SECRET', 'dev_access_secret_change_me') as string, env('JWT_ACCESS_TTL', '15m') as string); } };

const settings = new SettingsService(db);
const notifications = new NotificationsService(db);
const audit = new AuditService(db);
const geo = new GeolocationService(db, settings);
const qr = new QrService(db);
const attendance = new AttendanceService(db, settings, geo, qr, notifications, audit);

export const services = {
  auth: new AuthService(
    db,
    jwtService,
    {
      get: (k: string, d?: string) => env(k, d),
      getOrThrow: (k: string) => {
        const v = env(k);
        if (!v) throw new Error(`${k} missing`);
        return v;
      },
    } as any,
    createAuthMailer(),
  ),
  users: new UsersService(db),
  teachers: new TeachersService(db),
  academic: new AcademicService(db),
  campuses: new CampusesService(db),
  schedules: new SchedulesService(db),
  settings,
  notifications,
  audit,
  geo,
  qr,
  attendance,
  corrections: new CorrectionsService(db, notifications, audit, settings),
  substitutes: new SubstitutesService(db, notifications, audit),
  admin: new AdminService(db, attendance, audit),
  reports: new ReportsService(db),
  staff: new StaffService(db),
  staffAttendance: new StaffAttendanceService(db, settings, geo),
};

export type Services = typeof services;
