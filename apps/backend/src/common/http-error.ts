export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly errors?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function badRequest(message: string, errors?: unknown): HttpError {
  return new HttpError(400, message, errors);
}
export function unauthorized(message = 'Unauthorized'): HttpError {
  return new HttpError(401, message);
}
export function forbidden(message = 'You do not have permission to perform this action'): HttpError {
  return new HttpError(403, message);
}
export function notFound(message: string): HttpError {
  return new HttpError(404, message);
}
export function conflict(message: string): HttpError {
  return new HttpError(409, message);
}
