import 'fastify';
import type { Role } from '../../src/common/types/auth.types';

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Skip authentication for this route. */
    public?: boolean;
    /** Restrict the route to these roles (authentication still required). */
    roles?: readonly Role[];
  }
}
