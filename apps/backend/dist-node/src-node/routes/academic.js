"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.academicRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const academic_dto_1 = require("../../src/modules/academic/academic.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const academicRoutes = async (app) => {
    app.get('/departments', async (request) => {
        const q = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        return container_1.services.academic.listDepartments(q);
    });
    app.post('/departments', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.CreateDepartmentDto, request.body);
        const row = await container_1.services.academic.createDepartment(dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'DEPARTMENT_CREATED',
            entity: 'departments',
            entityId: row.id,
        });
        return row;
    });
    app.patch('/departments/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.UpdateDepartmentDto, request.body, { partial: true });
        return container_1.services.academic.updateDepartment(request.params.id, dto);
    });
    app.delete('/departments/:id', { config: ADMIN }, async (request) => container_1.services.academic.deleteDepartment(request.params.id));
    app.get('/academic-years', async () => container_1.services.academic.listAcademicYears());
    app.post('/academic-years', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.CreateAcademicYearDto, request.body);
        return container_1.services.academic.createAcademicYear(dto);
    });
    app.patch('/academic-years/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.UpdateAcademicYearDto, request.body, { partial: true });
        return container_1.services.academic.updateAcademicYear(request.params.id, dto);
    });
    app.delete('/academic-years/:id', { config: ADMIN }, async (request) => container_1.services.academic.deleteAcademicYear(request.params.id));
    app.get('/semesters', async (request) => {
        const academicYearId = request.query.academicYearId;
        return container_1.services.academic.listSemesters(academicYearId);
    });
    app.post('/semesters', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.CreateSemesterDto, request.body);
        return container_1.services.academic.createSemester(dto);
    });
    app.patch('/semesters/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.UpdateSemesterDto, request.body, { partial: true });
        return container_1.services.academic.updateSemester(request.params.id, dto);
    });
    app.delete('/semesters/:id', { config: ADMIN }, async (request) => container_1.services.academic.deleteSemester(request.params.id));
    app.get('/grades', async () => container_1.services.academic.listGrades());
    app.post('/grades', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.CreateGradeDto, request.body);
        return container_1.services.academic.createGrade(dto);
    });
    app.patch('/grades/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.UpdateGradeDto, request.body, { partial: true });
        return container_1.services.academic.updateGrade(request.params.id, dto);
    });
    app.delete('/grades/:id', { config: ADMIN }, async (request) => container_1.services.academic.deleteGrade(request.params.id));
    app.get('/sections', async (request) => {
        const gradeId = request.query.gradeId;
        return container_1.services.academic.listSections(gradeId);
    });
    app.post('/sections', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.CreateSectionDto, request.body);
        return container_1.services.academic.createSection(dto);
    });
    app.patch('/sections/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.UpdateSectionDto, request.body, { partial: true });
        return container_1.services.academic.updateSection(request.params.id, dto);
    });
    app.delete('/sections/:id', { config: ADMIN }, async (request) => container_1.services.academic.deleteSection(request.params.id));
    app.get('/subjects', async (request) => {
        const q = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        return container_1.services.academic.listSubjects(q);
    });
    app.post('/subjects', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.CreateSubjectDto, request.body);
        const row = await container_1.services.academic.createSubject(dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'SUBJECT_CREATED',
            entity: 'subjects',
            entityId: row.id,
        });
        return row;
    });
    app.patch('/subjects/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.UpdateSubjectDto, request.body, { partial: true });
        return container_1.services.academic.updateSubject(request.params.id, dto);
    });
    app.delete('/subjects/:id', { config: ADMIN }, async (request) => container_1.services.academic.deleteSubject(request.params.id));
    app.get('/classrooms', async (request) => {
        const q = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        return container_1.services.academic.listClassrooms(q);
    });
    app.get('/classrooms/:id', async (request) => container_1.services.academic.getClassroom(request.params.id));
    app.post('/classrooms', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.CreateClassroomDto, request.body);
        return container_1.services.academic.createClassroom(dto);
    });
    app.patch('/classrooms/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(academic_dto_1.UpdateClassroomDto, request.body, { partial: true });
        return container_1.services.academic.updateClassroom(request.params.id, dto);
    });
    app.delete('/classrooms/:id', { config: ADMIN }, async (request) => container_1.services.academic.deleteClassroom(request.params.id));
    app.get('/academic/lookup', async () => container_1.services.academic.lookup());
};
exports.academicRoutes = academicRoutes;
//# sourceMappingURL=academic.js.map