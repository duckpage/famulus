/// <reference types="@fastify/session" />

import '@fastify/session';

declare module 'fastify' {
  interface Session {
    /** Whether the user is authenticated */
    authenticated?: boolean;
    /** Whether the user must change their password (forced change on first login) */
    mustChangePassword?: boolean;
    /** The authenticated username */
    username?: string;
  }
}
