"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv = __importStar(require("dotenv"));
const path_1 = require("path");
const mysql2_1 = require("drizzle-orm/mysql2");
const promise_1 = require("mysql2/promise");
const drizzle_orm_1 = require("drizzle-orm");
const argon2 = __importStar(require("argon2"));
const crypto_1 = require("crypto");
const schema = __importStar(require("./schema"));
dotenv.config({ path: (0, path_1.resolve)(__dirname, '../../../../.env') });
dotenv.config({ path: (0, path_1.resolve)(__dirname, '../../../.env') });
dotenv.config({ path: (0, path_1.resolve)(__dirname, '../../.env') });
dotenv.config();
const id = () => (0, crypto_1.randomUUID)();
const isProd = process.env.NODE_ENV === 'production';
function initialPassword(envName, devFallback) {
    const value = process.env[envName]?.trim();
    if (isProd) {
        if (!value || value.length < 12 || value === devFallback) {
            throw new Error(`${envName} must be set to a unique password of at least 12 characters in production`);
        }
        return value;
    }
    return value || devFallback;
}
async function main() {
    const pool = (0, promise_1.createPool)({
        host: process.env.DB_HOST ?? 'localhost',
        port: Number(process.env.DB_PORT ?? 3306),
        user: process.env.DB_USER ?? 'bva_att',
        password: process.env.DB_PASSWORD ?? 'bva_password',
        database: process.env.DB_NAME ?? 'bva_attendance',
        allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
        timezone: 'Z',
    });
    const db = (0, mysql2_1.drizzle)(pool, { schema, mode: 'default' });
    const [existing] = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
    if (existing) {
        console.log('Database already seeded. Skipping.');
        await pool.end();
        return;
    }
    console.log('Seeding Bright Victory Academy data...');
    const adminPassword = await argon2.hash(initialPassword('SEED_ADMIN_PASSWORD', 'Admin@12345'));
    const teacherPassword = await argon2.hash(initialPassword('SEED_TEACHER_PASSWORD', 'Teacher@123'));
    await db.insert(schema.schoolSettings).values({
        id: 'singleton',
        schoolName: 'Bright Victory Academy',
        address: 'Bole Sub-city, Addis Ababa, Ethiopia',
        latitude: '9.0300000',
        longitude: '38.7400000',
        geofenceRadiusMeters: 200,
        gpsAccuracyThresholdMeters: 120,
        verificationPolicy: 'SCHOOL_GPS',
        earlySignInWindowMinutes: 15,
        gracePeriodMinutes: 5,
        lateThresholdMinutes: 5,
        missingSignInThresholdMinutes: 15,
        requireSignOut: true,
        requireGps: true,
        requireQr: false,
        timezone: 'Africa/Addis_Ababa',
    });
    const mainCampusId = id();
    await db.insert(schema.campuses).values({
        id: mainCampusId,
        name: 'Main Campus',
        code: 'MAIN',
        address: 'Bole Sub-city, Addis Ababa, Ethiopia',
        latitude: '9.0300000',
        longitude: '38.7400000',
        radiusMeters: 200,
        gpsAccuracyThresholdMeters: 120,
        isActive: true,
    });
    const superAdminId = id();
    const adminId = id();
    await db.insert(schema.users).values([
        {
            id: superAdminId,
            email: 'admin@brightvictory.edu.et',
            passwordHash: adminPassword,
            fullName: 'BVA Super Administrator',
            role: 'SUPER_ADMIN',
            phone: '+251900000001',
            mustChangePassword: isProd,
        },
        {
            id: adminId,
            email: 'registrar@brightvictory.edu.et',
            passwordHash: adminPassword,
            fullName: 'BVA School Registrar',
            role: 'ADMIN',
            phone: '+251900000002',
            mustChangePassword: isProd,
        },
    ]);
    const mathDept = id();
    const sciDept = id();
    const langDept = id();
    await db.insert(schema.departments).values([
        { id: mathDept, name: 'Mathematics', code: 'MATH' },
        { id: sciDept, name: 'Natural Sciences', code: 'SCI' },
        { id: langDept, name: 'Languages', code: 'LANG' },
    ]);
    const yearId = id();
    const semesterId = id();
    await db.insert(schema.academicYears).values({
        id: yearId,
        name: '2025/2026',
        startDate: new Date('2025-09-01T00:00:00Z'),
        endDate: new Date('2026-06-30T00:00:00Z'),
        isActive: true,
    });
    await db.insert(schema.semesters).values({
        id: semesterId,
        academicYearId: yearId,
        name: 'Semester I',
        startDate: new Date('2025-09-01T00:00:00Z'),
        endDate: new Date('2026-01-31T00:00:00Z'),
        isActive: true,
    });
    const gradeIds = {};
    const sectionIds = {};
    for (const level of [9, 10, 11, 12]) {
        const gid = id();
        gradeIds[level] = gid;
        await db.insert(schema.grades).values({ id: gid, name: `Grade ${level}`, level });
        for (const name of ['A', 'B']) {
            const sid = id();
            sectionIds[`${level}${name}`] = sid;
            await db.insert(schema.sections).values({ id: sid, gradeId: gid, name, capacity: 40 });
        }
    }
    const subjectIds = {};
    const subjectDefs = [
        { code: 'MATH101', name: 'Mathematics', departmentId: mathDept },
        { code: 'PHY101', name: 'Physics', departmentId: sciDept },
        { code: 'BIO101', name: 'Biology', departmentId: sciDept },
        { code: 'CHEM101', name: 'Chemistry', departmentId: sciDept },
        { code: 'ENG101', name: 'English', departmentId: langDept },
        { code: 'CIV101', name: 'Civics', departmentId: langDept },
    ];
    for (const s of subjectDefs) {
        const sid = id();
        subjectIds[s.code] = sid;
        await db.insert(schema.subjects).values({ id: sid, name: s.name, code: s.code, departmentId: s.departmentId });
    }
    const roomIds = {};
    const roomDefs = [
        { code: 'R101', name: 'Room 101', building: 'Main', floor: '1' },
        { code: 'R102', name: 'Room 102', building: 'Main', floor: '1' },
        { code: 'LAB1', name: 'Science Lab 1', building: 'Science Wing', floor: '2' },
        { code: 'LAB2', name: 'Science Lab 2', building: 'Science Wing', floor: '2' },
    ];
    for (const r of roomDefs) {
        const rid = id();
        roomIds[r.code] = rid;
        await db.insert(schema.classrooms).values({
            id: rid,
            name: r.name,
            code: r.code,
            campusId: mainCampusId,
            building: r.building,
            floor: r.floor,
            latitude: '9.0300500',
            longitude: '38.7400500',
            radiusMeters: 60,
            qrEnabled: true,
        });
    }
    const teacherDefs = [
        { key: 'T1', name: 'Abebe Kebede', email: 'abebe@brightvictory.edu.et', subject: 'MATH101', dept: mathDept },
        { key: 'T2', name: 'Sara Tesfaye', email: 'sara@brightvictory.edu.et', subject: 'PHY101', dept: sciDept },
        { key: 'T3', name: 'Daniel Mekonnen', email: 'daniel@brightvictory.edu.et', subject: 'ENG101', dept: langDept },
        { key: 'T4', name: 'Hana Girma', email: 'hana@brightvictory.edu.et', subject: 'BIO101', dept: sciDept },
        { key: 'T5', name: 'Yonas Alemu', email: 'yonas@brightvictory.edu.et', subject: 'CHEM101', dept: sciDept },
    ];
    const teacherIds = {};
    let empCounter = 1;
    for (const t of teacherDefs) {
        const userId = id();
        const teacherId = id();
        teacherIds[t.key] = teacherId;
        const employeeId = `BVA-T-${String(empCounter++).padStart(4, '0')}`;
        await db.insert(schema.users).values({
            id: userId,
            email: t.email,
            passwordHash: teacherPassword,
            fullName: t.name,
            role: 'TEACHER',
            mustChangePassword: true,
        });
        await db.insert(schema.teachers).values({
            id: teacherId,
            userId,
            employeeId,
            departmentId: t.dept,
            hireDate: new Date('2023-09-01T00:00:00Z'),
        });
        await db.insert(schema.teacherSubjectAssignments).values({
            id: id(),
            teacherId,
            subjectId: subjectIds[t.subject],
        });
    }
    const effectiveFrom = new Date('2025-09-01T00:00:00Z');
    const scheduleDefs = [
        { day: 1, start: '08:00', end: '09:30', subject: 'MATH101', teacher: 'T1', room: 'R101' },
        { day: 1, start: '09:45', end: '11:15', subject: 'PHY101', teacher: 'T2', room: 'LAB1' },
        { day: 1, start: '11:30', end: '13:00', subject: 'ENG101', teacher: 'T3', room: 'R102' },
        { day: 2, start: '08:00', end: '09:30', subject: 'BIO101', teacher: 'T4', room: 'LAB2' },
        { day: 2, start: '09:45', end: '11:15', subject: 'MATH101', teacher: 'T1', room: 'R101' },
        { day: 2, start: '11:30', end: '13:00', subject: 'CHEM101', teacher: 'T5', room: 'LAB1' },
        { day: 3, start: '08:00', end: '09:30', subject: 'ENG101', teacher: 'T3', room: 'R102' },
        { day: 3, start: '09:45', end: '11:15', subject: 'PHY101', teacher: 'T2', room: 'LAB1' },
        { day: 3, start: '11:30', end: '13:00', subject: 'MATH101', teacher: 'T1', room: 'R101' },
        { day: 4, start: '08:00', end: '09:30', subject: 'CHEM101', teacher: 'T5', room: 'LAB1' },
        { day: 4, start: '09:45', end: '11:15', subject: 'BIO101', teacher: 'T4', room: 'LAB2' },
        { day: 4, start: '11:30', end: '13:00', subject: 'ENG101', teacher: 'T3', room: 'R102' },
        { day: 5, start: '08:00', end: '09:30', subject: 'MATH101', teacher: 'T1', room: 'R101' },
        { day: 5, start: '09:45', end: '11:15', subject: 'CHEM101', teacher: 'T5', room: 'LAB1' },
        { day: 5, start: '11:30', end: '13:00', subject: 'PHY101', teacher: 'T2', room: 'LAB1' },
    ];
    for (const s of scheduleDefs) {
        const scheduleId = id();
        await db.insert(schema.lectureSchedules).values({
            id: scheduleId,
            academicYearId: yearId,
            semesterId,
            gradeId: gradeIds[9],
            sectionId: sectionIds['9A'],
            subjectId: subjectIds[s.subject],
            teacherId: teacherIds[s.teacher],
            classroomId: roomIds[s.room],
            dayOfWeek: s.day,
            startTime: s.start,
            endTime: s.end,
            version: 1,
            status: 'ACTIVE',
            effectiveFrom,
            createdBy: superAdminId,
        });
        const [created] = await db
            .select()
            .from(schema.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema.lectureSchedules.id, scheduleId))
            .limit(1);
        await db.insert(schema.lectureScheduleVersions).values({
            id: id(),
            scheduleId,
            version: 1,
            snapshot: JSON.stringify(created),
            changedBy: superAdminId,
            reason: 'Seed schedule',
        });
    }
    console.log('Seed complete.');
    if (!isProd) {
        console.log('  Super Admin: admin@brightvictory.edu.et / Admin@12345');
        console.log('  Admin:       registrar@brightvictory.edu.et / Admin@12345');
        console.log('  Teacher:     abebe@brightvictory.edu.et / Teacher@123');
    }
    await pool.end();
}
main().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
//# sourceMappingURL=seed.js.map