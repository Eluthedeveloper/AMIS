import * as argon2 from 'argon2';
import { and, count, desc, eq, like, or, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import { departments, staffProfiles, users } from '../../database/schema';
import { CreateStaffDto, UpdateStaffDto } from './staff.dto';
import { conflict, notFound } from '../../common/http-error';
import { newId, pageMeta, paginate } from '../../common/utils/ids';

export class StaffService {
  constructor(private readonly db: Database) {}

  private baseSelect() {
    return this.db.select({ id: staffProfiles.id, userId: staffProfiles.userId, employeeId: staffProfiles.employeeId, fullName: users.fullName, email: users.email, phone: staffProfiles.phone, position: staffProfiles.position, status: staffProfiles.status, departmentId: staffProfiles.departmentId, departmentName: departments.name, createdAt: staffProfiles.createdAt }).from(staffProfiles).innerJoin(users, eq(users.id, staffProfiles.userId)).leftJoin(departments, eq(departments.id, staffProfiles.departmentId));
  }

  async list(query: { page?: number; pageSize?: number; search?: string }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { limit, offset } = paginate(page, pageSize);
    const conditions: SQL[] = [];
    if (query.search) conditions.push(or(like(users.fullName, `%${query.search}%`), like(users.email, `%${query.search}%`), like(staffProfiles.employeeId, `%${query.search}%`)) as SQL);
    const where = conditions.length ? and(...conditions) : undefined;
    const items = await this.baseSelect().where(where).orderBy(desc(staffProfiles.createdAt)).limit(limit).offset(offset);
    const [total] = await this.db.select({ value: count() }).from(staffProfiles).innerJoin(users, eq(users.id, staffProfiles.userId)).where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async create(dto: CreateStaffDto) {
    const email = dto.email.toLowerCase();
    const [exists] = await this.db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (exists) throw conflict('A user with this email already exists');
    const employeeId = dto.employeeId?.trim() || `BVA-S-${Date.now()}`;
    const [employeeExists] = await this.db.select({ id: staffProfiles.id }).from(staffProfiles).where(eq(staffProfiles.employeeId, employeeId)).limit(1);
    if (employeeExists) throw conflict('Employee ID already exists');
    const userId = newId();
    const passwordHash = await argon2.hash(dto.password || 'ChangeMe123!');
    await this.db.insert(users).values({ id: userId, email, passwordHash, fullName: dto.fullName, role: 'STAFF', status: 'ACTIVE', phone: dto.phone ?? null, mustChangePassword: true });
    const staffId = newId();
    await this.db.insert(staffProfiles).values({ id: staffId, userId, employeeId, departmentId: dto.departmentId || null, phone: dto.phone || null, position: dto.position || null, status: 'ACTIVE' });
    const [created] = await this.baseSelect().where(eq(staffProfiles.id, staffId)).limit(1);
    return created;
  }

  async update(id: string, dto: UpdateStaffDto) {
    const [profile] = await this.db.select().from(staffProfiles).where(eq(staffProfiles.id, id)).limit(1);
    if (!profile) throw notFound('Staff member not found');

    const userPatch: Partial<typeof users.$inferInsert> = {};
    if (dto.fullName !== undefined) userPatch.fullName = dto.fullName;
    if (dto.phone !== undefined) userPatch.phone = dto.phone;
    if (Object.keys(userPatch).length) {
      await this.db.update(users).set(userPatch).where(eq(users.id, profile.userId));
    }

    const staffPatch: Partial<typeof staffProfiles.$inferInsert> = {};
    if (dto.departmentId !== undefined) staffPatch.departmentId = dto.departmentId;
    if (dto.phone !== undefined) staffPatch.phone = dto.phone;
    if (dto.position !== undefined) staffPatch.position = dto.position;
    if (dto.status !== undefined) {
      staffPatch.status = dto.status as (typeof staffProfiles.$inferInsert)['status'];
    }
    if (Object.keys(staffPatch).length) {
      await this.db.update(staffProfiles).set(staffPatch).where(eq(staffProfiles.id, id));
    }

    const [updated] = await this.baseSelect().where(eq(staffProfiles.id, id)).limit(1);
    return updated;
  }

  async remove(id: string) {
    const [profile] = await this.db.select().from(staffProfiles).where(eq(staffProfiles.id, id)).limit(1);
    if (!profile) throw notFound('Staff member not found');
    await this.db.delete(users).where(eq(users.id, profile.userId));
    return { success: true };
  }
}
