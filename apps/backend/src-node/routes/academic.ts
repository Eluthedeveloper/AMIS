import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';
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
} from '../../src/modules/academic/academic.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const academicRoutes: FastifyPluginAsync = async (app) => {
  // ------------------------------ Departments ------------------------------
  app.get('/departments', async (request) => {
    const q = await parseDto(PaginationQueryDto, request.query);
    return services.academic.listDepartments(q);
  });

  app.post('/departments', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateDepartmentDto, request.body);
    const row = await services.academic.createDepartment(dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'DEPARTMENT_CREATED',
      entity: 'departments',
      entityId: row.id,
    });
    return row;
  });

  app.patch('/departments/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateDepartmentDto, request.body, { partial: true });
    return services.academic.updateDepartment((request.params as { id: string }).id, dto);
  });

  app.delete('/departments/:id', { config: ADMIN }, async (request) =>
    services.academic.deleteDepartment((request.params as { id: string }).id),
  );

  // ----------------------------- Academic years ----------------------------
  app.get('/academic-years', async () => services.academic.listAcademicYears());

  app.post('/academic-years', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateAcademicYearDto, request.body);
    return services.academic.createAcademicYear(dto);
  });

  app.patch('/academic-years/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateAcademicYearDto, request.body, { partial: true });
    return services.academic.updateAcademicYear((request.params as { id: string }).id, dto);
  });

  app.delete('/academic-years/:id', { config: ADMIN }, async (request) =>
    services.academic.deleteAcademicYear((request.params as { id: string }).id),
  );

  // -------------------------------- Semesters ------------------------------
  app.get('/semesters', async (request) => {
    const academicYearId = (request.query as { academicYearId?: string }).academicYearId;
    return services.academic.listSemesters(academicYearId);
  });

  app.post('/semesters', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateSemesterDto, request.body);
    return services.academic.createSemester(dto);
  });

  app.patch('/semesters/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateSemesterDto, request.body, { partial: true });
    return services.academic.updateSemester((request.params as { id: string }).id, dto);
  });

  app.delete('/semesters/:id', { config: ADMIN }, async (request) =>
    services.academic.deleteSemester((request.params as { id: string }).id),
  );

  // --------------------------------- Grades --------------------------------
  app.get('/grades', async () => services.academic.listGrades());

  app.post('/grades', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateGradeDto, request.body);
    return services.academic.createGrade(dto);
  });

  app.patch('/grades/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateGradeDto, request.body, { partial: true });
    return services.academic.updateGrade((request.params as { id: string }).id, dto);
  });

  app.delete('/grades/:id', { config: ADMIN }, async (request) =>
    services.academic.deleteGrade((request.params as { id: string }).id),
  );

  // -------------------------------- Sections -------------------------------
  app.get('/sections', async (request) => {
    const gradeId = (request.query as { gradeId?: string }).gradeId;
    return services.academic.listSections(gradeId);
  });

  app.post('/sections', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateSectionDto, request.body);
    return services.academic.createSection(dto);
  });

  app.patch('/sections/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateSectionDto, request.body, { partial: true });
    return services.academic.updateSection((request.params as { id: string }).id, dto);
  });

  app.delete('/sections/:id', { config: ADMIN }, async (request) =>
    services.academic.deleteSection((request.params as { id: string }).id),
  );

  // -------------------------------- Subjects -------------------------------
  app.get('/subjects', async (request) => {
    const q = await parseDto(PaginationQueryDto, request.query);
    return services.academic.listSubjects(q);
  });

  app.post('/subjects', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateSubjectDto, request.body);
    const row = await services.academic.createSubject(dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'SUBJECT_CREATED',
      entity: 'subjects',
      entityId: row.id,
    });
    return row;
  });

  app.patch('/subjects/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateSubjectDto, request.body, { partial: true });
    return services.academic.updateSubject((request.params as { id: string }).id, dto);
  });

  app.delete('/subjects/:id', { config: ADMIN }, async (request) =>
    services.academic.deleteSubject((request.params as { id: string }).id),
  );

  // ------------------------------- Classrooms ------------------------------
  app.get('/classrooms', async (request) => {
    const q = await parseDto(PaginationQueryDto, request.query);
    return services.academic.listClassrooms(q);
  });

  app.get('/classrooms/:id', async (request) =>
    services.academic.getClassroom((request.params as { id: string }).id),
  );

  app.post('/classrooms', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateClassroomDto, request.body);
    return services.academic.createClassroom(dto);
  });

  app.patch('/classrooms/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateClassroomDto, request.body, { partial: true });
    return services.academic.updateClassroom((request.params as { id: string }).id, dto);
  });

  app.delete('/classrooms/:id', { config: ADMIN }, async (request) =>
    services.academic.deleteClassroom((request.params as { id: string }).id),
  );

  // ------------------------------ Lookup bundle ----------------------------
  app.get('/academic/lookup', async () => services.academic.lookup());
};
