"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AcademicService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const http_error_1 = require("../../common/http-error");
class AcademicService {
    db;
    constructor(db) {
        this.db = db;
    }
    async listDepartments(q) {
        const { limit, offset } = (0, ids_1.paginate)(q.page, q.pageSize);
        const where = q.search
            ? (0, drizzle_orm_1.or)((0, drizzle_orm_1.like)(schema_1.departments.name, `%${q.search}%`), (0, drizzle_orm_1.like)(schema_1.departments.code, `%${q.search}%`))
            : undefined;
        const items = await this.db
            .select()
            .from(schema_1.departments)
            .where(where)
            .orderBy(schema_1.departments.name)
            .limit(limit)
            .offset(offset);
        const [total] = await this.db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.departments).where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), q.page ?? 1, q.pageSize ?? 20) };
    }
    async createDepartment(dto) {
        const [dup] = await this.db
            .select({ id: schema_1.departments.id })
            .from(schema_1.departments)
            .where((0, drizzle_orm_1.eq)(schema_1.departments.code, dto.code))
            .limit(1);
        if (dup)
            throw (0, http_error_1.conflict)('Department code already exists');
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.departments).values({ id, ...dto });
        return this.getDepartment(id);
    }
    async getDepartment(id) {
        const [row] = await this.db.select().from(schema_1.departments).where((0, drizzle_orm_1.eq)(schema_1.departments.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Department not found');
        return row;
    }
    async updateDepartment(id, dto) {
        await this.getDepartment(id);
        await this.db.update(schema_1.departments).set(dto).where((0, drizzle_orm_1.eq)(schema_1.departments.id, id));
        return this.getDepartment(id);
    }
    async deleteDepartment(id) {
        await this.getDepartment(id);
        await this.db.delete(schema_1.departments).where((0, drizzle_orm_1.eq)(schema_1.departments.id, id));
        return { message: 'Department deleted' };
    }
    async listAcademicYears() {
        return this.db.select().from(schema_1.academicYears).orderBy((0, drizzle_orm_1.desc)(schema_1.academicYears.startDate));
    }
    async createAcademicYear(dto) {
        const [dup] = await this.db
            .select({ id: schema_1.academicYears.id })
            .from(schema_1.academicYears)
            .where((0, drizzle_orm_1.eq)(schema_1.academicYears.name, dto.name))
            .limit(1);
        if (dup)
            throw (0, http_error_1.conflict)('Academic year already exists');
        const id = (0, ids_1.newId)();
        if (dto.isActive)
            await this.db.update(schema_1.academicYears).set({ isActive: false });
        await this.db.insert(schema_1.academicYears).values({
            id,
            name: dto.name,
            startDate: new Date(dto.startDate),
            endDate: new Date(dto.endDate),
            isActive: dto.isActive ?? false,
        });
        return this.getAcademicYear(id);
    }
    async getAcademicYear(id) {
        const [row] = await this.db.select().from(schema_1.academicYears).where((0, drizzle_orm_1.eq)(schema_1.academicYears.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Academic year not found');
        return row;
    }
    async updateAcademicYear(id, dto) {
        await this.getAcademicYear(id);
        if (dto.isActive)
            await this.db.update(schema_1.academicYears).set({ isActive: false });
        await this.db
            .update(schema_1.academicYears)
            .set({
            name: dto.name,
            startDate: dto.startDate ? new Date(dto.startDate) : undefined,
            endDate: dto.endDate ? new Date(dto.endDate) : undefined,
            isActive: dto.isActive,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.academicYears.id, id));
        return this.getAcademicYear(id);
    }
    async deleteAcademicYear(id) {
        await this.getAcademicYear(id);
        await this.db.delete(schema_1.academicYears).where((0, drizzle_orm_1.eq)(schema_1.academicYears.id, id));
        return { message: 'Academic year deleted' };
    }
    async listSemesters(academicYearId) {
        return this.db
            .select()
            .from(schema_1.semesters)
            .where(academicYearId ? (0, drizzle_orm_1.eq)(schema_1.semesters.academicYearId, academicYearId) : undefined)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.semesters.startDate));
    }
    async createSemester(dto) {
        const id = (0, ids_1.newId)();
        if (dto.isActive) {
            await this.db
                .update(schema_1.semesters)
                .set({ isActive: false })
                .where((0, drizzle_orm_1.eq)(schema_1.semesters.academicYearId, dto.academicYearId));
        }
        await this.db.insert(schema_1.semesters).values({
            id,
            academicYearId: dto.academicYearId,
            name: dto.name,
            startDate: new Date(dto.startDate),
            endDate: new Date(dto.endDate),
            isActive: dto.isActive ?? false,
        });
        return this.getSemester(id);
    }
    async getSemester(id) {
        const [row] = await this.db.select().from(schema_1.semesters).where((0, drizzle_orm_1.eq)(schema_1.semesters.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Semester not found');
        return row;
    }
    async updateSemester(id, dto) {
        const current = await this.getSemester(id);
        if (dto.isActive) {
            await this.db
                .update(schema_1.semesters)
                .set({ isActive: false })
                .where((0, drizzle_orm_1.eq)(schema_1.semesters.academicYearId, current.academicYearId));
        }
        await this.db
            .update(schema_1.semesters)
            .set({
            academicYearId: dto.academicYearId,
            name: dto.name,
            startDate: dto.startDate ? new Date(dto.startDate) : undefined,
            endDate: dto.endDate ? new Date(dto.endDate) : undefined,
            isActive: dto.isActive,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.semesters.id, id));
        return this.getSemester(id);
    }
    async deleteSemester(id) {
        await this.getSemester(id);
        await this.db.delete(schema_1.semesters).where((0, drizzle_orm_1.eq)(schema_1.semesters.id, id));
        return { message: 'Semester deleted' };
    }
    async listGrades() {
        return this.db.select().from(schema_1.grades).orderBy(schema_1.grades.level);
    }
    async createGrade(dto) {
        const [dup] = await this.db.select({ id: schema_1.grades.id }).from(schema_1.grades).where((0, drizzle_orm_1.eq)(schema_1.grades.level, dto.level)).limit(1);
        if (dup)
            throw (0, http_error_1.conflict)('A grade with this level already exists');
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.grades).values({ id, name: dto.name, level: dto.level });
        return this.getGrade(id);
    }
    async getGrade(id) {
        const [row] = await this.db.select().from(schema_1.grades).where((0, drizzle_orm_1.eq)(schema_1.grades.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Grade not found');
        return row;
    }
    async updateGrade(id, dto) {
        await this.getGrade(id);
        await this.db.update(schema_1.grades).set(dto).where((0, drizzle_orm_1.eq)(schema_1.grades.id, id));
        return this.getGrade(id);
    }
    async deleteGrade(id) {
        await this.getGrade(id);
        await this.db.delete(schema_1.grades).where((0, drizzle_orm_1.eq)(schema_1.grades.id, id));
        return { message: 'Grade deleted' };
    }
    async listSections(gradeId) {
        return this.db
            .select({
            id: schema_1.sections.id,
            gradeId: schema_1.sections.gradeId,
            gradeName: schema_1.grades.name,
            name: schema_1.sections.name,
            capacity: schema_1.sections.capacity,
            createdAt: schema_1.sections.createdAt,
        })
            .from(schema_1.sections)
            .innerJoin(schema_1.grades, (0, drizzle_orm_1.eq)(schema_1.grades.id, schema_1.sections.gradeId))
            .where(gradeId ? (0, drizzle_orm_1.eq)(schema_1.sections.gradeId, gradeId) : undefined)
            .orderBy(schema_1.grades.level, schema_1.sections.name);
    }
    async createSection(dto) {
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.sections).values({ id, ...dto });
        return this.getSection(id);
    }
    async getSection(id) {
        const [row] = await this.db.select().from(schema_1.sections).where((0, drizzle_orm_1.eq)(schema_1.sections.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Section not found');
        return row;
    }
    async updateSection(id, dto) {
        await this.getSection(id);
        await this.db.update(schema_1.sections).set(dto).where((0, drizzle_orm_1.eq)(schema_1.sections.id, id));
        return this.getSection(id);
    }
    async deleteSection(id) {
        await this.getSection(id);
        await this.db.delete(schema_1.sections).where((0, drizzle_orm_1.eq)(schema_1.sections.id, id));
        return { message: 'Section deleted' };
    }
    async listSubjects(q) {
        const { limit, offset } = (0, ids_1.paginate)(q.page, q.pageSize);
        const where = q.search
            ? (0, drizzle_orm_1.or)((0, drizzle_orm_1.like)(schema_1.subjects.name, `%${q.search}%`), (0, drizzle_orm_1.like)(schema_1.subjects.code, `%${q.search}%`))
            : undefined;
        const items = await this.db
            .select({
            id: schema_1.subjects.id,
            name: schema_1.subjects.name,
            code: schema_1.subjects.code,
            departmentId: schema_1.subjects.departmentId,
            departmentName: schema_1.departments.name,
            isActive: schema_1.subjects.isActive,
            createdAt: schema_1.subjects.createdAt,
        })
            .from(schema_1.subjects)
            .leftJoin(schema_1.departments, (0, drizzle_orm_1.eq)(schema_1.departments.id, schema_1.subjects.departmentId))
            .where(where)
            .orderBy(schema_1.subjects.name)
            .limit(limit)
            .offset(offset);
        const [total] = await this.db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.subjects).where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), q.page ?? 1, q.pageSize ?? 20) };
    }
    async createSubject(dto) {
        const [dup] = await this.db.select({ id: schema_1.subjects.id }).from(schema_1.subjects).where((0, drizzle_orm_1.eq)(schema_1.subjects.code, dto.code)).limit(1);
        if (dup)
            throw (0, http_error_1.conflict)('Subject code already exists');
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.subjects).values({ id, ...dto });
        return this.getSubject(id);
    }
    async getSubject(id) {
        const [row] = await this.db.select().from(schema_1.subjects).where((0, drizzle_orm_1.eq)(schema_1.subjects.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Subject not found');
        return row;
    }
    async updateSubject(id, dto) {
        await this.getSubject(id);
        await this.db.update(schema_1.subjects).set(dto).where((0, drizzle_orm_1.eq)(schema_1.subjects.id, id));
        return this.getSubject(id);
    }
    async deleteSubject(id) {
        await this.getSubject(id);
        await this.db.delete(schema_1.subjects).where((0, drizzle_orm_1.eq)(schema_1.subjects.id, id));
        return { message: 'Subject deleted' };
    }
    async listClassrooms(q) {
        const { limit, offset } = (0, ids_1.paginate)(q.page, q.pageSize);
        const where = q.search
            ? (0, drizzle_orm_1.or)((0, drizzle_orm_1.like)(schema_1.classrooms.name, `%${q.search}%`), (0, drizzle_orm_1.like)(schema_1.classrooms.code, `%${q.search}%`))
            : undefined;
        const items = await this.db
            .select()
            .from(schema_1.classrooms)
            .where(where)
            .orderBy(schema_1.classrooms.name)
            .limit(limit)
            .offset(offset);
        const [total] = await this.db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.classrooms).where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), q.page ?? 1, q.pageSize ?? 20) };
    }
    async createClassroom(dto) {
        const [dup] = await this.db
            .select({ id: schema_1.classrooms.id })
            .from(schema_1.classrooms)
            .where((0, drizzle_orm_1.eq)(schema_1.classrooms.code, dto.code))
            .limit(1);
        if (dup)
            throw (0, http_error_1.conflict)('Classroom code already exists');
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.classrooms).values({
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
    async getClassroom(id) {
        const [row] = await this.db.select().from(schema_1.classrooms).where((0, drizzle_orm_1.eq)(schema_1.classrooms.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Classroom not found');
        return row;
    }
    async updateClassroom(id, dto) {
        await this.getClassroom(id);
        await this.db
            .update(schema_1.classrooms)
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
            .where((0, drizzle_orm_1.eq)(schema_1.classrooms.id, id));
        return this.getClassroom(id);
    }
    async deleteClassroom(id) {
        await this.getClassroom(id);
        await this.db.delete(schema_1.classrooms).where((0, drizzle_orm_1.eq)(schema_1.classrooms.id, id));
        return { message: 'Classroom deleted' };
    }
    async lookup() {
        const [depts, years, term, gradeRows, sectionRows, subjectRows, classroomRows, campusRows] = await Promise.all([
            this.db.select().from(schema_1.departments).orderBy(schema_1.departments.name),
            this.db.select().from(schema_1.academicYears).orderBy((0, drizzle_orm_1.desc)(schema_1.academicYears.startDate)),
            this.db.select().from(schema_1.semesters).orderBy((0, drizzle_orm_1.desc)(schema_1.semesters.startDate)),
            this.db.select().from(schema_1.grades).orderBy(schema_1.grades.level),
            this.db.select().from(schema_1.sections).orderBy(schema_1.sections.name),
            this.db.select().from(schema_1.subjects).orderBy(schema_1.subjects.name),
            this.db.select().from(schema_1.classrooms).orderBy(schema_1.classrooms.name),
            this.db.select().from(schema_1.campuses).orderBy(schema_1.campuses.name),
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
exports.AcademicService = AcademicService;
//# sourceMappingURL=academic.service.js.map