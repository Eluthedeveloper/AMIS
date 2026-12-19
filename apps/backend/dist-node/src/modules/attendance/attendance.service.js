"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttendanceService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const time_1 = require("../../common/utils/time");
const http_error_1 = require("../../common/http-error");
class AttendanceService {
    db;
    settings;
    geo;
    qr;
    notifications;
    audit;
    constructor(db, settings, geo, qr, notifications, audit) {
        this.db = db;
        this.settings = settings;
        this.geo = geo;
        this.qr = qr;
        this.notifications = notifications;
        this.audit = audit;
    }
    async rawSchedule(scheduleId) {
        const [schedule] = await this.db
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, scheduleId))
            .limit(1);
        if (!schedule)
            throw (0, http_error_1.notFound)('Lecture schedule not found');
        return schedule;
    }
    async substituteFor(scheduleId, lectureDate) {
        const [row] = await this.db
            .select()
            .from(schema_1.substituteAssignments)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.substituteAssignments.scheduleId, scheduleId), (0, drizzle_orm_1.eq)(schema_1.substituteAssignments.lectureDate, lectureDate)))
            .limit(1);
        return row ?? null;
    }
    async existingAttendance(scheduleId, teacherId, lectureDate) {
        const [row] = await this.db
            .select()
            .from(schema_1.lectureAttendance)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.scheduleId, scheduleId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, teacherId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.lectureDate, lectureDate)))
            .limit(1);
        return row ?? null;
    }
    async logEvent(attendanceId, eventType, actorId, metadata) {
        await this.db.insert(schema_1.lectureAttendanceEvents).values({
            id: (0, ids_1.newId)(),
            attendanceId,
            eventType,
            actorId,
            metadata: metadata ? JSON.stringify(metadata) : null,
        });
    }
    async raiseAlert(input) {
        const [existing] = await this.db
            .select({ id: schema_1.missedLectureAlerts.id, status: schema_1.missedLectureAlerts.status })
            .from(schema_1.missedLectureAlerts)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.scheduleId, input.scheduleId), (0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.teacherId, input.teacherId), (0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.lectureDate, input.lectureDate), (0, drizzle_orm_1.eq)(schema_1.missedLectureAlerts.type, input.type)))
            .limit(1);
        if (existing)
            return existing.id;
        const id = (0, ids_1.newId)();
        await this.db
            .insert(schema_1.missedLectureAlerts)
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
            await this.notifications.notifyTeacherUser(input.teacherId, input.type === 'MISSING_SIGN_OUT' ? 'Missing sign-out' : 'Missed lecture sign-in', input.message, 'WARNING', '/teacher/attendance');
            await this.notifications.notifyAdmins('Attendance alert', input.message, 'WARNING', '/admin/monitoring');
        }
        catch (err) {
            console.error('Failed to deliver attendance alert notification', err instanceof Error ? err.message : err);
        }
        return id;
    }
    async signIn(authUser, scheduleId, dto, meta) {
        if (!authUser.teacherId)
            throw (0, http_error_1.forbidden)('No teacher profile linked to this account');
        const settings = await this.settings.get();
        const tz = settings.timezone;
        const now = new Date();
        const lectureDate = (0, time_1.localDateString)(now, tz);
        const schedule = await this.rawSchedule(scheduleId);
        if (schedule.status !== 'ACTIVE') {
            throw (0, http_error_1.badRequest)('This lecture is not active');
        }
        if (schedule.dayOfWeek !== (0, time_1.localDayOfWeek)(now, tz)) {
            throw (0, http_error_1.badRequest)('This lecture is not scheduled for today');
        }
        const scheduledStart = (0, time_1.zonedDateTime)(lectureDate, schedule.startTime, tz);
        const scheduledEnd = (0, time_1.zonedDateTime)(lectureDate, schedule.endTime, tz);
        const opensAt = (0, time_1.addMinutes)(scheduledStart, -settings.earlySignInWindowMinutes);
        const deadline = (0, time_1.addMinutes)(scheduledStart, settings.missingSignInThresholdMinutes);
        if (now < opensAt) {
            throw (0, http_error_1.badRequest)(`Sign-in opens at ${opensAt.toISOString()} (server time). Please wait for the sign-in window.`);
        }
        if (now > deadline) {
            await this.raiseAlert({
                scheduleId,
                teacherId: schedule.teacherId,
                lectureDate,
                type: 'MISSED_SIGN_IN',
                message: `Sign-in window closed for lecture at ${schedule.startTime}. Awaiting correction review.`,
            });
            throw (0, http_error_1.badRequest)('The sign-in window for this lecture has closed. Please submit an attendance correction request.');
        }
        const substitute = await this.substituteFor(scheduleId, lectureDate);
        if (substitute) {
            if (authUser.teacherId !== substitute.substituteTeacherId) {
                throw (0, http_error_1.badRequest)('A substitute teacher is assigned to this lecture');
            }
        }
        else if (authUser.teacherId !== schedule.teacherId) {
            throw (0, http_error_1.forbidden)('This lecture is not assigned to you');
        }
        const existing = await this.existingAttendance(scheduleId, schedule.teacherId, lectureDate);
        if (existing?.actualStart) {
            throw (0, http_error_1.conflict)('You have already signed in to this lecture');
        }
        const actingTeacherId = substitute?.substituteTeacherId ?? schedule.teacherId;
        let location = null;
        const requiresGps = this.geo.usesGps(settings.verificationPolicy) || settings.requireGps;
        if (requiresGps) {
            if (dto.latitude === undefined ||
                dto.longitude === undefined ||
                dto.accuracy === undefined) {
                throw (0, http_error_1.badRequest)('Location is required to sign in. Enable location services and try again.');
            }
            location = await this.geo.verify({
                latitude: dto.latitude,
                longitude: dto.longitude,
                accuracy: dto.accuracy,
                classroomId: schedule.classroomId,
            });
            if (!location.verified)
                throw (0, http_error_1.badRequest)(location.message);
        }
        const policy = settings.verificationPolicy;
        const requiresQr = settings.requireQr || policy === 'SCHOOL_GPS_AND_QR' || policy === 'CLASSROOM_QR';
        if (requiresQr && !dto.qrToken)
            throw (0, http_error_1.badRequest)('A valid classroom QR scan is required');
        const diff = (0, time_1.minutesBetween)(now, scheduledStart);
        const lateMinutes = now.getTime() > scheduledStart.getTime() ? diff : 0;
        const onTime = now.getTime() <= (0, time_1.addMinutes)(scheduledStart, settings.gracePeriodMinutes).getTime();
        const status = onTime ? 'ON_TIME' : 'LATE';
        const attendanceId = existing?.id ?? (0, ids_1.newId)();
        try {
            await this.db.transaction(async (tx) => {
                if (requiresQr && dto.qrToken) {
                    const tokenClassroom = await this.qr.consume(dto.qrToken, scheduleId, authUser.teacherId, tx);
                    if (tokenClassroom !== schedule.classroomId) {
                        throw (0, http_error_1.badRequest)('QR code does not belong to the scheduled classroom');
                    }
                }
                if (existing) {
                    const [result] = (await tx
                        .update(schema_1.lectureAttendance)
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
                        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.id, existing.id), (0, drizzle_orm_1.isNull)(schema_1.lectureAttendance.actualStart))));
                    if (!result?.affectedRows)
                        throw (0, http_error_1.conflict)('You have already signed in to this lecture');
                }
                else {
                    await tx.insert(schema_1.lectureAttendance).values({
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
                    await tx.insert(schema_1.gpsVerificationRecords).values({
                        id: (0, ids_1.newId)(),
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
                await tx.insert(schema_1.lectureAttendanceEvents).values({
                    id: (0, ids_1.newId)(),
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
        }
        catch (err) {
            if (err instanceof Error && /duplicate/i.test(err.message)) {
                throw (0, http_error_1.conflict)('You have already signed in to this lecture');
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
                await this.notifications.notifyAdmins('Late lecture sign-in', `${authUser.fullName} signed in ${lateMinutes} minutes late.`, 'WARNING', '/admin/monitoring');
            }
        }
        catch (err) {
            console.error('Failed to record sign-in side effects', err instanceof Error ? err.message : err);
        }
        const attendance = await this.getAttendanceById(attendanceId);
        return {
            attendance,
            message: status === 'LATE'
                ? `Lecture started. You are ${lateMinutes} minutes late.`
                : 'Lecture started. Your attendance has been recorded successfully.',
        };
    }
    async signOut(authUser, scheduleId, dto, meta) {
        if (!authUser.teacherId)
            throw (0, http_error_1.forbidden)('No teacher profile linked to this account');
        const settings = await this.settings.get();
        const tz = settings.timezone;
        const now = new Date();
        const lectureDate = (0, time_1.localDateString)(now, tz);
        const schedule = await this.rawSchedule(scheduleId);
        const attendance = await this.existingAttendance(scheduleId, schedule.teacherId, lectureDate);
        if (!attendance)
            throw (0, http_error_1.badRequest)('You have not signed in to this lecture');
        if (!attendance.actualStart)
            throw (0, http_error_1.badRequest)('You have not signed in to this lecture');
        if (attendance.actualEnd)
            throw (0, http_error_1.conflict)('You have already signed out of this lecture');
        const substitute = await this.substituteFor(scheduleId, lectureDate);
        const allowedTeacherId = substitute ? substitute.substituteTeacherId : schedule.teacherId;
        if (authUser.teacherId !== allowedTeacherId) {
            throw (0, http_error_1.forbidden)('You are not authorized to end this lecture');
        }
        let endLocation = null;
        const requiresGps = this.geo.usesGps(settings.verificationPolicy) || settings.requireGps;
        if (requiresGps && settings.requireSignOut) {
            if (dto.latitude === undefined || dto.longitude === undefined || dto.accuracy === undefined) {
                throw (0, http_error_1.badRequest)('Location is required to sign out. Enable location services.');
            }
            endLocation = await this.geo.verify({
                latitude: dto.latitude,
                longitude: dto.longitude,
                accuracy: dto.accuracy,
                classroomId: schedule.classroomId,
            });
            if (!endLocation.verified)
                throw (0, http_error_1.badRequest)(endLocation.message);
        }
        const scheduledStart = (0, time_1.zonedDateTime)(lectureDate, schedule.startTime, tz);
        const scheduledEnd = (0, time_1.zonedDateTime)(lectureDate, schedule.endTime, tz);
        const earlyLeaveMinutes = now.getTime() < scheduledEnd.getTime() ? (0, time_1.minutesBetween)(scheduledEnd, now) : 0;
        if (now.getTime() < scheduledStart.getTime()) {
            throw (0, http_error_1.badRequest)('You cannot sign out before the lecture starts');
        }
        if (now.getTime() > scheduledEnd.getTime() + 6 * 60 * 60 * 1000) {
            throw (0, http_error_1.badRequest)('The sign-out window for this lecture has closed');
        }
        await this.db.transaction(async (tx) => {
            const [result] = (await tx
                .update(schema_1.lectureAttendance)
                .set({
                actualEnd: now,
                earlyLeaveMinutes,
                status: attendance.lateMinutes > 0 ? 'LATE' : 'COMPLETED',
                endLatitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
                endLongitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
                endDistanceMeters: endLocation ? String(endLocation.distanceMeters) : undefined,
            })
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.id, attendance.id), (0, drizzle_orm_1.isNull)(schema_1.lectureAttendance.actualEnd))));
            if (!result?.affectedRows)
                throw (0, http_error_1.conflict)('You have already signed out of this lecture');
            if (endLocation && dto.latitude !== undefined && dto.longitude !== undefined && dto.accuracy !== undefined) {
                await tx.insert(schema_1.gpsVerificationRecords).values({
                    id: (0, ids_1.newId)(),
                    attendanceId: attendance.id,
                    teacherId: authUser.teacherId,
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
            await tx.insert(schema_1.lectureAttendanceEvents).values({
                id: (0, ids_1.newId)(),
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
                await this.notifications.notifyAdmins('Early lecture departure', `${authUser.fullName} ended a lecture ${earlyLeaveMinutes} minutes early.`, 'WARNING', '/admin/monitoring');
            }
        }
        catch (err) {
            console.error('Failed to record sign-out side effects', err instanceof Error ? err.message : err);
        }
        return {
            attendance: await this.getAttendanceById(attendance.id),
            message: earlyLeaveMinutes > 0
                ? `Lecture ended. You left ${earlyLeaveMinutes} minutes early.`
                : 'Lecture ended and attendance recorded successfully.',
        };
    }
    async getAttendanceById(id, authUser) {
        const [row] = await this.db
            .select()
            .from(schema_1.lectureAttendance)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.id, id))
            .limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Attendance record not found');
        if (authUser?.role === 'TEACHER') {
            const owns = authUser.teacherId &&
                (row.teacherId === authUser.teacherId || row.substituteTeacherId === authUser.teacherId);
            if (!owns)
                throw (0, http_error_1.forbidden)('You do not have access to this attendance record');
        }
        return row;
    }
    historySelect() {
        return this.db
            .select({
            id: schema_1.lectureAttendance.id,
            scheduleId: schema_1.lectureAttendance.scheduleId,
            lectureDate: schema_1.lectureAttendance.lectureDate,
            teacherId: schema_1.lectureAttendance.teacherId,
            teacherName: schema_1.users.fullName,
            teacherEmployeeId: schema_1.teachers.employeeId,
            substituteTeacherId: schema_1.lectureAttendance.substituteTeacherId,
            subjectId: schema_1.lectureAttendance.subjectId,
            subjectName: schema_1.subjects.name,
            gradeId: schema_1.lectureAttendance.gradeId,
            gradeName: schema_1.grades.name,
            sectionId: schema_1.lectureAttendance.sectionId,
            sectionName: schema_1.sections.name,
            classroomId: schema_1.lectureAttendance.classroomId,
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
            startDistanceMeters: schema_1.lectureAttendance.startDistanceMeters,
            createdAt: schema_1.lectureAttendance.createdAt,
        })
            .from(schema_1.lectureAttendance)
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureAttendance.subjectId))
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.lectureAttendance.gradeId))
            .innerJoin(schema_1.sections, (0, drizzle_orm_1.eq)(schema_1.sections.id, schema_1.lectureAttendance.sectionId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureAttendance.classroomId))
            .innerJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.id, schema_1.lectureAttendance.teacherId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId));
    }
    historyFilters(query) {
        const conditions = [];
        if (query.dateFrom)
            conditions.push((0, drizzle_orm_1.gte)(schema_1.lectureAttendance.lectureDate, query.dateFrom.slice(0, 10)));
        if (query.dateTo)
            conditions.push((0, drizzle_orm_1.lte)(schema_1.lectureAttendance.lectureDate, query.dateTo.slice(0, 10)));
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, query.teacherId));
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.status, query.status));
        if (query.subjectId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.subjectId, query.subjectId));
        if (query.gradeId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.gradeId, query.gradeId));
        if (query.sectionId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.sectionId, query.sectionId));
        if (query.classroomId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.classroomId, query.classroomId));
        return conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
    }
    async history(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const where = this.historyFilters(query);
        const items = await this.historySelect()
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.lectureAttendance.lectureDate), (0, drizzle_orm_1.desc)(schema_1.lectureAttendance.scheduledStart))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.lectureAttendance)
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async teacherHistory(authUser, query) {
        if (!authUser.teacherId)
            throw (0, http_error_1.forbidden)('No teacher profile linked to this account');
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const identity = (0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, authUser.teacherId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.substituteTeacherId, authUser.teacherId));
        const filters = this.historyFilters({ ...query, teacherId: undefined });
        const where = filters ? (0, drizzle_orm_1.and)(identity, filters) : identity;
        const items = await this.historySelect()
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.lectureAttendance.lectureDate), (0, drizzle_orm_1.desc)(schema_1.lectureAttendance.scheduledStart))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.lectureAttendance)
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async teacherStats(authUser) {
        if (!authUser.teacherId)
            throw (0, http_error_1.forbidden)('No teacher profile linked to this account');
        const identity = (0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, authUser.teacherId), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.substituteTeacherId, authUser.teacherId));
        const rows = await this.db.select().from(schema_1.lectureAttendance).where(identity);
        return this.computeStats(rows);
    }
    computeStats(rows) {
        const statusOf = (row) => row.state ?? row.attendanceStatus ?? row.status ?? 'SCHEDULED';
        const isMissed = (row) => statusOf(row) === 'MISSED';
        const isMissingSignOut = (row) => statusOf(row) === 'MISSING_SIGN_OUT';
        const counts = {
            total: rows.length,
            onTime: rows.filter((row) => statusOf(row) === 'ON_TIME').length,
            late: rows.filter((row) => (row.lateMinutes ?? 0) > 0).length,
            completed: rows.filter((row) => row.actualEnd != null || statusOf(row) === 'COMPLETED').length,
            missed: rows.filter(isMissed).length,
            missingSignOut: rows.filter(isMissingSignOut).length,
            pending: rows.filter((row) => {
                const status = statusOf(row);
                return (row.actualStart == null &&
                    ['SCHEDULED', 'PENDING_REVIEW', 'READY', 'UPCOMING'].includes(status));
            }).length,
        };
        const attended = rows.filter((row) => row.actualStart != null && !isMissed(row) && !isMissingSignOut(row)).length;
        const expected = attended + counts.missed + counts.missingSignOut;
        return {
            ...counts,
            attended,
            expected,
            attendancePercentage: expected > 0 ? Math.round((attended / expected) * 1000) / 10 : null,
        };
    }
    async liveMonitoring(dateStr) {
        const settings = await this.settings.get();
        const tz = settings.timezone;
        const date = dateStr?.slice(0, 10) ?? (0, time_1.localDateString)(new Date(), tz);
        const day = (0, time_1.localDayOfWeek)((0, time_1.zonedDateTime)(date, '12:00', tz), tz);
        const now = new Date();
        const scheduleRows = await this.db
            .select({
            scheduleId: schema_1.lectureSchedules.id,
            dayOfWeek: schema_1.lectureSchedules.dayOfWeek,
            startTime: schema_1.lectureSchedules.startTime,
            endTime: schema_1.lectureSchedules.endTime,
            scheduleStatus: schema_1.lectureSchedules.status,
            teacherId: schema_1.lectureSchedules.teacherId,
            teacherName: schema_1.users.fullName,
            employeeId: schema_1.teachers.employeeId,
            subjectName: schema_1.subjects.name,
            gradeName: schema_1.grades.name,
            sectionName: schema_1.sections.name,
            classroomName: schema_1.classrooms.name,
            attendanceId: schema_1.lectureAttendance.id,
            actualStart: schema_1.lectureAttendance.actualStart,
            actualEnd: schema_1.lectureAttendance.actualEnd,
            attendanceStatus: schema_1.lectureAttendance.status,
            lateMinutes: schema_1.lectureAttendance.lateMinutes,
            earlyLeaveMinutes: schema_1.lectureAttendance.earlyLeaveMinutes,
            gpsVerified: schema_1.lectureAttendance.gpsVerified,
            qrVerified: schema_1.lectureAttendance.qrVerified,
            substituteTeacherId: schema_1.lectureAttendance.substituteTeacherId,
        })
            .from(schema_1.lectureSchedules)
            .innerJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.id, schema_1.lectureSchedules.teacherId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureSchedules.subjectId))
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.lectureSchedules.gradeId))
            .innerJoin(schema_1.sections, (0, drizzle_orm_1.eq)(schema_1.sections.id, schema_1.lectureSchedules.sectionId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureSchedules.classroomId))
            .leftJoin(schema_1.lectureAttendance, (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.scheduleId, schema_1.lectureSchedules.id), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.lectureDate, date)))
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.dayOfWeek, day), (0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, 'ACTIVE'), (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, 'CANCELLED'))))
            .orderBy(schema_1.lectureSchedules.startTime);
        const rows = scheduleRows.map((row) => {
            const scheduledStart = (0, time_1.zonedDateTime)(date, row.startTime, tz);
            const scheduledEnd = (0, time_1.zonedDateTime)(date, row.endTime, tz);
            let status = row.attendanceStatus ?? 'SCHEDULED';
            if (row.scheduleStatus === 'CANCELLED')
                status = 'CANCELLED';
            else if (!row.actualStart) {
                const deadline = (0, time_1.addMinutes)(scheduledStart, settings.missingSignInThresholdMinutes);
                if (now > deadline)
                    status = 'MISSED';
                else if (now >= scheduledStart)
                    status = 'PENDING_REVIEW';
                else
                    status = 'SCHEDULED';
            }
            else if (row.actualStart && !row.actualEnd) {
                status = row.attendanceStatus ?? 'ON_TIME';
            }
            return {
                ...row,
                scheduledStart,
                scheduledEnd,
                status,
                missingSignIn: !row.actualStart && now > (0, time_1.addMinutes)(scheduledStart, settings.missingSignInThresholdMinutes),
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
    async teacherToday(authUser) {
        if (!authUser.teacherId)
            throw (0, http_error_1.forbidden)('No teacher profile linked to this account');
        const settings = await this.settings.get();
        const tz = settings.timezone;
        const now = new Date();
        const date = (0, time_1.localDateString)(now, tz);
        const day = (0, time_1.localDayOfWeek)(now, tz);
        const substituteIds = new Set((await this.db
            .select({ scheduleId: schema_1.substituteAssignments.scheduleId })
            .from(schema_1.substituteAssignments)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.substituteAssignments.substituteTeacherId, authUser.teacherId), (0, drizzle_orm_1.eq)(schema_1.substituteAssignments.lectureDate, date)))).map((s) => s.scheduleId));
        const ownerFilter = substituteIds.size
            ? (0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.teacherId, authUser.teacherId), (0, drizzle_orm_1.inArray)(schema_1.lectureSchedules.id, Array.from(substituteIds)))
            : (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.teacherId, authUser.teacherId);
        const rows = await this.db
            .select({
            scheduleId: schema_1.lectureSchedules.id,
            teacherId: schema_1.lectureSchedules.teacherId,
            subjectId: schema_1.lectureSchedules.subjectId,
            subjectName: schema_1.subjects.name,
            gradeName: schema_1.grades.name,
            sectionName: schema_1.sections.name,
            classroomId: schema_1.lectureSchedules.classroomId,
            classroomName: schema_1.classrooms.name,
            dayOfWeek: schema_1.lectureSchedules.dayOfWeek,
            startTime: schema_1.lectureSchedules.startTime,
            endTime: schema_1.lectureSchedules.endTime,
            scheduleStatus: schema_1.lectureSchedules.status,
            attendanceId: schema_1.lectureAttendance.id,
            actualStart: schema_1.lectureAttendance.actualStart,
            actualEnd: schema_1.lectureAttendance.actualEnd,
            attendanceStatus: schema_1.lectureAttendance.status,
            lateMinutes: schema_1.lectureAttendance.lateMinutes,
            gpsVerified: schema_1.lectureAttendance.gpsVerified,
            qrVerified: schema_1.lectureAttendance.qrVerified,
        })
            .from(schema_1.lectureSchedules)
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.lectureSchedules.subjectId))
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.lectureSchedules.gradeId))
            .innerJoin(schema_1.sections, (0, drizzle_orm_1.eq)(schema_1.sections.id, schema_1.lectureSchedules.sectionId))
            .innerJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.id, schema_1.lectureSchedules.classroomId))
            .leftJoin(schema_1.lectureAttendance, (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.scheduleId, schema_1.lectureSchedules.id), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.lectureDate, date)))
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.dayOfWeek, day), (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, 'ACTIVE'), ownerFilter))
            .orderBy(schema_1.lectureSchedules.startTime);
        const myRows = rows;
        const nowMs = now.getTime();
        const lectures = myRows.map((row) => {
            const scheduledStart = (0, time_1.zonedDateTime)(date, row.startTime, tz);
            const scheduledEnd = (0, time_1.zonedDateTime)(date, row.endTime, tz);
            let state = row.attendanceStatus ?? 'SCHEDULED';
            if (!row.actualStart) {
                if (nowMs > (0, time_1.addMinutes)(scheduledStart, settings.missingSignInThresholdMinutes).getTime()) {
                    state = 'MISSED';
                }
                else if (nowMs >= (0, time_1.addMinutes)(scheduledStart, -settings.earlySignInWindowMinutes).getTime() && nowMs <= (0, time_1.addMinutes)(scheduledStart, settings.missingSignInThresholdMinutes).getTime()) {
                    state = 'READY';
                }
                else if (nowMs > scheduledEnd.getTime()) {
                    state = 'MISSED';
                }
                else {
                    state = 'UPCOMING';
                }
            }
            else if (!row.actualEnd)
                state = row.attendanceStatus ?? 'IN_PROGRESS';
            else
                state = 'COMPLETED';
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
    jobDates(now, tz, days) {
        const dates = [];
        for (let i = days - 1; i >= 0; i--) {
            dates.push((0, time_1.localDateString)(new Date(now.getTime() - i * 24 * 60 * 60 * 1000), tz));
        }
        return [...new Set(dates)];
    }
    dateDayOfWeek(date, tz) {
        return (0, time_1.localDayOfWeek)((0, time_1.zonedDateTime)(date, '12:00', tz), tz);
    }
    async processMissedLectures(now = new Date()) {
        const settings = await this.settings.get();
        const tz = settings.timezone;
        const dates = this.jobDates(now, tz, 2);
        let marked = 0;
        for (const date of dates) {
            const day = this.dateDayOfWeek(date, tz);
            const schedules = await this.db
                .select()
                .from(schema_1.lectureSchedules)
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.dayOfWeek, day), (0, drizzle_orm_1.eq)(schema_1.lectureSchedules.status, 'ACTIVE')));
            for (const schedule of schedules) {
                try {
                    const start = (0, time_1.zonedDateTime)(date, schedule.startTime, tz);
                    const deadline = (0, time_1.addMinutes)(start, settings.missingSignInThresholdMinutes);
                    if (now <= deadline)
                        continue;
                    const existing = await this.existingAttendance(schedule.id, schedule.teacherId, date);
                    if (existing?.actualStart)
                        continue;
                    if (existing && (existing.status === 'MISSED' || existing.status === 'PENDING_REVIEW')) {
                        continue;
                    }
                    const attendanceId = existing?.id ?? (0, ids_1.newId)();
                    if (existing) {
                        await this.db
                            .update(schema_1.lectureAttendance)
                            .set({ status: 'MISSED' })
                            .where((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.id, existing.id));
                    }
                    else {
                        await this.db.insert(schema_1.lectureAttendance).values({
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
                            scheduledEnd: (0, time_1.zonedDateTime)(date, schedule.endTime, tz),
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
                }
                catch (err) {
                    console.error('Failed to process missed lecture', schedule.id, err instanceof Error ? err.message : err);
                }
            }
        }
        return { marked, dates };
    }
    async processMissingSignOuts(now = new Date()) {
        const settings = await this.settings.get();
        const tz = settings.timezone;
        const dates = this.jobDates(now, tz, 2);
        let marked = 0;
        for (const date of dates) {
            const rows = await this.db
                .select()
                .from(schema_1.lectureAttendance)
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.lectureDate, date), (0, drizzle_orm_1.isNull)(schema_1.lectureAttendance.actualEnd), (0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.status, 'ON_TIME'), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.status, 'LATE'), (0, drizzle_orm_1.eq)(schema_1.lectureAttendance.status, 'COMPLETED'))));
            for (const row of rows) {
                try {
                    if (!row.actualStart || now <= row.scheduledEnd)
                        continue;
                    const [result] = (await this.db
                        .update(schema_1.lectureAttendance)
                        .set({ status: 'MISSING_SIGN_OUT' })
                        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.id, row.id), (0, drizzle_orm_1.isNull)(schema_1.lectureAttendance.actualEnd))));
                    if (!result?.affectedRows)
                        continue;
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
                }
                catch (err) {
                    console.error('Failed to process missing sign-out', row.id, err instanceof Error ? err.message : err);
                }
            }
        }
        return { marked, dates };
    }
}
exports.AttendanceService = AttendanceService;
//# sourceMappingURL=attendance.service.js.map