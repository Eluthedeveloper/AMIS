import { and, count, desc, eq, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import { campuses, classrooms, gpsVerificationRecords } from '../../database/schema';
import { haversineDistanceMeters } from '../../common/utils/geo';
import { SettingsService } from '../settings/settings.service';
import { newId, pageMeta, paginate } from '../../common/utils/ids';

export interface LocationInput {
  latitude: number;
  longitude: number;
  accuracy: number;
  classroomId?: string;
}

export interface LocationResult {
  verified: boolean;
  skipped: boolean;
  status: 'VERIFIED' | 'FAILED' | 'SKIPPED';
  distanceMeters: number;
  allowedRadiusMeters: number;
  accuracyMeters: number;
  suspicious: boolean;
  message: string;
}export class GeolocationService {
  constructor(
    private readonly db: Database,
    private readonly settings: SettingsService,
  ) {}

  usesGps(policy: string): boolean {
    return policy === 'SCHOOL_GPS' || policy === 'CLASSROOM_GPS' || policy === 'SCHOOL_GPS_AND_QR';
  }

  /**
   * Picks the active campus a school-level punch belongs to. Campuses whose
   * radius contains the point win; otherwise the closest campus is returned so
   * the rejection message names a real location.
   */
  private async findCampusForPoint(latitude: number, longitude: number) {
    const rows = await this.db
      .select()
      .from(campuses)
      .where(eq(campuses.isActive, true));

    const candidates = rows
      .map((campus) => {
        const lat = Number(campus.latitude);
        const lon = Number(campus.longitude);
        return {
          campus,
          distanceMeters: haversineDistanceMeters(latitude, longitude, lat, lon),
        };
      })
      .filter(({ distanceMeters }) => Number.isFinite(distanceMeters));

    const inRange = candidates.filter(
      ({ campus, distanceMeters }) => distanceMeters <= campus.radiusMeters,
    );
    const candidatesToSort = inRange.length ? inRange : candidates;
    candidatesToSort.sort((a, b) => a.distanceMeters - b.distanceMeters);
    return candidatesToSort[0] ?? null;
  }

  async verify(input: LocationInput): Promise<LocationResult> {
    const settings = await this.settings.get();
    const policy = settings.verificationPolicy;
    const requiresGps = this.usesGps(policy) || settings.requireGps;

    if (!requiresGps) {
      return {
        verified: false,
        skipped: true,
        status: 'SKIPPED',
        distanceMeters: 0,
        allowedRadiusMeters: 0,
        accuracyMeters: input.accuracy,
        suspicious: false,
        message: 'GPS verification is not required by the current policy',
      };
    }

    const validInput =
      Number.isFinite(input.latitude) &&
      Number.isFinite(input.longitude) &&
      Number.isFinite(input.accuracy) &&
      input.accuracy > 0 &&
      Math.abs(input.latitude) <= 90 &&
      Math.abs(input.longitude) <= 180;
    if (!validInput) {
      return {
        verified: false,
        skipped: false,
        status: 'FAILED',
        distanceMeters: 0,
        allowedRadiusMeters: settings.geofenceRadiusMeters,
        accuracyMeters: input.accuracy,
        suspicious: true,
        message: 'Invalid location data received. Enable precise location and try again.',
      };
    }

    let centerLat = Number(settings.latitude);
    let centerLon = Number(settings.longitude);
    let radius = settings.geofenceRadiusMeters;
    let accuracyThreshold = settings.gpsAccuracyThresholdMeters;
    let locationLabel = settings.schoolName;

    let room: typeof classrooms.$inferSelect | undefined;
    if (input.classroomId) {
      [room] = await this.db
        .select()
        .from(classrooms)
        .where(eq(classrooms.id, input.classroomId))
        .limit(1);
    }

    if (policy === 'CLASSROOM_GPS') {
      if (input.classroomId) {
        const roomLat = Number(room?.latitude ?? NaN);
        const roomLon = Number(room?.longitude ?? NaN);
        if (
          !room ||
          !Number.isFinite(roomLat) ||
          !Number.isFinite(roomLon) ||
          roomLat === 0 ||
          roomLon === 0
        ) {
          return {
            verified: false,
            skipped: false,
            status: 'FAILED',
            distanceMeters: 0,
            allowedRadiusMeters: 0,
            accuracyMeters: input.accuracy,
            suspicious: false,
            message: 'Classroom location is not configured. Contact an administrator.',
          };
        }
        centerLat = roomLat;
        centerLon = roomLon;
        radius = room.radiusMeters ?? radius;
        locationLabel = room.name;
      } else {
        // School-level punch with no classroom context: use campus/school center.
        const match = await this.findCampusForPoint(input.latitude, input.longitude);
        if (match) {
          centerLat = Number(match.campus.latitude);
          centerLon = Number(match.campus.longitude);
          radius = match.campus.radiusMeters;
          accuracyThreshold = match.campus.gpsAccuracyThresholdMeters;
          locationLabel = match.campus.name;
        }
      }
    } else if (room?.campusId) {
      const [campus] = await this.db
        .select()
        .from(campuses)
        .where(eq(campuses.id, room.campusId))
        .limit(1);
      if (campus) {
        centerLat = Number(campus.latitude);
        centerLon = Number(campus.longitude);
        radius = campus.radiusMeters;
        accuracyThreshold = campus.gpsAccuracyThresholdMeters;
        locationLabel = campus.name;
      }
    } else {
      // No classroom context (e.g. staff punches): fall back to the nearest
      // active campus before using the legacy single school location.
      const match = await this.findCampusForPoint(input.latitude, input.longitude);
      if (match) {
        centerLat = Number(match.campus.latitude);
        centerLon = Number(match.campus.longitude);
        radius = match.campus.radiusMeters;
        accuracyThreshold = match.campus.gpsAccuracyThresholdMeters;
        locationLabel = match.campus.name;
      }
    }

    if (input.accuracy > accuracyThreshold) {
      return {
        verified: false,
        skipped: false,
        status: 'FAILED',
        distanceMeters: 0,
        allowedRadiusMeters: radius,
        accuracyMeters: input.accuracy,
        suspicious: false,
        message: `GPS accuracy is insufficient (${Math.round(input.accuracy)}m). Move to an open area and retry.`,
      };
    }

    const distanceMeters = haversineDistanceMeters(
      input.latitude,
      input.longitude,
      centerLat,
      centerLon,
    );
    const verified = distanceMeters <= radius;
    const suspicious = distanceMeters > radius * 3 || input.accuracy < 1;

    return {
      verified,
      skipped: false,
      status: verified ? 'VERIFIED' : 'FAILED',
      distanceMeters: Math.round(distanceMeters * 100) / 100,
      allowedRadiusMeters: radius,
      accuracyMeters: input.accuracy,
      suspicious,
      message: verified
        ? `Location verified. You are ${Math.round(distanceMeters)}m from ${locationLabel}.`
        : `You are outside the allowed attendance area (${Math.round(distanceMeters)}m away, limit ${radius}m).`,
    };
  }

  async record(input: {
    attendanceId?: string;
    teacherId: string;
    scheduleId?: string;
    latitude: number;
    longitude: number;
    accuracy: number;
    distanceMeters: number;
    status: 'VERIFIED' | 'FAILED' | 'SKIPPED';
    reason?: string;
    suspicious: boolean;
    ipAddress?: string;
  }) {
    await this.db.insert(gpsVerificationRecords).values({
      id: newId(),
      attendanceId: input.attendanceId,
      teacherId: input.teacherId,
      scheduleId: input.scheduleId,
      latitude: String(input.latitude),
      longitude: String(input.longitude),
      accuracyMeters: String(input.accuracy),
      distanceMeters: String(input.distanceMeters),
      status: input.status,
      reason: input.reason,
      suspicious: input.suspicious,
      ipAddress: input.ipAddress?.slice(0, 64),
    });
  }

  async list(query: {
    page?: number;
    pageSize?: number;
    teacherId?: string;
    status?: string;
  }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);
    const conditions: SQL[] = [];
    if (query.teacherId) conditions.push(eq(gpsVerificationRecords.teacherId, query.teacherId));
    if (query.status) conditions.push(eq(gpsVerificationRecords.status, query.status as never));
    const where = conditions.length ? and(...conditions) : undefined;

    const items = await this.db
      .select()
      .from(gpsVerificationRecords)
      .where(where)
      .orderBy(desc(gpsVerificationRecords.createdAt))
      .limit(limit)
      .offset(offset);
    const [total] = await this.db
      .select({ value: count() })
      .from(gpsVerificationRecords)
      .where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }
}
