import { and, count, desc, eq, like, or, SQL } from 'drizzle-orm';
import { Database } from '../../database/db';
import {
  academicYears,
  campuses,
  classrooms,
  departments,
  grades,
  sections,
  semesters,
  subjects,
} from '../../database/schema';
import { newId, pageMeta, paginate } from '../../common/utils/ids';
import { conflict, notFound } from '../../common/http-error';

import {
  CreateAcademicYearDto,
  CreateClassroomDto,
  CreateDepartmentDto,
  CreateGradeDto,
  CreateSectionDto,
  CreateSemesterDto,
  CreateSubjectDto,
  UpdateAcademicYearDto,
  UpdateClassroomDto,
  UpdateDepartmentDto,
  UpdateGradeDto,
  UpdateSectionDto,
  UpdateSemesterDto,
  UpdateSubjectDto,
} from './academic.dto';

interface ListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}export class AcademicService {
  constructor(private readonly db: Database) {}

  // ------------------------------ Departments ------------------------------
  async listDepartments(q: ListQuery) {
    const { limit, offset } = paginate(q.page, q.pageSize);
    const where = q.search
      ? (or(like(departments.name, `%${q.search}%`), like(departments.code, `%${q.search}%`)) as SQL)
      : undefined;
    const items = await this.db
      .select()
      .from(departments)
      .where(where)
      .orderBy(departments.name)
      .limit(limit)
      .offset(offset);
    const [total] = await this.db.select({ value: count() }).from(departments).where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), q.page ?? 1, q.pageSize ?? 20) };
  }

  async createDepartment(dto: CreateDepartmentDto) {
    const [dup] = await this.db
      .select({ id: departments.id })
      .from(departments)
      .where(eq(departments.code, dto.code))
      .limit(1);
    if (dup) throw conflict('Department code already exists');
    const id = newId();
    await this.db.insert(departments).values({ id, ...dto });
    return this.getDepartment(id);
  }

  async getDepartment(id: string) {
    const [row] = await this.db.select().from(departments).where(eq(departments.id, id)).limit(1);
    if (!row) throw notFound('Department not found');
    return row;
  }

  async updateDepartment(id: string, dto: UpdateDepartmentDto) {
    await this.getDepartment(id);
    await this.db.update(departments).set(dto).where(eq(departments.id, id));
    return this.getDepartment(id);
  }

  async deleteDepartment(id: string) {
    await this.getDepartment(id);
    await this.db.delete(departments).where(eq(departments.id, id));
    return { message: 'Department deleted' };
  }

  // ----------------------------- Academic years ----------------------------
  async listAcademicYears() {
    return this.db.select().from(academicYears).orderBy(desc(academicYears.startDate));
  }

  async createAcademicYear(dto: CreateAcademicYearDto) {
    const [dup] = await this.db
      .select({ id: academicYears.id })
      .from(academicYears)
      .where(eq(academicYears.name, dto.name))
      .limit(1);
    if (dup) throw conflict('Academic year already exists');
    const id = newId();
    if (dto.isActive) await this.db.update(academicYears).set({ isActive: false });
    await this.db.insert(academicYears).values({
      id,
      name: dto.name,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      isActive: dto.isActive ?? false,
    });
    return this.getAcademicYear(id);
  }

  async getAcademicYear(id: string) {
    const [row] = await this.db.select().from(academicYears).where(eq(academicYears.id, id)).limit(1);
    if (!row) throw notFound('Academic year not found');
    return row;
  }

  async updateAcademicYear(id: string, dto: UpdateAcademicYearDto) {
    await this.getAcademicYear(id);
    if (dto.isActive) await this.db.update(academicYears).set({ isActive: false });
    await this.db
      .update(academicYears)
      .set({
        name: dto.name,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        isActive: dto.isActive,
      })
      .where(eq(academicYears.id, id));
    return this.getAcademicYear(id);
  }

  async deleteAcademicYear(id: string) {
    await this.getAcademicYear(id);
    await this.db.delete(academicYears).where(eq(academicYears.id, id));
    return { message: 'Academic year deleted' };
  }

  // -------------------------------- Semesters ------------------------------
  async listSemesters(academicYearId?: string) {
    return this.db
      .select()
      .from(semesters)
      .where(academicYearId ? eq(semesters.academicYearId, academicYearId) : undefined)
      .orderBy(desc(semesters.startDate));
  }

  async createSemester(dto: CreateSemesterDto) {
    const id = newId();
    if (dto.isActive) {
      await this.db
        .update(semesters)
        .set({ isActive: false })
        .where(eq(semesters.academicYearId, dto.academicYearId));
    }
    await this.db.insert(semesters).values({
      id,
      academicYearId: dto.academicYearId,
      name: dto.name,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      isActive: dto.isActive ?? false,
    });
    return this.getSemester(id);
  }

  async getSemester(id: string) {
    const [row] = await this.db.select().from(semesters).where(eq(semesters.id, id)).limit(1);
    if (!row) throw notFound('Semester not found');
    return row;
  }

  async updateSemester(id: string, dto: UpdateSemesterDto) {
    const current = await this.getSemester(id);
    if (dto.isActive) {
      await this.db
        .update(semesters)
        .set({ isActive: false })
        .where(eq(semesters.academicYearId, current.academicYearId));
    }
    await this.db
      .update(semesters)
      .set({
        academicYearId: dto.academicYearId,
        name: dto.name,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        isActive: dto.isActive,
      })
      .where(eq(semesters.id, id));
    return this.getSemester(id);
  }

  async deleteSemester(id: string) {
    await this.getSemester(id);
    await this.db.delete(semesters).where(eq(semesters.id, id));
    return { message: 'Semester deleted' };
  }

  // --------------------------------- Grades --------------------------------
  async listGrades() {
    return this.db.select().from(grades).orderBy(grades.level);
  }

  async createGrade(dto: CreateGradeDto) {
    const [dup] = await this.db.select({ id: grades.id }).from(grades).where(eq(grades.level, dto.level)).limit(1);
    if (dup) throw conflict('A grade with this level already exists');
    const id = newId();
    await this.db.insert(grades).values({ id, name: dto.name, level: dto.level });
    return this.getGrade(id);
  }

  async getGrade(id: string) {
    const [row] = await this.db.select().from(grades).where(eq(grades.id, id)).limit(1);
    if (!row) throw notFound('Grade not found');
    return row;
  }

  async updateGrade(id: string, dto: UpdateGradeDto) {
    await this.getGrade(id);
    await this.db.update(grades).set(dto).where(eq(grades.id, id));
    return this.getGrade(id);
  }

  async deleteGrade(id: string) {
    await this.getGrade(id);
    await this.db.delete(grades).where(eq(grades.id, id));
    return { message: 'Grade deleted' };
  }

  // -------------------------------- Sections -------------------------------
  async listSections(gradeId?: string) {
    return this.db
      .select({
        id: sections.id,
        gradeId: sections.gradeId,
        gradeName: grades.name,
        name: sections.name,
        capacity: sections.capacity,
        createdAt: sections.createdAt,
      })
      .from(sections)
      .innerJoin(grades, eq(grades.id, sections.gradeId))
      .where(gradeId ? eq(sections.gradeId, gradeId) : undefined)
      .orderBy(grades.level, sections.name);
  }

  async createSection(dto: CreateSectionDto) {
    const id = newId();
    await this.db.insert(sections).values({ id, ...dto });
    return this.getSection(id);
  }

  async getSection(id: string) {
    const [row] = await this.db.select().from(sections).where(eq(sections.id, id)).limit(1);
    if (!row) throw notFound('Section not found');
    return row;
  }

  async updateSection(id: string, dto: UpdateSectionDto) {
    await this.getSection(id);
    await this.db.update(sections).set(dto).where(eq(sections.id, id));
    return this.getSection(id);
  }

  async deleteSection(id: string) {
    await this.getSection(id);
    await this.db.delete(sections).where(eq(sections.id, id));
    return { message: 'Section deleted' };
  }

  // -------------------------------- Subjects -------------------------------
  async listSubjects(q: ListQuery) {
    const { limit, offset } = paginate(q.page, q.pageSize);
    const where = q.search
      ? (or(like(subjects.name, `%${q.search}%`), like(subjects.code, `%${q.search}%`)) as SQL)
      : undefined;
    const items = await this.db
      .select({
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
        departmentId: subjects.departmentId,
        departmentName: departments.name,
        isActive: subjects.isActive,
        createdAt: subjects.createdAt,
      })
      .from(subjects)
      .leftJoin(departments, eq(departments.id, subjects.departmentId))
      .where(where)
      .orderBy(subjects.name)
      .limit(limit)
      .offset(offset);
    const [total] = await this.db.select({ value: count() }).from(subjects).where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), q.page ?? 1, q.pageSize ?? 20) };
  }

  async createSubject(dto: CreateSubjectDto) {
    const [dup] = await this.db.select({ id: subjects.id }).from(subjects).where(eq(subjects.code, dto.code)).limit(1);
    if (dup) throw conflict('Subject code already exists');
    const id = newId();
    await this.db.insert(subjects).values({ id, ...dto });
    return this.getSubject(id);
  }

  async getSubject(id: string) {
    const [row] = await this.db.select().from(subjects).where(eq(subjects.id, id)).limit(1);
    if (!row) throw notFound('Subject not found');
    return row;
  }

  async updateSubject(id: string, dto: UpdateSubjectDto) {
    await this.getSubject(id);
    await this.db.update(subjects).set(dto).where(eq(subjects.id, id));
    return this.getSubject(id);
  }

  async deleteSubject(id: string) {
    await this.getSubject(id);
    await this.db.delete(subjects).where(eq(subjects.id, id));
    return { message: 'Subject deleted' };
  }

  // ------------------------------- Classrooms ------------------------------
  async listClassrooms(q: ListQuery) {
    const { limit, offset } = paginate(q.page, q.pageSize);
    const where = q.search
      ? (or(like(classrooms.name, `%${q.search}%`), like(classrooms.code, `%${q.search}%`)) as SQL)
      : undefined;
    const items = await this.db
      .select()
      .from(classrooms)
      .where(where)
      .orderBy(classrooms.name)
      .limit(limit)
      .offset(offset);
    const [total] = await this.db.select({ value: count() }).from(classrooms).where(where);
    return { items, meta: pageMeta(Number(total?.value ?? 0), q.page ?? 1, q.pageSize ?? 20) };
  }

  async createClassroom(dto: CreateClassroomDto) {
    const [dup] = await this.db
      .select({ id: classrooms.id })
      .from(classrooms)
      .where(eq(classrooms.code, dto.code))
      .limit(1);
    if (dup) throw conflict('Classroom code already exists');
    const id = newId();
    await this.db.insert(classrooms).values({
      id,
      name: dto.name,
      code: dto.code,
      campusId: dto.campusId || null,
      building: dto.building,
      floor: dto.floor,
      capacity: dto.capacity,
      latitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
      longitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
      radiusMeters: dto.radiusMeters,
      qrEnabled: dto.qrEnabled ?? false,
    });
    return this.getClassroom(id);
  }

  async getClassroom(id: string) {
    const [row] = await this.db.select().from(classrooms).where(eq(classrooms.id, id)).limit(1);
    if (!row) throw notFound('Classroom not found');
    return row;
  }

  async updateClassroom(id: string, dto: UpdateClassroomDto) {
    await this.getClassroom(id);
    await this.db
      .update(classrooms)
      .set({
        name: dto.name,
        code: dto.code,
        campusId: dto.campusId === '' ? null : dto.campusId,
        building: dto.building,
        floor: dto.floor,
        capacity: dto.capacity,
        latitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
        longitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
        radiusMeters: dto.radiusMeters,
        qrEnabled: dto.qrEnabled,
      })
      .where(eq(classrooms.id, id));
    return this.getClassroom(id);
  }

  async deleteClassroom(id: string) {
    await this.getClassroom(id);
    await this.db.delete(classrooms).where(eq(classrooms.id, id));
    return { message: 'Classroom deleted' };
  }

  // ------------------------------ Lookup bundle ----------------------------
  async lookup() {
    const [depts, years, term, gradeRows, sectionRows, subjectRows, classroomRows, campusRows] =
      await Promise.all([
        this.db.select().from(departments).orderBy(departments.name),
        this.db.select().from(academicYears).orderBy(desc(academicYears.startDate)),
        this.db.select().from(semesters).orderBy(desc(semesters.startDate)),
        this.db.select().from(grades).orderBy(grades.level),
        this.db.select().from(sections).orderBy(sections.name),
        this.db.select().from(subjects).orderBy(subjects.name),
        this.db.select().from(classrooms).orderBy(classrooms.name),
        this.db.select().from(campuses).orderBy(campuses.name),
      ]);
    return {
      departments: depts,
      academicYears: years,
      semesters: term,
      grades: gradeRows,
      sections: sectionRows,
      subjects: subjectRows,
      classrooms: classroomRows,
      campuses: campusRows,
    };
  }
}
