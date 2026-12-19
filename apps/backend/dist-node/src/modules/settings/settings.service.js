"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SettingsService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const SETTINGS_ID = 'singleton';
class SettingsService {
    db;
    constructor(db) {
        this.db = db;
    }
    async get() {
        const [row] = await this.db
            .select()
            .from(schema_1.schoolSettings)
            .where((0, drizzle_orm_1.eq)(schema_1.schoolSettings.id, SETTINGS_ID))
            .limit(1);
        if (row)
            return row;
        await this.db.insert(schema_1.schoolSettings).values({ id: SETTINGS_ID }).onDuplicateKeyUpdate({ set: { id: SETTINGS_ID } });
        const [created] = await this.db
            .select()
            .from(schema_1.schoolSettings)
            .where((0, drizzle_orm_1.eq)(schema_1.schoolSettings.id, SETTINGS_ID))
            .limit(1);
        return created;
    }
    async update(dto) {
        await this.get();
        if (Object.keys(dto).length > 0) {
            await this.db
                .update(schema_1.schoolSettings)
                .set({
                ...dto,
                latitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
                longitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
            })
                .where((0, drizzle_orm_1.eq)(schema_1.schoolSettings.id, SETTINGS_ID));
        }
        return this.get();
    }
    async getSchoolLocation() {
        const s = await this.get();
        return {
            schoolName: s.schoolName,
            address: s.address,
            latitude: Number(s.latitude),
            longitude: Number(s.longitude),
            geofenceRadiusMeters: s.geofenceRadiusMeters,
            gpsAccuracyThresholdMeters: s.gpsAccuracyThresholdMeters,
            verificationPolicy: s.verificationPolicy,
        };
    }
}
exports.SettingsService = SettingsService;
//# sourceMappingURL=settings.service.js.map