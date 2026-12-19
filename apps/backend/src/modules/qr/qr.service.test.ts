import test from 'node:test';
import assert from 'node:assert/strict';
import { QrService } from './qr.service';
import type { Database } from '../../database/db';
import { HttpError } from '../../common/http-error';

interface QrRow {
  id: string;
  classroomId: string;
  scheduleId: string;
  usedAt: Date | null;
  expiresAt: Date;
}

function fakeDb(row: QrRow | null, affectedRows = 1): Database {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (row ? [row] : []),
        }),
      }),
    }),
    update: () => ({
      set: () => ({
        where: async () => [{ affectedRows }],
      }),
    }),
  } as unknown as Database;
}

function row(overrides: Partial<QrRow> = {}): QrRow {
  return {
    id: 'qr-1',
    classroomId: 'room-1',
    scheduleId: 'sched-1',
    usedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    ...overrides,
  };
}

test('consumes a valid QR token and returns its classroom', async () => {
  const service = new QrService(fakeDb(row()));
  const classroomId = await service.consume('BVA:abc', 'sched-1', 'user-1');
  assert.equal(classroomId, 'room-1');
});

test('rejects a replayed QR token', async () => {
  const service = new QrService(fakeDb(row({ usedAt: new Date() })));
  await assert.rejects(
    service.consume('abc', 'sched-1'),
    (err) => err instanceof HttpError && err.statusCode === 409,
  );
});

test('rejects an expired QR token', async () => {
  const service = new QrService(fakeDb(row({ expiresAt: new Date(Date.now() - 1_000) })));
  await assert.rejects(
    service.consume('abc', 'sched-1'),
    (err) => err instanceof HttpError && err.statusCode === 400,
  );
});

test('rejects an unknown QR token', async () => {
  const service = new QrService(fakeDb(null));
  await assert.rejects(
    service.consume('abc', 'sched-1'),
    (err) => err instanceof HttpError && err.statusCode === 400,
  );
});

test('rejects when the token was consumed concurrently', async () => {
  const service = new QrService(fakeDb(row(), 0));
  await assert.rejects(
    service.consume('abc', 'sched-1'),
    (err) => err instanceof HttpError && err.statusCode === 409,
  );
});
