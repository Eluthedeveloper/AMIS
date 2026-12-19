import { and, count, desc, eq, isNull, like, or, SQL } from 'drizzle-orm';
import * as argon2 from 'argon2';
import { Database } from '../../database/db';
import { authSessions, users } from '../../database/schema';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import { CreateUserDto, UpdateUserDto } from './users.dto';
import { badRequest, conflict, notFound } from '../../common/http-error';
export class UsersService {
  constructor(private readonly db: Database) {}

  async list(query: {
    page?: number;
    pageSize?: number;
    search?: string;
    role?: string;
    status?: string;
  }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);

    const conditions: SQL[] = [];
    if (query.search) {
      conditions.push(
        or(
          like(users.fullName, `%${query.search}%`),
          like(users.email, `%${query.search}%`),
        ) as SQL,
      );
    }
    if (query.role) conditions.push(eq(users.role, query.role as never));
    if (query.status) conditions.push(eq(users.status, query.status as never));
    const where = conditions.length ? and(...conditions) : undefined;

    const items = await this.db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        status: users.status,
        phone: users.phone,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    const [total] = await this.db
      .select({ value: count() })
      .from(users)
      .where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async getById(id: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        status: users.status,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!user) throw notFound('User not found');
    return user;
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.toLowerCase();
    const [existing] = await this.db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing) throw conflict('A user with this email already exists');
    const passwordHash = await argon2.hash(dto.password);
    const id = newId();
    await this.db.insert(users).values({
      id,
      email,
      fullName: dto.fullName,
      passwordHash,
      role: dto.role,
      phone: dto.phone,
      mustChangePassword: true,
    });
    return this.getById(id);
  }

  /** Prevents removing the final usable super-admin from the system. */
  private async assertNotLastSuperAdmin(id: string) {
    const [target] = await this.db
      .select({ role: users.role, status: users.status })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!target || target.role !== 'SUPER_ADMIN' || target.status !== 'ACTIVE') return;
    const [row] = await this.db
      .select({ value: count() })
      .from(users)
      .where(and(eq(users.role, 'SUPER_ADMIN'), eq(users.status, 'ACTIVE')));
    if (Number(row?.value ?? 0) <= 1) {
      throw badRequest('Cannot remove or demote the last active super administrator');
    }
  }

  private async revokeSessions(userId: string) {
    await this.db
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.getById(id);
    const demoting =
      (dto.role !== undefined && dto.role !== 'SUPER_ADMIN') ||
      (dto.status !== undefined && dto.status !== 'ACTIVE');
    if (demoting) await this.assertNotLastSuperAdmin(id);
    const patch: Partial<typeof users.$inferInsert> = {};
    if (dto.fullName !== undefined) patch.fullName = dto.fullName;
    if (dto.phone !== undefined) patch.phone = dto.phone;
    if (dto.role !== undefined) patch.role = dto.role;
    if (dto.status !== undefined) patch.status = dto.status;
    if (dto.password) {
      patch.passwordHash = await argon2.hash(dto.password);
      patch.mustChangePassword = true;
    }
    if (Object.keys(patch).length === 0) throw badRequest('No fields to update');
    await this.db.update(users).set(patch).where(eq(users.id, id));
    if (dto.password || demoting) await this.revokeSessions(id);
    return this.getById(id);
  }

  async setStatus(id: string, status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED') {
    await this.getById(id);
    await this.db.update(users).set({ status }).where(eq(users.id, id));
    return this.getById(id);
  }

  async remove(id: string) {
    await this.getById(id);
    await this.assertNotLastSuperAdmin(id);
    await this.db.update(users).set({ status: 'INACTIVE' }).where(eq(users.id, id));
    await this.revokeSessions(id);
    return { message: 'User deactivated' };
  }
}
