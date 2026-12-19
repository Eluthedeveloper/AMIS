import { and, count, desc, eq, gte, inArray, isNull, lte, or, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import {
  classrooms,
  grades,
  lectureAttendance,
  lectureAttendanceEvents,
  lectureSchedules,
  gpsVerificationRecords,
  missedLectureAlerts,
  sections,
  subjects,
  substituteAssignments,
  teachers,
  users,
} from '../../database/schema';
import { AuthUser } from '../../common/types/auth.types';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import {
  addMinutes,
  localDateString,
  localDayOfWeek,
  minutesBetween,
  zonedDateTime,
} from '../../common/utils/time';
import { SettingsService } from '../settings/settings.service';
import { GeolocationService, LocationResult } from '../geolocation/geolocation.service';
import { QrService } from '../qr/qr.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../audit/audit.service';
import { AttendanceHistoryQueryDto, SignInDto, SignOutDto } from './attendance.dto';
import { badRequest, conflict, forbidden, notFound } from '../../common/http-error';


interface RequestMeta {
  ip?: string;
}export class AttendanceService {
  constructor(
    private readonly db: Database,
    private readonly settings: SettingsService,
    private readonly geo: GeolocationService,
    private readonly qr: QrService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  // --------------------------------- Lookups --------------------------------
  private async rawSchedule(scheduleId: string) {
    const [schedule] = await this.db
      .select()
      .from(lectureSchedules)
      .where(eq(lectureSchedules.id, scheduleId))
      .limit(1);
    if (!schedule) throw notFound('Lecture schedule not found');
    return schedule;
  }

  private async substituteFor(scheduleId: string, lectureDate: string) {
    const [row] = await this.db
      .select()
      .from(substituteAssignments)
      .where(
        and(
          eq(substituteAssignments.scheduleId, scheduleId),
          eq(substituteAssignments.lectureDate, lectureDate),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  private async existingAttendance(scheduleId: string, teacherId: string, lectureDate: string) {
    const [row] = await this.db
      .select()
      .from(lectureAttendance)
      .where(
        and(
          eq(lectureAttendance.scheduleId, scheduleId),
          eq(lectureAttendance.teacherId, teacherId),
          eq(lectureAttendance.lectureDate, lectureDate),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  private async logEvent(
    attendanceId: string,
    eventType: string,
    actorId?: string,
    metadata?: unknown,
  ) {
    await this.db.insert(lectureAttendanceEvents).values({
      id: newId(),
      attendanceId,
      eventType,
      actorId,
      metadata: metadata ? JSON.stringify(metadata) : null,
    });
  }

  private async raiseAlert(input: {
    scheduleId: string;
    attendanceId?: string;
    teacherId: string;
    lectureDate: string;
    type: string;
    message: string;
  }) {
      const [existing] = await this.db
      .select({ id: missedLectureAlerts.id, status: missedLectureAlerts.status })
      .from(missedLectureAlerts)
      .where(
        and(
          eq(missedLectureAlerts.scheduleId, input.scheduleId),
          eq(missedLectureAlerts.teacherId, input.teacherId),
          eq(missedLectureAlerts.lectureDate, input.lectureDate),
          eq(missedLectureAlerts.type, input.type),
        ),
      )
      .limit(1);
    if (existing) return existing.id;

    const id = newId();
    await this.db
      .insert(missedLectureAlerts)
      .values({
        id,
        scheduleId: input.scheduleId,
        attendanceId: input.attendanceId,
        teacherId: input.teacherId,
        lectureDate: input.lectureDate,
        type: input.type,
        message: input.message,
      })
      .onDuplicateKeyUpdate({ set: { message: input.message } });

    try {
      await this.notifications.notifyTeacherUser(
        input.teacherId,
        input.type === 'MISSING_SIGN_OUT' ? 'Missing sign-out' : 'Missed lecture sign-in',
        input.message,
        'WARNING',
        '/teacher/attendance',
      );
      await this.notifications.notifyAdmins(
        'Attendance alert',
        input.message,
        'WARNING',
        '/admin/monitoring',
      );
    } catch (err) {
      console.error('Failed to deliver attendance alert notification', err instanceof Error ? err.message : err);
    }
    return id;
  }

  // --------------------------------- Sign in --------------------------------
  async signIn(authUser: AuthUser, scheduleId: string, dto: SignInDto, meta: RequestMeta) {
    if (!authUser.teacherId) throw forbidden('No teacher profile linked to this account');
    const settings = await this.settings.get();
    const tz = settings.timezone;
    const now = new Date();
    const lectureDate = localDateString(now, tz);
    const schedule = await this.rawSchedule(scheduleId);

    if (schedule.status !== 'ACTIVE') {
      throw badRequest('This lecture is not active');
    }
    if (schedule.dayOfWeek !== localDayOfWeek(now, tz)) {
      throw badRequest('This lecture is not scheduled for today');
    }

    const scheduledStart = zonedDateTime(lectureDate, schedule.startTime, tz);
    const scheduledEnd = zonedDateTime(lectureDate, schedule.endTime, tz);
    const opensAt = addMinutes(scheduledStart, -settings.earlySignInWindowMinutes);
    const deadline = addMinutes(scheduledStart, settings.missingSignInThresholdMinutes);

    if (now < opensAt) {
      throw badRequest(
        `Sign-in opens at ${opensAt.toISOString()} (server time). Please wait for the sign-in window.`,
      );
    }
    if (now > deadline) {
      await this.raiseAlert({
        scheduleId,
        teacherId: schedule.teacherId,
        lectureDate,
        type: 'MISSED_SIGN_IN',
        message: `Sign-in window closed for lecture at ${schedule.startTime}. Awaiting correction review.`,
      });
      throw badRequest(
        'The sign-in window for this lecture has closed. Please submit an attendance correction request.',
      );
    }

    const substitute = await this.substituteFor(scheduleId, lectureDate);
    if (substitute) {
      if (authUser.teacherId !== substitute.substituteTeacherId) {
        throw badRequest('A substitute teacher is assigned to this lecture');
      }
    } else if (authUser.teacherId !== schedule.teacherId) {
      throw forbidden('This lecture is not assigned to you');
    }

    const existing = await this.existingAttendance(scheduleId, schedule.teacherId, lectureDate);
    if (existing?.actualStart) {
      throw conflict('You have already signed in to this lecture');
    }
    const actingTeacherId = substitute?.substituteTeacherId ?? schedule.teacherId;

    // GPS verification (server-side geofence + accuracy)
    let location: LocationResult | null = null;
    const requiresGps = this.geo.usesGps(settings.verificationPolicy) || settings.requireGps;
    if (requiresGps) {
      if (
        dto.latitude === undefined ||
        dto.longitude === undefined ||
        dto.accuracy === undefined
      ) {
        throw badRequest(
          'Location is required to sign in. Enable location services and try again.',
        );
      }
      location = await this.geo.verify({
        latitude: dto.latitude,
        longitude: dto.longitude,
        accuracy: dto.accuracy,
        classroomId: schedule.classroomId,
      });
      if (!location.verified) throw badRequest(location.message);
    }

    // QR verification
    const policy = settings.verificationPolicy;
    const requiresQr =
      settings.requireQr || policy === 'SCHOOL_GPS_AND_QR' || policy === 'CLASSROOM_QR';
    if (requiresQr && !dto.qrToken) throw badRequest('A valid classroom QR scan is required');

    const diff = minutesBetween(now, scheduledStart);
    const lateMinutes = now.getTime() > scheduledStart.getTime() ? diff : 0;
    const onTime =
      now.getTime() <= addMinutes(scheduledStart, settings.gracePeriodMinutes).getTime();
    const status = onTime ? 'ON_TIME' : 'LATE';

    const attendanceId = existing?.id ?? newId();
    try {
      await this.db.transaction(async (tx) => {
        if (requiresQr && dto.qrToken) {
          const tokenClassroom = await this.qr.consume(
            dto.qrToken,
            scheduleId,
            authUser.teacherId,
            tx,
          );
          if (tokenClassroom !== schedule.classroomId) {
            throw badRequest('QR code does not belong to the scheduled classroom');
          }
        }

        if (existing) {
          const [result] = (await tx
            .update(lectureAttendance)
            .set({
              actualStart: now,
              status,
              lateMinutes,
              gpsVerified: Boolean(location?.verified),
              qrVerified: requiresQr,
              startLatitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
              startLongitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
              startAccuracy: dto.accuracy !== undefined ? String(dto.accuracy) : undefined,
              startDistanceMeters: location ? String(location.distanceMeters) : undefined,
              substituteTeacherId: substitute?.substituteTeacherId ?? existing.substituteTeacherId,
            })
            .where(
              and(
                eq(lectureAttendance.id, existing.id),
                isNull(lectureAttendance.actualStart),
              ),
            )) as unknown as [{ affectedRows?: number }];
          if (!result?.affectedRows) throw conflict('You have already signed in to this lecture');
        } else {
          await tx.insert(lectureAttendance).values({
            id: attendanceId,
            scheduleId,
            scheduleVersion: schedule.version,
            teacherId: schedule.teacherId,
            substituteTeacherId: substitute?.substituteTeacherId,
            lectureDate,
            subjectId: schedule.subjectId,
            gradeId: schedule.gradeId,
            sectionId: schedule.sectionId,
            classroomId: schedule.classroomId,
            scheduledStart,
            scheduledEnd,
            actualStart: now,
            status,
            lateMinutes,
            gpsVerified: Boolean(location?.verified),
            qrVerified: requiresQr,
            startLatitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
            startLongitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
            startAccuracy: dto.accuracy !== undefined ? String(dto.accuracy) : undefined,
            startDistanceMeters: location ? String(location.distanceMeters) : undefined,
          });
        }

        if (location && dto.latitude !== undefined && dto.longitude !== undefined && dto.accuracy !== undefined) {
          const lat = String(dto.latitude);
          const lon = String(dto.longitude);
          const acc = String(dto.accuracy);
          await tx.insert(gpsVerificationRecords).values({
            id: newId(),
            attendanceId,
            teacherId: actingTeacherId,
            scheduleId,
            latitude: lat,
            longitude: lon,
            accuracyMeters: acc,
            distanceMeters: String(location.distanceMeters),
            status: location.status,
            reason: location.message,
            suspicious: location.suspicious,
            ipAddress: meta.ip?.slice(0, 64),
          });
        }

        await tx.insert(lectureAttendanceEvents).values({
          id: newId(),
          attendanceId,
          eventType: 'SIGN_IN',
          actorId: authUser.userId,
          metadata: JSON.stringify({
            actualStart: now.toISOString(),
            lateMinutes,
            gps: location ? { distance: location.distanceMeters, verified: location.verified } : null,
            qrVerified: requiresQr,
          }),
        });
      });
    } catch (err) {
      if (err instanceof Error && /duplicate/i.test(err.message)) {
        throw conflict('You have already signed in to this lecture');
      }
      throw err;
    }

    try {
      await this.audit.log({
        userId: authUser.userId,
        action: 'LECTURE_SIGN_IN',
        entity: 'lecture_attendance',
        entityId: attendanceId,
        details: { scheduleId, status, lateMinutes },
        ipAddress: meta.ip,
      });

      if (status === 'LATE') {
        await this.notifications.notifyAdmins(
          'Late lecture sign-in',
          `${authUser.fullName} signed in ${lateMinutes} minutes late.`,
          'WARNING',
          '/admin/monitoring',
        );
      }
    } catch (err) {
      console.error('Failed to record sign-in side effects', err instanceof Error ? err.message : err);
    }

    const attendance = await this.getAttendanceById(attendanceId);
    return {
      attendance,
      message:
        status === 'LATE'
          ? `Lecture started. You are ${lateMinutes} minutes late.`
          : 'Lecture started. Your attendance has been recorded successfully.',
    };
  }

  // --------------------------------- Sign out -------------------------------
  async signOut(authUser: AuthUser, scheduleId: string, dto: SignOutDto, meta: RequestMeta) {
    if (!authUser.teacherId) throw forbidden('No teacher profile linked to this account');
    const settings = await this.settings.get();
    const tz = settings.timezone;
    const now = new Date();
    const lectureDate = localDateString(now, tz);
    const schedule = await this.rawSchedule(scheduleId);

    const attendance = await this.existingAttendance(scheduleId, schedule.teacherId, lectureDate);
    if (!attendance) throw badRequest('You have not signed in to this lecture');
    if (!attendance.actualStart) throw badRequest('You have not signed in to this lecture');
    if (attendance.actualEnd) throw conflict('You have already signed out of this lecture');

    const substitute = await this.substituteFor(scheduleId, lectureDate);
    const allowedTeacherId = substitute ? substitute.substituteTeacherId : schedule.teacherId;
    if (authUser.teacherId !== allowedTeacherId) {
      throw forbidden('You are not authorized to end this lecture');
    }

    let endLocation: LocationResult | null = null;
    const requiresGps = this.geo.usesGps(settings.verificationPolicy) || settings.requireGps;
    if (requiresGps && settings.requireSignOut) {
      if (dto.latitude === undefined || dto.longitude === undefined || dto.accuracy === undefined) {
        throw badRequest('Location is required to sign out. Enable location services.');
      }
      endLocation = await this.geo.verify({
        latitude: dto.latitude,
        longitude: dto.longitude,
        accuracy: dto.accuracy,
        classroomId: schedule.classroomId,
      });
      if (!endLocation.verified) throw badRequest(endLocation.message);
    }

    const scheduledStart = zonedDateTime(lectureDate, schedule.startTime, tz);
    const scheduledEnd = zonedDateTime(lectureDate, schedule.endTime, tz);
    const earlyLeaveMinutes =
      now.getTime() < scheduledEnd.getTime() ? minutesBetween(scheduledEnd, now) : 0;
    if (now.getTime() < scheduledStart.getTime()) {
      throw badRequest('You cannot sign out before the lecture starts');
    }
    if (now.getTime() > scheduledEnd.getTime() + 6 * 60 * 60 * 1000) {
      throw badRequest('The sign-out window for this lecture has closed');
    }

    await this.db.transaction(async (tx) => {
      const [result] = (await tx
        .update(lectureAttendance)
        .set({
          actualEnd: now,
          earlyLeaveMinutes,
          status: attendance.lateMinutes > 0 ? 'LATE' : 'COMPLETED',
          endLatitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
          endLongitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
          endDistanceMeters: endLocation ? String(endLocation.distanceMeters) : undefined,
        })
        .where(
          and(eq(lectureAttendance.id, attendance.id), isNull(lectureAttendance.actualEnd)),
        )) as unknown as [{ affectedRows?: number }];
      if (!result?.affectedRows) throw conflict('You have already signed out of this lecture');

      if (endLocation && dto.latitude !== undefined && dto.longitude !== undefined && dto.accuracy !== undefined) {
        await tx.insert(gpsVerificationRecords).values({
          id: newId(),
          attendanceId: attendance.id,
          teacherId: authUser.teacherId as string,
          scheduleId,
          latitude: String(dto.latitude),
          longitude: String(dto.longitude),
          accuracyMeters: String(dto.accuracy),
          distanceMeters: String(endLocation.distanceMeters),
          status: endLocation.status,
          reason: endLocation.message,
          suspicious: endLocation.suspicious,
          ipAddress: meta.ip?.slice(0, 64),
        });
      }

      await tx.insert(lectureAttendanceEvents).values({
        id: newId(),
        attendanceId: attendance.id,
        eventType: 'SIGN_OUT',
        actorId: authUser.userId,
        metadata: JSON.stringify({ actualEnd: now.toISOString(), earlyLeaveMinutes }),
      });
    });

    try {
      await this.audit.log({
        userId: authUser.userId,
        action: 'LECTURE_SIGN_OUT',
        entity: 'lecture_attendance',
        entityId: attendance.id,
        details: { scheduleId, earlyLeaveMinutes },
        ipAddress: meta.ip,
      });

      if (earlyLeaveMinutes > 0) {
        await this.notifications.notifyAdmins(
          'Early lecture departure',
          `${authUser.fullName} ended a lecture ${earlyLeaveMinutes} minutes early.`,
          'WARNING',
          '/admin/monitoring',
        );
      }
    } catch (err) {
      console.error('Failed to record sign-out side effects', err instanceof Error ? err.message : err);
    }

    return {
      attendance: await this.getAttendanceById(attendance.id),
      message:
        earlyLeaveMinutes > 0
          ? `Lecture ended. You left ${earlyLeaveMinutes} minutes early.`
          : 'Lecture ended and attendance recorded successfully.',
    };
  }

  // --------------------------------- Details --------------------------------
  async getAttendanceById(id: string, authUser?: AuthUser) {
    const [row] = await this.db
      .select()
      .from(lectureAttendance)
      .where(eq(lectureAttendance.id, id))
      .limit(1);
    if (!row) throw notFound('Attendance record not found');
    if (authUser?.role === 'TEACHER') {
      const owns =
        authUser.teacherId &&
        (row.teacherId === authUser.teacherId || row.substituteTeacherId === authUser.teacherId);
      if (!owns) throw forbidden('You do not have access to this attendance record');
    }
    return row;
  }

  private historySelect() {
    return this.db
      .select({
        id: lectureAttendance.id,
        scheduleId: lectureAttendance.scheduleId,
        lectureDate: lectureAttendance.lectureDate,
        teacherId: lectureAttendance.teacherId,
        teacherName: users.fullName,
        teacherEmployeeId: teachers.employeeId,
        substituteTeacherId: lectureAttendance.substituteTeacherId,
        subjectId: lectureAttendance.subjectId,
        subjectName: subjects.name,
        gradeId: lectureAttendance.gradeId,
        gradeName: grades.name,
        sectionId: lectureAttendance.sectionId,
        sectionName: sections.name,
        classroomId: lectureAttendance.classroomId,
        classroomName: classrooms.name,
        scheduledStart: lectureAttendance.scheduledStart,
        scheduledEnd: lectureAttendance.scheduledEnd,
        actualStart: lectureAttendance.actualStart,
        actualEnd: lectureAttendance.actualEnd,
        status: lectureAttendance.status,
        lateMinutes: lectureAttendance.lateMinutes,
        earlyLeaveMinutes: lectureAttendance.earlyLeaveMinutes,
        gpsVerified: lectureAttendance.gpsVerified,
        qrVerified: lectureAttendance.qrVerified,
        startDistanceMeters: lectureAttendance.startDistanceMeters,
        createdAt: lectureAttendance.createdAt,
      })
      .from(lectureAttendance)
      .innerJoin(subjects, eq(subjects.id, lectureAttendance.subjectId))
      .innerJoin(grades, eq(grades.id, lectureAttendance.gradeId))
      .innerJoin(sections, eq(sections.id, lectureAttendance.sectionId))
      .innerJoin(classrooms, eq(classrooms.id, lectureAttendance.classroomId))
      .innerJoin(teachers, eq(teachers.id, lectureAttendance.teacherId))
      .innerJoin(users, eq(users.id, teachers.userId));
  }

  private historyFilters(query: AttendanceHistoryQueryDto): SQL | undefined {
    const conditions: SQL[] = [];
    if (query.dateFrom) conditions.push(gte(lectureAttendance.lectureDate, query.dateFrom.slice(0, 10)));
    if (query.dateTo) conditions.push(lte(lectureAttendance.lectureDate, query.dateTo.slice(0, 10)));
    if (query.teacherId) conditions.push(eq(lectureAttendance.teacherId, query.teacherId));
    if (query.status) conditions.push(eq(lectureAttendance.status, query.status));
    if (query.subjectId) conditions.push(eq(lectureAttendance.subjectId, query.subjectId));
    if (query.gradeId) conditions.push(eq(lectureAttendance.gradeId, query.gradeId));
    if (query.sectionId) conditions.push(eq(lectureAttendance.sectionId, query.sectionId));
    if (query.classroomId) conditions.push(eq(lectureAttendance.classroomId, query.classroomId));
    return conditions.length ? and(...conditions) : undefined;
  }

  async history(query: AttendanceHistoryQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);
    const where = this.historyFilters(query);

    const items = await this.historySelect()
      .where(where)
      .orderBy(desc(lectureAttendance.lectureDate), desc(lectureAttendance.scheduledStart))
      .limit(limit)
      .offset(offset);
    const [total] = await this.db
      .select({ value: count() })
      .from(lectureAttendance)
      .where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async teacherHistory(authUser: AuthUser, query: AttendanceHistoryQueryDto) {
    if (!authUser.teacherId) throw forbidden('No teacher profile linked to this account');
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);

    const identity = or(
      eq(lectureAttendance.teacherId, authUser.teacherId),
      eq(lectureAttendance.substituteTeacherId, authUser.teacherId),
    );
    const filters = this.historyFilters({ ...query, teacherId: undefined });
    const where = filters ? and(identity, filters) : identity;

    const items = await this.historySelect()
      .where(where)
      .orderBy(desc(lectureAttendance.lectureDate), desc(lectureAttendance.scheduledStart))
      .limit(limit)
      .offset(offset);
    const [total] = await this.db
      .select({ value: count() })
      .from(lectureAttendance)
      .where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async teacherStats(authUser: AuthUser) {
    if (!authUser.teacherId) throw forbidden('No teacher profile linked to this account');
    const identity = or(
      eq(lectureAttendance.teacherId, authUser.teacherId),
      eq(lectureAttendance.substituteTeacherId, authUser.teacherId),
    );
    const rows = await this.db.select().from(lectureAttendance).where(identity);
    return this.computeStats(rows);
  }

  private computeStats(
    rows: Array<{
      status?: string | null;
      attendanceStatus?: string | null;
      state?: string | null;
      lateMinutes?: number | null;
      actualStart?: Date | null;
      actualEnd?: Date | null;
    }>,
  ) {
    const statusOf = (row: (typeof rows)[number]): string =>
      row.state ?? row.attendanceStatus ?? row.status ?? 'SCHEDULED';
    const isMissed = (row: (typeof rows)[number]) => statusOf(row) === 'MISSED';
    const isMissingSignOut = (row: (typeof rows)[number]) => statusOf(row) === 'MISSING_SIGN_OUT';

    const counts = {
      total: rows.length,
      onTime: rows.filter((row) => statusOf(row) === 'ON_TIME').length,
      late: rows.filter((row) => (row.lateMinutes ?? 0) > 0).length,
      completed: rows.filter((row) => row.actualEnd != null || statusOf(row) === 'COMPLETED').length,
      missed: rows.filter(isMissed).length,
      missingSignOut: rows.filter(isMissingSignOut).length,
      pending: rows.filter((row) => {
        const status = statusOf(row);
        return (
          row.actualStart == null &&
          ['SCHEDULED', 'PENDING_REVIEW', 'READY', 'UPCOMING'].includes(status)
        );
      }).length,
    };
    const attended = rows.filter(
      (row) => row.actualStart != null && !isMissed(row) && !isMissingSignOut(row),
    ).length;
    const expected = attended + counts.missed + counts.missingSignOut;
    return {
      ...counts,
      attended,
      expected,
      attendancePercentage: expected > 0 ? Math.round((attended / expected) * 1000) / 10 : null,
    };
  }

  // ------------------------------ Live monitoring ---------------------------
  async liveMonitoring(dateStr?: string) {
    const settings = await this.settings.get();
    const tz = settings.timezone;
    const date = dateStr?.slice(0, 10) ?? localDateString(new Date(), tz);
    const day = localDayOfWeek(zonedDateTime(date, '12:00', tz), tz);
    const now = new Date();

    const scheduleRows = await this.db
      .select({
        scheduleId: lectureSchedules.id,
        dayOfWeek: lectureSchedules.dayOfWeek,
        startTime: lectureSchedules.startTime,
        endTime: lectureSchedules.endTime,
        scheduleStatus: lectureSchedules.status,
        teacherId: lectureSchedules.teacherId,
        teacherName: users.fullName,
        employeeId: teachers.employeeId,
        subjectName: subjects.name,
        gradeName: grades.name,
        sectionName: sections.name,
        classroomName: classrooms.name,
        attendanceId: lectureAttendance.id,
        actualStart: lectureAttendance.actualStart,
        actualEnd: lectureAttendance.actualEnd,
        attendanceStatus: lectureAttendance.status,
        lateMinutes: lectureAttendance.lateMinutes,
        earlyLeaveMinutes: lectureAttendance.earlyLeaveMinutes,
        gpsVerified: lectureAttendance.gpsVerified,
        qrVerified: lectureAttendance.qrVerified,
        substituteTeacherId: lectureAttendance.substituteTeacherId,
      })
      .from(lectureSchedules)
      .innerJoin(teachers, eq(teachers.id, lectureSchedules.teacherId))
      .innerJoin(users, eq(users.id, teachers.userId))
      .innerJoin(subjects, eq(subjects.id, lectureSchedules.subjectId))
      .innerJoin(grades, eq(grades.id, lectureSchedules.gradeId))
      .innerJoin(sections, eq(sections.id, lectureSchedules.sectionId))
      .innerJoin(classrooms, eq(classrooms.id, lectureSchedules.classroomId))
      .leftJoin(
        lectureAttendance,
        and(
          eq(lectureAttendance.scheduleId, lectureSchedules.id),
          eq(lectureAttendance.lectureDate, date),
        ),
      )
      .where(
        and(
          eq(lectureSchedules.dayOfWeek, day),
          or(eq(lectureSchedules.status, 'ACTIVE'), eq(lectureSchedules.status, 'CANCELLED')),
        ),
      )
      .orderBy(lectureSchedules.startTime);

    const rows = scheduleRows.map((row) => {
      const scheduledStart = zonedDateTime(date, row.startTime, tz);
      const scheduledEnd = zonedDateTime(date, row.endTime, tz);
      let status = row.attendanceStatus ?? 'SCHEDULED';
      if (row.scheduleStatus === 'CANCELLED') status = 'CANCELLED';
      else if (!row.actualStart) {
        const deadline = addMinutes(scheduledStart, settings.missingSignInThresholdMinutes);
        if (now > deadline) status = 'MISSED';
        else if (now >= scheduledStart) status = 'PENDING_REVIEW';
        else status = 'SCHEDULED';
      } else if (row.actualStart && !row.actualEnd) {
        status = row.attendanceStatus ?? 'ON_TIME';
      }
      return {
        ...row,
        scheduledStart,
        scheduledEnd,
        status,
        missingSignIn: !row.actualStart && now > addMinutes(scheduledStart, settings.missingSignInThresholdMinutes),
      };
    });

    return {
      date,
      dayOfWeek: day,
      serverTime: now,
      rows,
      summary: {
        scheduled: rows.length,
        started: rows.filter((r) => r.actualStart).length,
        completed: rows.filter((r) => r.actualEnd).length,
        late: rows.filter((r) => (r.lateMinutes ?? 0) > 0).length,
        missingSignIn: rows.filter((r) => r.missingSignIn).length,
      },
    };
  }

  async teacherToday(authUser: AuthUser) {
    if (!authUser.teacherId) throw forbidden('No teacher profile linked to this account');
    const settings = await this.settings.get();
    const tz = settings.timezone;
    const now = new Date();
    const date = localDateString(now, tz);
    const day = localDayOfWeek(now, tz);

    const substituteIds = new Set(
      (
        await this.db
          .select({ scheduleId: substituteAssignments.scheduleId })
          .from(substituteAssignments)
          .where(
            and(
              eq(substituteAssignments.substituteTeacherId, authUser.teacherId),
              eq(substituteAssignments.lectureDate, date),
            ),
          )
      ).map((s) => s.scheduleId),
    );

    const ownerFilter = substituteIds.size
      ? or(
          eq(lectureSchedules.teacherId, authUser.teacherId),
          inArray(lectureSchedules.id, Array.from(substituteIds)),
        )
      : eq(lectureSchedules.teacherId, authUser.teacherId);

    const rows = await this.db
      .select({
        scheduleId: lectureSchedules.id,
        teacherId: lectureSchedules.teacherId,
        subjectId: lectureSchedules.subjectId,
        subjectName: subjects.name,
        gradeName: grades.name,
        sectionName: sections.name,
        classroomId: lectureSchedules.classroomId,
        classroomName: classrooms.name,
        dayOfWeek: lectureSchedules.dayOfWeek,
        startTime: lectureSchedules.startTime,
        endTime: lectureSchedules.endTime,
        scheduleStatus: lectureSchedules.status,
        attendanceId: lectureAttendance.id,
        actualStart: lectureAttendance.actualStart,
        actualEnd: lectureAttendance.actualEnd,
        attendanceStatus: lectureAttendance.status,
        lateMinutes: lectureAttendance.lateMinutes,
        gpsVerified: lectureAttendance.gpsVerified,
        qrVerified: lectureAttendance.qrVerified,
      })
      .from(lectureSchedules)
      .innerJoin(subjects, eq(subjects.id, lectureSchedules.subjectId))
      .innerJoin(grades, eq(grades.id, lectureSchedules.gradeId))
      .innerJoin(sections, eq(sections.id, lectureSchedules.sectionId))
      .innerJoin(classrooms, eq(classrooms.id, lectureSchedules.classroomId))
      .leftJoin(
        lectureAttendance,
        and(
          eq(lectureAttendance.scheduleId, lectureSchedules.id),
          eq(lectureAttendance.lectureDate, date),
        ),
      )
      .where(
        and(
          eq(lectureSchedules.dayOfWeek, day),
          eq(lectureSchedules.status, 'ACTIVE'),
          ownerFilter,
        ),
      )
      .orderBy(lectureSchedules.startTime);

    const myRows = rows;

    const nowMs = now.getTime();
    const lectures = myRows.map((row) => {
      const scheduledStart = zonedDateTime(date, row.startTime, tz);
      const scheduledEnd = zonedDateTime(date, row.endTime, tz);
      let state: string = row.attendanceStatus ?? 'SCHEDULED';
      if (!row.actualStart) {
        if (nowMs > addMinutes(scheduledStart, settings.missingSignInThresholdMinutes).getTime()) {
          state = 'MISSED';
        } else if (nowMs >= addMinutes(scheduledStart, -settings.earlySignInWindowMinutes).getTime() && nowMs <= addMinutes(scheduledStart, settings.missingSignInThresholdMinutes).getTime()) {
          state = 'READY';
        } else if (nowMs > scheduledEnd.getTime()) {
          state = 'MISSED';
        } else {
          state = 'UPCOMING';
        }
      } else if (!row.actualEnd) state = row.attendanceStatus ?? 'IN_PROGRESS';
      else state = 'COMPLETED';
      return { ...row, scheduledStart, scheduledEnd, state };
    });

    return {
      date,
      dayOfWeek: day,
      serverTime: now,
      lectures,
      stats: this.computeStats(lectures),
      substituteScheduleIds: Array.from(substituteIds),
    };
  }

  // ------------------------------ Background jobs ---------------------------
  private jobDates(now: Date, tz: string, days: number): string[] {
    const dates: string[] = [];
    for (let i = days - 1; i >= 0; i--) {
      dates.push(localDateString(new Date(now.getTime() - i * 24 * 60 * 60 * 1000), tz));
    }
    return [...new Set(dates)];
  }

  private dateDayOfWeek(date: string, tz: string): number {
    return localDayOfWeek(zonedDateTime(date, '12:00', tz), tz);
  }

  async processMissedLectures(now: Date = new Date()) {
    const settings = await this.settings.get();
    const tz = settings.timezone;
    const dates = this.jobDates(now, tz, 2);
    let marked = 0;

    for (const date of dates) {
      const day = this.dateDayOfWeek(date, tz);
      const schedules = await this.db
        .select()
        .from(lectureSchedules)
        .where(and(eq(lectureSchedules.dayOfWeek, day), eq(lectureSchedules.status, 'ACTIVE')));

      for (const schedule of schedules) {
        try {
          const start = zonedDateTime(date, schedule.startTime, tz);
          const deadline = addMinutes(start, settings.missingSignInThresholdMinutes);
          if (now <= deadline) continue;

          const existing = await this.existingAttendance(schedule.id, schedule.teacherId, date);
          if (existing?.actualStart) continue;
          if (existing && (existing.status === 'MISSED' || existing.status === 'PENDING_REVIEW')) {
            continue;
          }

          const attendanceId = existing?.id ?? newId();
          if (existing) {
            await this.db
              .update(lectureAttendance)
              .set({ status: 'MISSED' })
              .where(eq(lectureAttendance.id, existing.id));
          } else {
            await this.db.insert(lectureAttendance).values({
              id: attendanceId,
              scheduleId: schedule.id,
              scheduleVersion: schedule.version,
              teacherId: schedule.teacherId,
              lectureDate: date,
              subjectId: schedule.subjectId,
              gradeId: schedule.gradeId,
              sectionId: schedule.sectionId,
              classroomId: schedule.classroomId,
              scheduledStart: start,
              scheduledEnd: zonedDateTime(date, schedule.endTime, tz),
              status: 'MISSED',
              lateMinutes: 0,
            });
          }
          await this.logEvent(attendanceId, 'AUTO_MISSED', undefined, {
            detectedAt: now.toISOString(),
            thresholdMinutes: settings.missingSignInThresholdMinutes,
          });
          await this.raiseAlert({
            scheduleId: schedule.id,
            attendanceId,
            teacherId: schedule.teacherId,
            lectureDate: date,
            type: 'MISSED_SIGN_IN',
            message: `No sign-in recorded for the ${schedule.startTime} lecture. Marked as missed.`,
          });
          marked++;
        } catch (err) {
          console.error('Failed to process missed lecture', schedule.id, err instanceof Error ? err.message : err);
        }
      }
    }
    return { marked, dates };
  }

  async processMissingSignOuts(now: Date = new Date()) {
    const settings = await this.settings.get();
    const tz = settings.timezone;
    const dates = this.jobDates(now, tz, 2);
    let marked = 0;

    for (const date of dates) {
      const rows = await this.db
        .select()
        .from(lectureAttendance)
        .where(
          and(
            eq(lectureAttendance.lectureDate, date),
            isNull(lectureAttendance.actualEnd),
            or(
              eq(lectureAttendance.status, 'ON_TIME'),
              eq(lectureAttendance.status, 'LATE'),
              eq(lectureAttendance.status, 'COMPLETED'),
            ),
          ),
        );

      for (const row of rows) {
        try {
          if (!row.actualStart || now <= row.scheduledEnd) continue;
          const [result] = (await this.db
            .update(lectureAttendance)
            .set({ status: 'MISSING_SIGN_OUT' })
            .where(
              and(
                eq(lectureAttendance.id, row.id),
                isNull(lectureAttendance.actualEnd),
              ),
            )) as unknown as [{ affectedRows?: number }];
          if (!result?.affectedRows) continue;
          await this.logEvent(row.id, 'AUTO_MISSING_SIGN_OUT', undefined, {
            detectedAt: now.toISOString(),
          });
          await this.raiseAlert({
            scheduleId: row.scheduleId,
            attendanceId: row.id,
            teacherId: row.teacherId,
            lectureDate: row.lectureDate,
            type: 'MISSING_SIGN_OUT',
            message: 'The teacher did not sign out after the scheduled lecture end time.',
          });
          marked++;
        } catch (err) {
          console.error('Failed to process missing sign-out', row.id, err instanceof Error ? err.message : err);
        }
      }
    }
    return { marked, dates };
  }
}
