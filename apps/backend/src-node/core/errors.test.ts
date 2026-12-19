import test from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { errorHandler, HttpError } from './errors';

function fakeReply() {
  return {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    send(body: unknown) {
      this.body = body;
      return this;
    },
  };
}

function fakeRequest() {
  return {
    url: '/api/test',
    log: { error() {} },
  };
}

test('keeps HttpError status and message', async () => {
  const reply = fakeReply();
  await errorHandler(
    new HttpError(404, 'Teacher not found'),
    fakeRequest() as unknown as FastifyRequest,
    reply as unknown as FastifyReply,
  );
  assert.equal(reply.statusCode, 404);
  assert.deepEqual(reply.body, {
    success: false,
    statusCode: 404,
    message: 'Teacher not found',
    path: '/api/test',
    timestamp: (reply.body as { timestamp: string }).timestamp,
  });
});

test('maps duplicate database records to 409', async () => {
  const reply = fakeReply();
  const error = Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' });
  await errorHandler(
    error,
    fakeRequest() as unknown as FastifyRequest,
    reply as unknown as FastifyReply,
  );
  assert.equal(reply.statusCode, 409);
  assert.equal((reply.body as { message: string }).message, 'A record with these details already exists');
});

test('hides unexpected error details behind a 500', async () => {
  const reply = fakeReply();
  await errorHandler(
    new Error('database password leaked'),
    fakeRequest() as unknown as FastifyRequest,
    reply as unknown as FastifyReply,
  );
  assert.equal(reply.statusCode, 500);
  assert.equal((reply.body as { message: string }).message, 'An unexpected error occurred');
});
