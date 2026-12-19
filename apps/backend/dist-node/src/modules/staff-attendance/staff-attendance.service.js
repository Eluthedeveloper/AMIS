"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StaffAttendanceService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const crypto_1 = require("crypto");
const schema_1 = require("../../database/schema");
const http_error_1 = require("../../common/http-error");
const ids_1 = require("../../common/utils/ids");
const time_1 = require("../../common/utils/time");
const sha256 = (v) => (0, crypto_1.createHash)('sha256').update(v).digest('hex');
const QR_TTL_SECONDS = 120;
const DEFAULT_CHECK_IN_FROM = '06:00';
const DEFAULT_CHECK_IN_UNTIL = '07:30';
const DEFAULT_CHECK_OUT_FROM = '16:00';
const DEFAULT_CHECK_OUT_UNTIL = '18:00';
const checkInFrom = () => (process.env.STAFF_CHECK_IN_FROM ?? DEFAULT_CHECK_IN_FROM).trim();
const checkInUntil = () => (process.env.STAFF_CHECK_IN_UNTIL ?? DEFAULT_CHECK_IN_UNTIL).trim();
const checkOutFrom = () => (process.env.STAFF_CHECK_OUT_FROM ?? DEFAULT_CHECK_OUT_FROM).trim();
const checkOutUntil = () => (process.env.STAFF_CHECK_OUT_UNTIL ?? DEFAULT_CHECK_OUT_UNTIL).trim();
function to12Hour(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`;
}
class StaffAttendanceService {
    db;
    settings;
    geo;
    constructor(db, settings, geo) {
        this.db = db;
        this.settings = settings;
        this.geo = geo;
    }
    async myStaff(auth) {
        if (auth.role !== 'STAFF')
            throw (0, http_error_1.forbidden)('Staff account required');
        const [row] = await this.db.select().from(schema_1.staffProfiles).where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.userId, auth.userId)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Staff profile not found');
        if (row.status !== 'ACTIVE')
            throw (0, http_error_1.forbidden)('Staff profile is not active');
        return row;
    }
    async verifyLocation(dto, policy, requireGps, requireQr, actorId) {
        const usesGps = this.geo.usesGps(policy) || requireGps;
        const needsQr = policy === 'SCHOOL_GPS_AND_QR' || policy === 'CLASSROOM_QR' || requireQr;
        let gpsVerified = false;
        let geoResult = null;
        if (usesGps) {
            if (dto.latitude == null || dto.longitude == null || dto.accuracy == null) {
                throw (0, http_error_1.badRequest)('Location is required for attendance. Enable GPS and try again.');
            }
            geoResult = await this.geo.verify({ latitude: dto.latitude, longitude: dto.longitude, accuracy: dto.accuracy });
            gpsVerified = geoResult.verified;
            if (!geoResult.verified) {
                throw (0, http_error_1.badRequest)(geoResult.message);
            }
        }
        let qrVerified = false;
        if (needsQr) {
            if (!dto.qrToken)
                throw (0, http_error_1.badRequest)('QR code is required for this attendance action.');
            const normalized = dto.qrToken.startsWith('BVA-STAFF:') ? dto.qrToken.slice(10) : dto.qrToken.startsWith('BVA:') ? dto.qrToken.slice(4) : dto.qrToken;
            const [token] = await this.db.select().from(schema_1.staffQrTokens).where((0, drizzle_orm_1.eq)(schema_1.staffQrTokens.tokenHash, sha256(normalized))).limit(1);
            if (!token)
                throw (0, http_error_1.badRequest)('Invalid QR token');
            if (token.usedAt)
                throw (0, http_error_1.conflict)('QR token has already been used');
            if (token.expiresAt.getTime() < Date.now())
                throw (0, http_error_1.badRequest)('QR token has expired');
            const used = await this.db.update(schema_1.staffQrTokens).set({ usedAt: new Date(), usedBy: actorId }).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.staffQrTokens.id, token.id), (0, drizzle_orm_1.isNull)(schema_1.staffQrTokens.usedAt)));
            if (!used[0].affectedRows)
                throw (0, http_error_1.conflict)('QR token has already been used');
            qrVerified = true;
        }
        return { geoResult, gpsVerified, qrVerified };
    }
    async generateQr(actorId) {
        const token = (0, crypto_1.randomBytes)(32).toString('hex');
        const expiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);
        await this.db.insert(schema_1.staffQrTokens).values({ id: (0, ids_1.newId)(), tokenHash: sha256(token), expiresAt, createdBy: actorId });
        return { token, payload: `BVA-STAFF:${token}`, expiresAt, ttlSeconds: QR_TTL_SECONDS };
    }
    async getSchedule(staffId) {
        const [row] = await this.db.select().from(schema_1.staffSchedules).where((0, drizzle_orm_1.eq)(schema_1.staffSchedules.staffId, staffId)).limit(1);
        return row ?? null;
    }
    async upsertSchedule(staffId, dto, actorId) {
        const [staff] = await this.db.select({ id: schema_1.staffProfiles.id }).from(schema_1.staffProfiles).where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.id, staffId)).limit(1);
        if (!staff)
            throw (0, http_error_1.notFound)('Staff member not found');
        if ((0, time_1.timeToMinutes)(dto.startTime) >= (0, time_1.timeToMinutes)(dto.endTime)) {
            throw (0, http_error_1.badRequest)('Start time must be before end time');
        }
        const days = Array.from(new Set(dto.workDays && dto.workDays.length ? dto.workDays : [1, 2, 3, 4, 5])).sort((a, b) => a - b);
        const workDays = days.join(',');
        const [existing] = await this.db.select().from(schema_1.staffSchedules).where((0, drizzle_orm_1.eq)(schema_1.staffSchedules.staffId, staffId)).limit(1);
        if (existing) {
            await this.db.update(schema_1.staffSchedules).set({ startTime: dto.startTime, endTime: dto.endTime, workDays }).where((0, drizzle_orm_1.eq)(schema_1.staffSchedules.id, existing.id));
        }
        else {
            await this.db.insert(schema_1.staffSchedules).values({ id: (0, ids_1.newId)(), staffId, startTime: dto.startTime, endTime: dto.endTime, workDays, createdBy: actorId });
        }
        return this.getSchedule(staffId);
    }
    async mySchedule(auth) {
        const staff = await this.myStaff(auth);
        const settings = await this.settings.get();
        const dayOfWeek = (0, time_1.localDayOfWeek)(new Date(), settings.timezone);
        const [row] = await this.db.select().from(schema_1.staffSchedules).where((0, drizzle_orm_1.eq)(schema_1.staffSchedules.staffId, staff.id)).limit(1);
        if (!row)
            return { schedule: null, dayOfWeek, isWorkDay: true };
        const workDays = row.workDays.split(',').map(Number);
        return { schedule: row, dayOfWeek, isWorkDay: workDays.includes(dayOfWeek) };
    }
    async checkIn(auth, dto, _meta) {
        const staff = await this.myStaff(auth);
        const settings = await this.settings.get();
        const now = new Date();
        const date = (0, time_1.localDateString)(now, settings.timezone);
        const [existing] = await this.db.select().from(schema_1.staffAttendance).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.staffAttendance.staffId, staff.id), (0, drizzle_orm_1.eq)(schema_1.staffAttendance.attendanceDate, date))).limit(1);
        if (existing?.checkInAt)
            throw (0, http_error_1.conflict)('You have already checked in today.');
        const minutes = (0, time_1.localTimeMinutes)(now, settings.timezone);
        if (minutes < (0, time_1.timeToMinutes)(checkInFrom())) {
            throw (0, http_error_1.badRequest)(`Check-in opens at ${to12Hour(checkInFrom())}.`);
        }
        if (minutes > (0, time_1.timeToMinutes)(checkInUntil())) {
            throw (0, http_error_1.badRequest)(`Check-in is only allowed until ${to12Hour(checkInUntil())}.`);
        }
        const { geoResult, gpsVerified, qrVerified } = await this.verifyLocation(dto, settings.verificationPolicy, settings.requireGps, settings.requireQr, auth.userId);
        const id = existing?.id ?? (0, ids_1.newId)();
        if (existing) {
            await this.db.update(schema_1.staffAttendance).set({ checkInAt: now, status: 'CHECKED_IN', gpsVerified, qrVerified, checkInLatitude: dto.latitude != null ? String(dto.latitude) : null, checkInLongitude: dto.longitude != null ? String(dto.longitude) : null, checkInAccuracy: dto.accuracy != null ? String(dto.accuracy) : null, checkInDistanceMeters: geoResult ? String(geoResult.distanceMeters) : null }).where((0, drizzle_orm_1.eq)(schema_1.staffAttendance.id, existing.id));
        }
        else {
            await this.db.insert(schema_1.staffAttendance).values({ id, staffId: staff.id, attendanceDate: date, checkInAt: now, status: 'CHECKED_IN', gpsVerified, qrVerified, checkInLatitude: dto.latitude != null ? String(dto.latitude) : null, checkInLongitude: dto.longitude != null ? String(dto.longitude) : null, checkInAccuracy: dto.accuracy != null ? String(dto.accuracy) : null, checkInDistanceMeters: geoResult ? String(geoResult.distanceMeters) : null });
        }
        await this.db.insert(schema_1.staffAttendanceEvents).values({ id: (0, ids_1.newId)(), attendanceId: id, eventType: 'CHECK_IN', actorId: auth.userId, metadata: JSON.stringify({ gpsVerified, qrVerified }) });
        return this.getMineByDate(auth, date);
    }
    async checkOut(auth, dto, _meta) {
        const staff = await this.myStaff(auth);
        const settings = await this.settings.get();
        const now = new Date();
        const date = (0, time_1.localDateString)(now, settings.timezone);
        const [existing] = await this.db.select().from(schema_1.staffAttendance).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.staffAttendance.staffId, staff.id), (0, drizzle_orm_1.eq)(schema_1.staffAttendance.attendanceDate, date))).limit(1);
        if (!existing?.checkInAt)
            throw (0, http_error_1.badRequest)('You must check in before checking out.');
        if (existing.checkOutAt)
            throw (0, http_error_1.conflict)('You have already checked out today.');
        const minutes = (0, time_1.localTimeMinutes)(now, settings.timezone);
        if (minutes < (0, time_1.timeToMinutes)(checkOutFrom())) {
            throw (0, http_error_1.badRequest)(`Check-out opens at ${to12Hour(checkOutFrom())}.`);
        }
        if (minutes > (0, time_1.timeToMinutes)(checkOutUntil())) {
            throw (0, http_error_1.badRequest)(`Check-out closes at ${to12Hour(checkOutUntil())}.`);
        }
        const { geoResult, gpsVerified, qrVerified } = await this.verifyLocation(dto, settings.verificationPolicy, settings.requireGps, settings.requireQr, auth.userId);
        await this.db.update(schema_1.staffAttendance).set({ checkOutAt: now, status: 'CHECKED_OUT', gpsVerified: existing.gpsVerified || gpsVerified, qrVerified: existing.qrVerified || qrVerified, checkOutLatitude: dto.latitude != null ? String(dto.latitude) : null, checkOutLongitude: dto.longitude != null ? String(dto.longitude) : null, checkOutDistanceMeters: geoResult ? String(geoResult.distanceMeters) : null }).where((0, drizzle_orm_1.eq)(schema_1.staffAttendance.id, existing.id));
        await this.db.insert(schema_1.staffAttendanceEvents).values({ id: (0, ids_1.newId)(), attendanceId: existing.id, eventType: 'CHECK_OUT', actorId: auth.userId, metadata: JSON.stringify({ gpsVerified, qrVerified }) });
        return this.getMineByDate(auth, date);
    }
    async getMineByDate(auth, dateStr) {
        const staff = await this.myStaff(auth);
        const settings = await this.settings.get();
        const date = (dateStr ?? (0, time_1.localDateString)(new Date(), settings.timezone)).slice(0, 10);
        const [row] = await this.db.select().from(schema_1.staffAttendance).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.staffAttendance.staffId, staff.id), (0, drizzle_orm_1.eq)(schema_1.staffAttendance.attendanceDate, date))).limit(1);
        return row ?? { staffId: staff.id, attendanceDate: date, checkInAt: null, checkOutAt: null, status: null, gpsVerified: false, qrVerified: false };
    }
    async myHistory(auth, query) {
        const staff = await this.myStaff(auth);
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conds = [(0, drizzle_orm_1.eq)(schema_1.staffAttendance.staffId, staff.id)];
        if (query.dateFrom)
            conds.push((0, drizzle_orm_1.gte)(schema_1.staffAttendance.attendanceDate, query.dateFrom.slice(0, 10)));
        if (query.dateTo)
            conds.push((0, drizzle_orm_1.lte)(schema_1.staffAttendance.attendanceDate, query.dateTo.slice(0, 10)));
        const where = (0, drizzle_orm_1.and)(...conds);
        const items = await this.db.select().from(schema_1.staffAttendance).where(where).orderBy((0, drizzle_orm_1.desc)(schema_1.staffAttendance.attendanceDate)).limit(limit).offset(offset);
        const [total] = await this.db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.staffAttendance).where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async adminHistory(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 50;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conds = [];
        if (query.dateFrom)
            conds.push((0, drizzle_orm_1.gte)(schema_1.staffAttendance.attendanceDate, query.dateFrom.slice(0, 10)));
        if (query.dateTo)
            conds.push((0, drizzle_orm_1.lte)(schema_1.staffAttendance.attendanceDate, query.dateTo.slice(0, 10)));
        const where = conds.length ? (0, drizzle_orm_1.and)(...conds) : undefined;
        const items = await this.db
            .select({ id: schema_1.staffAttendance.id, staffId: schema_1.staffAttendance.staffId, staffName: schema_1.users.fullName, employeeId: schema_1.staffProfiles.employeeId, attendanceDate: schema_1.staffAttendance.attendanceDate, checkInAt: schema_1.staffAttendance.checkInAt, checkOutAt: schema_1.staffAttendance.checkOutAt, status: schema_1.staffAttendance.status, gpsVerified: schema_1.staffAttendance.gpsVerified, qrVerified: schema_1.staffAttendance.qrVerified })
            .from(schema_1.staffAttendance)
            .innerJoin(schema_1.staffProfiles, (0, drizzle_orm_1.eq)(schema_1.staffProfiles.id, schema_1.staffAttendance.staffId))
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.staffProfiles.userId))
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.staffAttendance.attendanceDate), (0, drizzle_orm_1.desc)(schema_1.staffAttendance.checkInAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.staffAttendance).where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
}
exports.StaffAttendanceService = StaffAttendanceService;
//# sourceMappingURL=staff-attendance.service.js.map