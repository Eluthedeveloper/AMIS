"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QrService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const crypto_1 = require("crypto");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const http_error_1 = require("../../common/http-error");
const QR_TTL_SECONDS = 120;
const sha256 = (v) => (0, crypto_1.createHash)('sha256').update(v).digest('hex');
class QrService {
    db;
    constructor(db) {
        this.db = db;
    }
    async generate(classroomId, scheduleId, actorId) {
        const [classroom] = await this.db
            .select()
            .from(schema_1.classrooms)
            .where((0, drizzle_orm_1.eq)(schema_1.classrooms.id, classroomId))
            .limit(1);
        if (!classroom)
            throw (0, http_error_1.notFound)('Classroom not found');
        const [schedule] = await this.db
            .select()
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.id, scheduleId))
            .limit(1);
        if (!schedule)
            throw (0, http_error_1.notFound)('Schedule not found');
        if (schedule.classroomId !== classroomId) {
            throw (0, http_error_1.badRequest)('Schedule is not assigned to this classroom');
        }
        if (!classroom.qrEnabled) {
            throw (0, http_error_1.badRequest)('QR verification is not enabled for this classroom');
        }
        const token = (0, crypto_1.randomBytes)(32).toString('hex');
        const expiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);
        await this.db.insert(schema_1.qrTokens).values({
            id: (0, ids_1.newId)(),
            classroomId,
            scheduleId,
            tokenHash: sha256(token),
            expiresAt,
            createdBy: actorId,
        });
        return {
            token,
            payload: `BVA:${token}`,
            classroomId,
            classroomName: classroom.name,
            scheduleId,
            expiresAt,
            ttlSeconds: QR_TTL_SECONDS,
        };
    }
    async validate(token, scheduleId) {
        const normalized = token.startsWith('BVA:') ? token.slice(4) : token;
        const [row] = await this.db
            .select()
            .from(schema_1.qrTokens)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.qrTokens.tokenHash, sha256(normalized)), (0, drizzle_orm_1.eq)(schema_1.qrTokens.scheduleId, scheduleId)))
            .limit(1);
        if (!row)
            return { valid: false, message: 'Invalid QR token for this lecture' };
        if (row.usedAt)
            return { valid: false, message: 'QR token has already been used' };
        if (row.expiresAt.getTime() < Date.now())
            return { valid: false, message: 'QR token has expired' };
        return { valid: true, classroomId: row.classroomId, expiresAt: row.expiresAt };
    }
    async consume(token, scheduleId, actorId, executor = this.db) {
        const normalized = token.startsWith('BVA:') ? token.slice(4) : token;
        const [row] = await executor
            .select()
            .from(schema_1.qrTokens)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.qrTokens.tokenHash, sha256(normalized)), (0, drizzle_orm_1.eq)(schema_1.qrTokens.scheduleId, scheduleId)))
            .limit(1);
        if (!row)
            throw (0, http_error_1.badRequest)('Invalid QR token for this lecture');
        if (row.usedAt)
            throw (0, http_error_1.conflict)('QR token has already been used');
        if (row.expiresAt.getTime() < Date.now())
            throw (0, http_error_1.badRequest)('QR token has expired');
        const result = (await executor
            .update(schema_1.qrTokens)
            .set({ usedAt: new Date(), usedBy: actorId })
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.qrTokens.id, row.id), (0, drizzle_orm_1.isNull)(schema_1.qrTokens.usedAt))));
        if (!result[0]?.affectedRows) {
            throw (0, http_error_1.conflict)('QR token has already been used');
        }
        return row.classroomId;
    }
}
exports.QrService = QrService;
//# sourceMappingURL=qr.service.js.map