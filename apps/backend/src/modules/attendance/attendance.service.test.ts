import test from 'node:test';
import assert from 'node:assert/strict';
import { AttendanceService } from './attendance.service';
import type { Database } from '../../database/db';
import type { AuthUser } from '../../common/types/auth.types';
import { HttpError } from '../../common/http-error';

const teacher: AuthUser = {
  userId: 'user-1',
  email: 'teacher@example.com',
  fullName: 'Test Teacher',
  role: 'TEACHER',
  mustChangePassword: false,
  teacherId: 'teacher-1',
};

function serviceWithDatabase(db: Database): AttendanceService {
  return new AttendanceService(
    db,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
}

test('computes teacher attendance statistics from records', async () => {
  const rows = [
    { status: 'ON_TIME', actualStart: new Date(), actualEnd: new Date(), lateMinutes: 0 },
    { status: 'LATE', actualStart: new Date(), actualEnd: null, lateMinutes: 10 },
    { status: 'MISSED', actualStart: null, actualEnd: null, lateMinutes: 0 },
    { status: 'MISSING_SIGN_OUT', actualStart: new Date(), actualEnd: null, lateMinutes: 0 },
    { status: 'SCHEDULED', actualStart: null, actualEnd: null, lateMinutes: 0 },
  ];
  const db = {
    select: () => ({ from: () => ({ where: async () => rows }) }),
  } as unknown as Database;

  const stats = await serviceWithDatabase(db).teacherStats(teacher);
  assert.deepEqual(stats, {
    total: 5,
    onTime: 1,
    late: 1,
    completed: 1,
    missed: 1,
    missingSignOut: 1,
    pending: 1,
    attended: 2,
    expected: 4,
    attendancePercentage: 50,
  });
});

test('returns a null percentage when the teacher has no expected lectures', async () => {
  const db = {
    select: () => ({ from: () => ({ where: async () => [] }) }),
  } as unknown as Database;

  const stats = await serviceWithDatabase(db).teacherStats(teacher);
  assert.equal(stats.total, 0);
  assert.equal(stats.attendancePercentage, null);
});

test('requires a teacher profile for teacher statistics', async () => {
  const service = serviceWithDatabase({} as Database);
  await assert.rejects(
    service.teacherStats({ ...teacher, teacherId: undefined }),
    (err) => err instanceof HttpError && err.statusCode === 403,
  );
});

test('blocks teachers from reading another teacher attendance record', async () => {
  const db = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [{ id: 'att-1', teacherId: 'other-teacher', substituteTeacherId: null }],
        }),
      }),
    }),
  } as unknown as Database;

  await assert.rejects(
    serviceWithDatabase(db).getAttendanceById('att-1', teacher),
    (err) => err instanceof HttpError && err.statusCode === 403,
  );
});

test('allows a teacher to read their own attendance record', async () => {
  const record = { id: 'att-1', teacherId: 'teacher-1', substituteTeacherId: null };
  const db = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [record],
        }),
      }),
    }),
  } as unknown as Database;

  const result = await serviceWithDatabase(db).getAttendanceById('att-1', teacher);
  assert.equal(result.id, 'att-1');
});
