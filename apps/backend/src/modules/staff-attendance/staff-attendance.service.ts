import { and, count, desc, eq, gte, isNull, lte } from 'drizzle-orm';
import { createHash, randomBytes } from 'crypto';
import { Database } from '../../database/db';
import { staffAttendance, staffAttendanceEvents, staffProfiles, staffQrTokens, staffSchedules, users } from '../../database/schema';
import { AuthUser } from '../../common/types/auth.types';
import { badRequest, conflict, forbidden, notFound } from '../../common/http-error';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import { localDateString, localDayOfWeek, localTimeMinutes, timeToMinutes } from '../../common/utils/time';
import { SettingsService } from '../settings/settings.service';
import { GeolocationService } from '../geolocation/geolocation.service';

interface PunchDto { latitude?: number; longitude?: number; accuracy?: number; qrToken?: string; }
interface Meta { ip?: string }
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const QR_TTL_SECONDS = 120;

// Staff punch windows (school-local time). Morning check-in runs 06:00-07:30
// and afternoon check-out runs 16:00-18:00. Override via env for other shifts.
const DEFAULT_CHECK_IN_FROM = '06:00';
const DEFAULT_CHECK_IN_UNTIL = '07:30';
const DEFAULT_CHECK_OUT_FROM = '16:00';
const DEFAULT_CHECK_OUT_UNTIL = '18:00';
const checkInFrom = () => (process.env.STAFF_CHECK_IN_FROM ?? DEFAULT_CHECK_IN_FROM).trim();
const checkInUntil = () => (process.env.STAFF_CHECK_IN_UNTIL ?? DEFAULT_CHECK_IN_UNTIL).trim();
const checkOutFrom = () => (process.env.STAFF_CHECK_OUT_FROM ?? DEFAULT_CHECK_OUT_FROM).trim();
const checkOutUntil = () => (process.env.STAFF_CHECK_OUT_UNTIL ?? DEFAULT_CHECK_OUT_UNTIL).trim();

