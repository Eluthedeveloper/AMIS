import { and, count, desc, eq, inArray, like, or, SQL } from 'drizzle-orm';
import * as argon2 from 'argon2';
import { Database } from '../../database/db';
import {
  departments,
  lectureAttendance,
  lectureSchedules,
  subjects,
  teacherSubjectAssignments,
  teachers,
  users,
} from '../../database/schema';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import { CreateTeacherDto, UpdateTeacherDto } from './teachers.dto';
import { badRequest, conflict, notFound } from '../../common/http-error';export class TeachersService {
  constructor(private readonly db: Database) {}

  private baseSelect() {
    return this.db
      .select({
        id: teachers.id,
        userId: teachers.userId,
        employeeId: teachers.employeeId,
        fullName: users.fullName,
        email: users.email,
        phone: teachers.phone,
        status: teachers.status,
        profileImageUrl: teachers.profileImageUrl,
        hireDate: teachers.hireDate,
        createdAt: teachers.createdAt,
        departmentId: teachers.departmentId,
        departmentName: departments.name,
      })
      .from(teachers)
      .innerJoin(users, eq(users.id, teachers.userId))
      .leftJoin(departments, eq(departments.id, teachers.departmentId));
  }

  async list(query: {
    page?: number;
    pageSize?: number;
    search?: string;
    departmentId?: string;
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
          like(teachers.employeeId, `%${query.search}%`),
        ) as SQL,
      );
    }
    if (query.departmentId) conditions.push(eq(teachers.departmentId, query.departmentId));
    if (query.status) conditions.push(eq(teachers.status, query.status as never));
    const where = conditions.length ? and(...conditions) : undefined;

    const items = await this.baseSelect()
      .where(where)
      .orderBy(desc(teachers.createdAt))
      .limit(limit)
      .offset(offset);

    const [total] = await this.db
      .select({ value: count() })
      .from(teachers)
      .innerJoin(users, eq(users.id, teachers.userId))
      .where(where);

    return { items, meta: pageMeta(Number(total?.value ?? 0), page, pageSize) };
  }

  async getById(id: string) {
    const [row] = await this.baseSelect().where(eq(teachers.id, id)).limit(1);
    if (!row) throw notFound('Teacher not found');
    const assigned = await this.db
      .select({ id: subjects.id, name: subjects.name, code: subjects.code })
      .from(teacherSubjectAssignments)
      .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
      .where(eq(teacherSubjectAssignments.teacherId, id));
    return { ...row, subjects: assigned };
  }

  async getByUserId(userId: string) {
    const [row] = await this.baseSelect().where(eq(teachers.userId, userId)).limit(1);
    if (!row) throw notFound('Teacher profile not found for this account');
    return this.getById(row.id);
  }

  private async nextEmployeeId(): Promise<string> {
    for (let attempt = 0; attempt < 50; attempt++) {
      const rows = await this.db.select({ id: teachers.id }).from(teachers);
      const candidate = `BVA-T-${String(rows.length + 1 + attempt).padStart(4, '0')}`;
      const [exists] = await this.db
        .select({ id: teachers.id })
        .from(teachers)
        .where(eq(teachers.employeeId, candidate))
        .limit(1);
      if (!exists) return candidate;
    }
    return `BVA-T-${Date.now()}`;
  }

  async create(dto: CreateTeacherDto) {
    const email = dto.email.toLowerCase();
    const [existingUser] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingUser) throw conflict('A user with this email already exists');

    const employeeId = dto.employeeId?.trim() || (await this.nextEmployeeId());
    const [existingEmployee] = await this.db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.employeeId, employeeId))
      .limit(1);
    if (existingEmployee) throw conflict('Employee ID already in use');

    const passwordHash = await argon2.hash(dto.password);
    const userId = newId();
    const teacherId = newId();

    await this.db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        email,
        fullName: dto.fullName,
        passwordHash,
        role: 'TEACHER',
        phone: dto.phone,
        mustChangePassword: true,
      });
      await tx.insert(teachers).values({
        id: teacherId,
        userId,
        employeeId,
        departmentId: dto.departmentId,
        phone: dto.phone,
        hireDate: dto.hireDate ? new Date(dto.hireDate) : undefined,
      });
      if (dto.subjectIds?.length) {
        await tx.insert(teacherSubjectAssignments).values(
          dto.subjectIds.map((subjectId) => ({
            id: newId(),
            teacherId,
            subjectId,
          })),
        );
      }
    });

    return this.getById(teacherId);
  }

  async update(id: string, dto: UpdateTeacherDto) {
    const current = await this.getById(id);

    if (dto.employeeId && dto.employeeId !== current.employeeId) {
      const [dup] = await this.db
        .select({ id: teachers.id })
        .from(teachers)
        .where(eq(teachers.employeeId, dto.employeeId))
        .limit(1);
      if (dup) throw conflict('Employee ID already in use');
    }

    await this.db.transaction(async (tx) => {
      const userPatch: Partial<typeof users.$inferInsert> = {};
      if (dto.fullName !== undefined) userPatch.fullName = dto.fullName;
      if (dto.phone !== undefined) userPatch.phone = dto.phone;
      if (dto.status !== undefined) userPatch.status = dto.status;
      if (dto.password) {
        userPatch.passwordHash = await argon2.hash(dto.password);
        userPatch.mustChangePassword = true;
      }
      if (Object.keys(userPatch).length) {
        await tx.update(users).set(userPatch).where(eq(users.id, current.userId));
      }

      const teacherPatch: Partial<typeof teachers.$inferInsert> = {};
      if (dto.employeeId !== undefined) teacherPatch.employeeId = dto.employeeId;
      if (dto.departmentId !== undefined) teacherPatch.departmentId = dto.departmentId;
      if (dto.phone !== undefined) teacherPatch.phone = dto.phone;
      if (dto.status !== undefined) teacherPatch.status = dto.status;
      if (dto.hireDate !== undefined) teacherPatch.hireDate = new Date(dto.hireDate);
      if (Object.keys(teacherPatch).length) {
        await tx.update(teachers).set(teacherPatch).where(eq(teachers.id, id));
      }

      if (dto.subjectIds) {
        await tx
          .delete(teacherSubjectAssignments)
          .where(eq(teacherSubjectAssignments.teacherId, id));
        if (dto.subjectIds.length) {
          await tx.insert(teacherSubjectAssignments).values(
            dto.subjectIds.map((subjectId) => ({ id: newId(), teacherId: id, subjectId })),
          );
        }
      }
    });

    return this.getById(id);
  }

  async assignSubjects(id: string, subjectIds: string[]) {
    await this.getById(id);
    await this.db.transaction(async (tx) => {
      await tx.delete(teacherSubjectAssignments).where(eq(teacherSubjectAssignments.teacherId, id));
      if (subjectIds.length) {
        await tx.insert(teacherSubjectAssignments).values(
          subjectIds.map((subjectId) => ({ id: newId(), teacherId: id, subjectId })),
        );
      }
    });
    return this.getById(id);
  }

  async setStatus(id: string, status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED') {
    const current = await this.getById(id);
    await this.db.transaction(async (tx) => {
      await tx.update(teachers).set({ status }).where(eq(teachers.id, id));
      await tx.update(users).set({ status }).where(eq(users.id, current.userId));
    });
    return this.getById(id);
  }

  async remove(id: string) {
    if (!id) throw badRequest('Teacher id required');
    const current = await this.getById(id);
    const ownedSchedules = await this.db
      .select({ id: lectureSchedules.id })
      .from(lectureSchedules)
      .where(eq(lectureSchedules.teacherId, id));
    const scheduleIds = ownedSchedules.map((row) => row.id);

    await this.db.transaction(async (tx) => {
      if (scheduleIds.length) {
        await tx.delete(lectureAttendance).where(inArray(lectureAttendance.scheduleId, scheduleIds));
      }
      await tx.delete(lectureAttendance).where(eq(lectureAttendance.teacherId, id));
      await tx.delete(lectureSchedules).where(eq(lectureSchedules.teacherId, id));
      await tx.delete(teacherSubjectAssignments).where(eq(teacherSubjectAssignments.teacherId, id));
      await tx.delete(teachers).where(eq(teachers.id, id));
      await tx.delete(users).where(eq(users.id, current.userId));
    });

    return { message: 'Teacher deleted' };
  }

  async getTeacherSubjects(teacherId: string) {
    return this.db
      .select({ id: subjects.id, name: subjects.name, code: subjects.code })
      .from(teacherSubjectAssignments)
      .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
      .where(eq(teacherSubjectAssignments.teacherId, teacherId));
  }
}
