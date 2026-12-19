"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeolocationService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const geo_1 = require("../../common/utils/geo");
const ids_1 = require("../../common/utils/ids");
class GeolocationService {
    db;
    settings;
    constructor(db, settings) {
        this.db = db;
        this.settings = settings;
    }
    usesGps(policy) {
        return policy === 'SCHOOL_GPS' || policy === 'CLASSROOM_GPS' || policy === 'SCHOOL_GPS_AND_QR';
    }
    async findCampusForPoint(latitude, longitude) {
        const rows = await this.db
            .select()
            .from(schema_1.campuses)
            .where((0, drizzle_orm_1.eq)(schema_1.campuses.isActive, true));
        const candidates = rows
            .map((campus) => {
            const lat = Number(campus.latitude);
            const lon = Number(campus.longitude);
            return {
                campus,
                distanceMeters: (0, geo_1.haversineDistanceMeters)(latitude, longitude, lat, lon),
            };
        })
            .filter(({ distanceMeters }) => Number.isFinite(distanceMeters));
        const inRange = candidates.filter(({ campus, distanceMeters }) => distanceMeters <= campus.radiusMeters);
        const candidatesToSort = inRange.length ? inRange : candidates;
        candidatesToSort.sort((a, b) => a.distanceMeters - b.distanceMeters);
        return candidatesToSort[0] ?? null;
    }
    async verify(input) {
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
        const validInput = Number.isFinite(input.latitude) &&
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
        let room;
        if (input.classroomId) {
            [room] = await this.db
                .select()
                .from(schema_1.classrooms)
                .where((0, drizzle_orm_1.eq)(schema_1.classrooms.id, input.classroomId))
                .limit(1);
        }
        if (policy === 'CLASSROOM_GPS') {
            if (input.classroomId) {
                const roomLat = Number(room?.latitude ?? NaN);
                const roomLon = Number(room?.longitude ?? NaN);
                if (!room ||
                    !Number.isFinite(roomLat) ||
                    !Number.isFinite(roomLon) ||
                    roomLat === 0 ||
                    roomLon === 0) {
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
            }
            else {
                const match = await this.findCampusForPoint(input.latitude, input.longitude);
                if (match) {
                    centerLat = Number(match.campus.latitude);
                    centerLon = Number(match.campus.longitude);
                    radius = match.campus.radiusMeters;
                    accuracyThreshold = match.campus.gpsAccuracyThresholdMeters;
                    locationLabel = match.campus.name;
                }
            }
        }
        else if (room?.campusId) {
            const [campus] = await this.db
                .select()
                .from(schema_1.campuses)
                .where((0, drizzle_orm_1.eq)(schema_1.campuses.id, room.campusId))
                .limit(1);
            if (campus) {
                centerLat = Number(campus.latitude);
                centerLon = Number(campus.longitude);
                radius = campus.radiusMeters;
                accuracyThreshold = campus.gpsAccuracyThresholdMeters;
                locationLabel = campus.name;
            }
        }
        else {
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
        const distanceMeters = (0, geo_1.haversineDistanceMeters)(input.latitude, input.longitude, centerLat, centerLon);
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
    async record(input) {
        await this.db.insert(schema_1.gpsVerificationRecords).values({
            id: (0, ids_1.newId)(),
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
    async list(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conditions = [];
        if (query.teacherId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.gpsVerificationRecords.teacherId, query.teacherId));
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.gpsVerificationRecords.status, query.status));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const items = await this.db
            .select()
            .from(schema_1.gpsVerificationRecords)
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.gpsVerificationRecords.createdAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.gpsVerificationRecords)
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
}
exports.GeolocationService = GeolocationService;
//# sourceMappingURL=geolocation.service.js.map