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
    async checkIn(auth, dto, _meta) {
        const staff = await this.myStaff(auth);
        const settings = await this.settings.get();
        const date = (0, time_1.localDateString)(new Date(), settings.timezone);
        const [existing] = await this.db.select().from(schema_1.staffAttendance).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.staffAttendance.staffId, staff.id), (0, drizzle_orm_1.eq)(schema_1.staffAttendance.attendanceDate, date))).limit(1);
        if (existing?.checkInAt)
            throw (0, http_error_1.conflict)('You have already checked in today.');
        const { geoResult, gpsVerified, qrVerified } = await this.verifyLocation(dto, settings.verificationPolicy, settings.requireGps, settings.requireQr, auth.userId);
        const now = new Date();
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
        const date = (0, time_1.localDateString)(new Date(), settings.timezone);
        const [existing] = await this.db.select().from(schema_1.staffAttendance).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.staffAttendance.staffId, staff.id), (0, drizzle_orm_1.eq)(schema_1.staffAttendance.attendanceDate, date))).limit(1);
        if (!existing?.checkInAt)
            throw (0, http_error_1.badRequest)('You must check in before checking out.');
        if (existing.checkOutAt)
            throw (0, http_error_1.conflict)('You have already checked out today.');
        const { geoResult, gpsVerified, qrVerified } = await this.verifyLocation(dto, settings.verificationPolicy, settings.requireGps, settings.requireQr, auth.userId);
        const now = new Date();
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