function to12Hour(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`;
}

export class StaffAttendanceService {
  constructor(
    private readonly db: Database,
    private readonly settings: SettingsService,
    private readonly geo: GeolocationService,
  ) {}

  private async myStaff(auth: AuthUser) {
    if (auth.role !== 'STAFF') throw forbidden('Staff account required');
    const [row] = await this.db.select().from(staffProfiles).where(eq(staffProfiles.userId, auth.userId)).limit(1);
    if (!row) throw notFound('Staff profile not found');
    if (row.status !== 'ACTIVE') throw forbidden('Staff profile is not active');
    return row;
  }

  private async verifyLocation(dto: PunchDto, policy: string, requireGps: boolean, requireQr: boolean, actorId: string) {
    const usesGps = this.geo.usesGps(policy) || requireGps;
    const needsQr = policy === 'SCHOOL_GPS_AND_QR' || policy === 'CLASSROOM_QR' || requireQr;

    let gpsVerified = false;
    let geoResult: Awaited<ReturnType<GeolocationService['verify']>> | null = null;
    if (usesGps) {
      if (dto.latitude == null || dto.longitude == null || dto.accuracy == null) {
        throw badRequest('Location is required for attendance. Enable GPS and try again.');
      }
      // Staff attendance is not classroom-bound; use school geofence.
      geoResult = await this.geo.verify({ latitude: dto.latitude, longitude: dto.longitude, accuracy: dto.accuracy });
      gpsVerified = geoResult.verified;
      if (!geoResult.verified) {
        throw badRequest(geoResult.message);
      }
    }

    let qrVerified = false;
    if (needsQr) {
      if (!dto.qrToken) throw badRequest('QR code is required for this attendance action.');
      const normalized = dto.qrToken.startsWith('BVA-STAFF:') ? dto.qrToken.slice(10) : dto.qrToken.startsWith('BVA:') ? dto.qrToken.slice(4) : dto.qrToken;
      const [token] = await this.db.select().from(staffQrTokens).where(eq(staffQrTokens.tokenHash, sha256(normalized))).limit(1);
      if (!token) throw badRequest('Invalid QR token');
      if (token.usedAt) throw conflict('QR token has already been used');
      if (token.expiresAt.getTime() < Date.now()) throw badRequest('QR token has expired');
      const used = await this.db.update(staffQrTokens).set({ usedAt: new Date(), usedBy: actorId }).where(and(eq(staffQrTokens.id, token.id), isNull(staffQrTokens.usedAt)));
      if (!used[0].affectedRows) throw conflict('QR token has already been used');
      qrVerified = true;
    }

    return { geoResult, gpsVerified, qrVerified };
  }

  async generateQr(actorId: string) {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);
    await this.db.insert(staffQrTokens).values({ id: newId(), tokenHash: sha256(token), expiresAt, createdBy: actorId });
    return { token, payload: `BVA-STAFF:${token}`, expiresAt, ttlSeconds: QR_TTL_SECONDS };
  }

  async getSchedule(staffId: string) {
    const [row] = await this.db.select().from(staffSchedules).where(eq(staffSchedules.staffId, staffId)).limit(1);
    return row ?? null;
  }

  async upsertSchedule(staffId: string, dto: { startTime: string; endTime: string; workDays?: number[] }, actorId?: string) {
    const [staff] = await this.db.select({ id: staffProfiles.id }).from(staffProfiles).where(eq(staffProfiles.id, staffId)).limit(1);
    if (!staff) throw notFound('Staff member not found');
    if (timeToMinutes(dto.startTime) >= timeToMinutes(dto.endTime)) {
      throw badRequest('Start time must be before end time');
    }
    const days = Array.from(new Set(dto.workDays && dto.workDays.length ? dto.workDays : [1, 2, 3, 4, 5])).sort((a, b) => a - b);
    const workDays = days.join(',');

    const [existing] = await this.db.select().from(staffSchedules).where(eq(staffSchedules.staffId, staffId)).limit(1);
    if (existing) {
      await this.db.update(staffSchedules).set({ startTime: dto.startTime, endTime: dto.endTime, workDays }).where(eq(staffSchedules.id, existing.id));
    } else {
      await this.db.insert(staffSchedules).values({ id: newId(), staffId, startTime: dto.startTime, endTime: dto.endTime, workDays, createdBy: actorId });
    }
    return this.getSchedule(staffId);
  }

  async mySchedule(auth: AuthUser) {
    const staff = await this.myStaff(auth);
    const settings = await this.settings.get();
    const dayOfWeek = localDayOfWeek(new Date(), settings.timezone);
    const [row] = await this.db.select().from(staffSchedules).where(eq(staffSchedules.staffId, staff.id)).limit(1);
    if (!row) return { schedule: null, dayOfWeek, isWorkDay: true };
    const workDays = row.workDays.split(',').map(Number);
    return { schedule: row, dayOfWeek, isWorkDay: workDays.includes(dayOfWeek) };
  }

  async checkIn(auth: AuthUser, dto: PunchDto, _meta: Meta) {
    const staff = await this.myStaff(auth);
    const settings = await this.settings.get();
    const now = new Date();
    const date = localDateString(now, settings.timezone);
    const [existing] = await this.db.select().from(staffAttendance).where(and(eq(staffAttendance.staffId, staff.id), eq(staffAttendance.attendanceDate, date))).limit(1);
    if (existing?.checkInAt) throw conflict('You have already checked in today.');
    const minutes = localTimeMinutes(now, settings.timezone);
    if (minutes < timeToMinutes(checkInFrom())) {
      throw badRequest(`Check-in opens at ${to12Hour(checkInFrom())}.`);
    }
    if (minutes > timeToMinutes(checkInUntil())) {
      throw badRequest(`Check-in is only allowed until ${to12Hour(checkInUntil())}.`);
    }

    const { geoResult, gpsVerified, qrVerified } = await this.verifyLocation(dto, settings.verificationPolicy, settings.requireGps, settings.requireQr, auth.userId);
    const id = existing?.id ?? newId();
    if (existing) {
      await this.db.update(staffAttendance).set({ checkInAt: now, status: 'CHECKED_IN', gpsVerified, qrVerified, checkInLatitude: dto.latitude != null ? String(dto.latitude) : null, checkInLongitude: dto.longitude != null ? String(dto.longitude) : null, checkInAccuracy: dto.accuracy != null ? String(dto.accuracy) : null, checkInDistanceMeters: geoResult ? String(geoResult.distanceMeters) : null }).where(eq(staffAttendance.id, existing.id));
    } else {
      await this.db.insert(staffAttendance).values({ id, staffId: staff.id, attendanceDate: date, checkInAt: now, status: 'CHECKED_IN', gpsVerified, qrVerified, checkInLatitude: dto.latitude != null ? String(dto.latitude) : null, checkInLongitude: dto.longitude != null ? String(dto.longitude) : null, checkInAccuracy: dto.accuracy != null ? String(dto.accuracy) : null, checkInDistanceMeters: geoResult ? String(geoResult.distanceMeters) : null });
    }
    await this.db.insert(staffAttendanceEvents).values({ id: newId(), attendanceId: id, eventType: 'CHECK_IN', actorId: auth.userId, metadata: JSON.stringify({ gpsVerified, qrVerified }) });
    return this.getMineByDate(auth, date);
  }

  async checkOut(auth: AuthUser, dto: PunchDto, _meta: Meta) {
    const staff = await this.myStaff(auth);
    const settings = await this.settings.get();
    const now = new Date();
    const date = localDateString(now, settings.timezone);
    const [existing] = await this.db.select().from(staffAttendance).where(and(eq(staffAttendance.staffId, staff.id), eq(staffAttendance.attendanceDate, date))).limit(1);
    if (!existing?.checkInAt) throw badRequest('You must check in before checking out.');
    if (existing.checkOutAt) throw conflict('You have already checked out today.');
    const minutes = localTimeMinutes(now, settings.timezone);
    if (minutes < timeToMinutes(checkOutFrom())) {
      throw badRequest(`Check-out opens at ${to12Hour(checkOutFrom())}.`);
    }
    if (minutes > timeToMinutes(checkOutUntil())) {
      throw badRequest(`Check-out closes at ${to12Hour(checkOutUntil())}.`);
    }

    const { geoResult, gpsVerified, qrVerified } = await this.verifyLocation(dto, settings.verificationPolicy, settings.requireGps, settings.requireQr, auth.userId);
    await this.db.update(staffAttendance).set({ checkOutAt: now, status: 'CHECKED_OUT', gpsVerified: existing.gpsVerified || gpsVerified, qrVerified: existing.qrVerified || qrVerified, checkOutLatitude: dto.latitude != null ? String(dto.latitude) : null, checkOutLongitude: dto.longitude != null ? String(dto.longitude) : null, checkOutDistanceMeters: geoResult ? String(geoResult.distanceMeters) : null }).where(eq(staffAttendance.id, existing.id));
    await this.db.insert(staffAttendanceEvents).values({ id: newId(), attendanceId: existing.id, eventType: 'CHECK_OUT', actorId: auth.userId, metadata: JSON.stringify({ gpsVerified, qrVerified }) });
    return this.getMineByDate(auth, date);
  }

  async getMineByDate(auth: AuthUser, dateStr?: string) {
    const staff = await this.myStaff(auth);
    const settings = await this.settings.get();
    const date = (dateStr ?? localDateString(new Date(), settings.timezone)).slice(0, 10);
    const [row] = await this.db.select().from(staffAttendance).where(and(eq(staffAttendance.staffId, staff.id), eq(staffAttendance.attendanceDate, date))).limit(1);
    return row ?? { staffId: staff.id, attendanceDate: date, checkInAt: null, checkOutAt: null, status: null, gpsVerified: false, qrVerified: false };
  }

  async myHistory(auth: AuthUser, query: { dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }) {
    const staff = await this.myStaff(auth);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);
    const conds = [eq(staffAttendance.staffId, staff.id)];
    if (query.dateFrom) conds.push(gte(staffAttendance.attendanceDate, query.dateFrom.slice(0, 10)));
    if (query.dateTo) conds.push(lte(staffAttendance.attendanceDate, query.dateTo.slice(0, 10)));
    const where = and(...conds);
    const items = await this.db.select().from(staffAttendance).where(where).orderBy(desc(staffAttendance.attendanceDate)).limit(limit).offset(offset);
    const [total] = await this.db.select({ value: count() }).from(staffAttendance).where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async adminHistory(query: { dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const { limit, offset } = paginate(page, pageSize);
    const conds = [] as any[];
    if (query.dateFrom) conds.push(gte(staffAttendance.attendanceDate, query.dateFrom.slice(0, 10)));
    if (query.dateTo) conds.push(lte(staffAttendance.attendanceDate, query.dateTo.slice(0, 10)));
    const where = conds.length ? and(...conds) : undefined;
    const items = await this.db
      .select({ id: staffAttendance.id, staffId: staffAttendance.staffId, staffName: users.fullName, employeeId: staffProfiles.employeeId, attendanceDate: staffAttendance.attendanceDate, checkInAt: staffAttendance.checkInAt, checkOutAt: staffAttendance.checkOutAt, status: staffAttendance.status, gpsVerified: staffAttendance.gpsVerified, qrVerified: staffAttendance.qrVerified })
      .from(staffAttendance)
      .innerJoin(staffProfiles, eq(staffProfiles.id, staffAttendance.staffId))
      .innerJoin(users, eq(users.id, staffProfiles.userId))
      .where(where)
      .orderBy(desc(staffAttendance.attendanceDate), desc(staffAttendance.checkInAt))
      .limit(limit)
      .offset(offset);
    const [total] = await this.db.select({ value: count() }).from(staffAttendance).where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }
}
