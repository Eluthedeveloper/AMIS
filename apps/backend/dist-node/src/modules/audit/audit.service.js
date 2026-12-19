"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
class AuditService {
    db;
    constructor(db) {
        this.db = db;
    }
    async log(entry) {
        await this.db.insert(schema_1.auditLogs).values({
            id: (0, ids_1.newId)(),
            userId: entry.userId ?? null,
            action: entry.action,
            entity: entry.entity,
            entityId: entry.entityId,
            details: entry.details ? JSON.stringify(entry.details) : null,
            ipAddress: entry.ipAddress?.slice(0, 64),
            userAgent: entry.userAgent?.slice(0, 500),
        });
    }
    async list(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const filters = [];
        if (query.userId)
            filters.push((0, drizzle_orm_1.eq)(schema_1.auditLogs.userId, query.userId));
        const search = query.search
            ? (0, drizzle_orm_1.or)((0, drizzle_orm_1.like)(schema_1.auditLogs.action, `%${query.search}%`), (0, drizzle_orm_1.like)(schema_1.auditLogs.entity, `%${query.search}%`))
            : undefined;
        const where = filters.length && search ? (0, drizzle_orm_1.and)(...filters, search) : filters[0] ?? search;
        const rows = await this.db
            .select({
            id: schema_1.auditLogs.id,
            action: schema_1.auditLogs.action,
            entity: schema_1.auditLogs.entity,
            entityId: schema_1.auditLogs.entityId,
            details: schema_1.auditLogs.details,
            ipAddress: schema_1.auditLogs.ipAddress,
            createdAt: schema_1.auditLogs.createdAt,
            userId: schema_1.auditLogs.userId,
            userName: schema_1.users.fullName,
        })
            .from(schema_1.auditLogs)
            .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.auditLogs.userId))
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.auditLogs.createdAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.auditLogs).where(where);
        return { items: rows, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
}
exports.AuditService = AuditService;
//# sourceMappingURL=audit.service.js.map