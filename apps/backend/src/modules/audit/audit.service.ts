import { and, count, desc, eq, like, or } from 'drizzle-orm';
import { Database } from '../../database/db';
import { auditLogs, users } from '../../database/schema';
import { newId, pageMeta, paginate } from '../../common/utils/ids';

export interface AuditEntry {
  userId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  details?: unknown;
  ipAddress?: string;
  userAgent?: string;
}export class AuditService {
  constructor(private readonly db: Database) {}

  async log(entry: AuditEntry): Promise<void> {
    await this.db.insert(auditLogs).values({
      id: newId(),
      userId: entry.userId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      details: entry.details ? JSON.stringify(entry.details) : null,
      ipAddress: entry.ipAddress?.slice(0, 64),
      userAgent: entry.userAgent?.slice(0, 500),
    });
  }

  async list(query: { page?: number; pageSize?: number; search?: string; userId?: string }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);

    const filters = [] as ReturnType<typeof eq>[];
    if (query.userId) filters.push(eq(auditLogs.userId, query.userId));

    const search = query.search
      ? or(like(auditLogs.action, `%${query.search}%`), like(auditLogs.entity, `%${query.search}%`))
      : undefined;

    const where = filters.length && search ? and(...filters, search) : filters[0] ?? search;

    const rows = await this.db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entity: auditLogs.entity,
        entityId: auditLogs.entityId,
        details: auditLogs.details,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
        userId: auditLogs.userId,
        userName: users.fullName,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.userId))
      .where(where)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)
      .offset(offset);

    const [total] = await this.db.select({ value: count() }).from(auditLogs).where(where);
    return { items: rows, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }
}
