import { FastifyReply, FastifyRequest } from 'fastify';

/**
 * Mirrors Nest's TransformInterceptor: wraps plain successes in
 * `{ success: true, data }`, leaves strings/buffers (CSV, files) and already
 * enveloped payloads (including error envelopes) untouched.
 */
export async function transformHook(
  _request: FastifyRequest,
  _reply: FastifyReply,
  payload: unknown,
): Promise<unknown> {
  if (typeof payload === 'string' || Buffer.isBuffer(payload)) return payload;
  if (payload && typeof payload === 'object' && 'success' in (payload as object)) {
    return payload;
  }
  return { success: true, data: payload };
}
