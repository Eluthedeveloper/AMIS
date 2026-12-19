"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CampusesService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const http_error_1 = require("../../common/http-error");
class CampusesService {
    db;
    constructor(db) {
        this.db = db;
    }
    async list() {
        const rows = await this.db
            .select({
            id: schema_1.campuses.id,
            name: schema_1.campuses.name,
            code: schema_1.campuses.code,
            address: schema_1.campuses.address,
            latitude: schema_1.campuses.latitude,
            longitude: schema_1.campuses.longitude,
            radiusMeters: schema_1.campuses.radiusMeters,
            gpsAccuracyThresholdMeters: schema_1.campuses.gpsAccuracyThresholdMeters,
            isActive: schema_1.campuses.isActive,
            createdAt: schema_1.campuses.createdAt,
            updatedAt: schema_1.campuses.updatedAt,
            classroomCount: (0, drizzle_orm_1.count)(schema_1.classrooms.id),
        })
            .from(schema_1.campuses)
            .leftJoin(schema_1.classrooms, (0, drizzle_orm_1.eq)(schema_1.classrooms.campusId, schema_1.campuses.id))
            .groupBy(schema_1.campuses.id)
            .orderBy((0, drizzle_orm_1.asc)(schema_1.campuses.name));
        return rows.map((row) => ({ ...row, classroomCount: Number(row.classroomCount) }));
    }
    async get(id) {
        const [row] = await this.db.select().from(schema_1.campuses).where((0, drizzle_orm_1.eq)(schema_1.campuses.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Campus not found');
        return row;
    }
    async create(dto) {
        const [dup] = await this.db
            .select({ id: schema_1.campuses.id })
            .from(schema_1.campuses)
            .where((0, drizzle_orm_1.eq)(schema_1.campuses.code, dto.code))
            .limit(1);
        if (dup)
            throw (0, http_error_1.conflict)('Campus code already exists');
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.campuses).values({
            id,
            name: dto.name,
            code: dto.code,
            address: dto.address,
            latitude: String(dto.latitude),
            longitude: String(dto.longitude),
            radiusMeters: dto.radiusMeters,
            gpsAccuracyThresholdMeters: dto.gpsAccuracyThresholdMeters,
            isActive: dto.isActive ?? true,
        });
        return this.get(id);
    }
    async update(id, dto) {
        await this.get(id);
        await this.db
            .update(schema_1.campuses)
            .set({
            name: dto.name,
            code: dto.code,
            address: dto.address,
            latitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
            longitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
            radiusMeters: dto.radiusMeters,
            gpsAccuracyThresholdMeters: dto.gpsAccuracyThresholdMeters,
            isActive: dto.isActive,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.campuses.id, id));
        return this.get(id);
    }
    async remove(id) {
        await this.get(id);
        await this.db.delete(schema_1.campuses).where((0, drizzle_orm_1.eq)(schema_1.campuses.id, id));
        return { message: 'Campus deleted' };
    }
}
exports.CampusesService = CampusesService;
//# sourceMappingURL=campuses.service.js.map