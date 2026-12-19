import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { HttpError, forbidden, unauthorized } from '../../src/common/http-error';

export { HttpError, forbidden, unauthorized };

/**
 * Normalizes HttpError and Fastify/validation errors into a consistent JSON envelope.
 */
export async function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  let status = 500;
  let message = 'An unexpected error occurred';
  let errors: unknown;
  let logged: Error | undefined;

  const anyErr = error as unknown as {
    getStatus?: () => number;
    getResponse?: () => unknown;
    statusCode?: number;
    code?: string;
    validation?: unknown;
    message?: string;
  };

  if (typeof anyErr?.getStatus === 'function') {
    status = anyErr.getStatus();
    const body = anyErr.getResponse?.();
    if (typeof body === 'string') {
      message = body;
    } else if (body && typeof body === 'object') {
      const b = body as Record<string, unknown>;
      message = Array.isArray(b.message)
        ? (b.message as string[]).join(', ')
        : ((b.message as string) ?? anyErr.message ?? message);
      errors = b.errors ?? (Array.isArray(b.message) ? b.message : undefined);
    } else if (anyErr.message) {
      message = anyErr.message;
    }
  } else if (error instanceof HttpError) {
    status = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (anyErr?.code === 'ER_DUP_ENTRY') {
    status = 409;
    message = 'A record with these details already exists';
  } else if (anyErr?.code === 'ER_ROW_IS_REFERENCED_2') {
    status = 409;
    message = 'This record is still in use and cannot be changed or removed';
  } else if (anyErr?.code === 'ER_NO_REFERENCED_ROW_2') {
    status = 400;
    message = 'A referenced record does not exist';
  } else if (typeof anyErr?.statusCode === 'number') {
    status = anyErr.statusCode;
    message = anyErr.message ?? message;
    if (anyErr.validation) errors = anyErr.validation;
  } else {
    logged = error;
  }

  if (status >= 500) {
    message = 'An unexpected error occurred';
    errors = undefined;
    logged = logged ?? error;
  }

  if (logged) request.log.error({ err: logged }, 'Unhandled error');

  reply.status(status).send({
    success: false,
    statusCode: status,
    message,
    ...(errors ? { errors } : {}),
    path: request.url,
    timestamp: new Date().toISOString(),
  });
}
