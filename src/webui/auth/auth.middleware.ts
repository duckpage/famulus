// Web UI — Authentication Middleware: funzioni per proteggere le rotte (requireAuth, requireGuest).

import { FastifyRequest, FastifyReply } from 'fastify';

// Middleware che richiede l'autenticazione: reindirizza a /login, o a /login-change se la password va cambiata.
export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const session = request.session;

  if (!session || !session.authenticated) {
    return reply.redirect('/login');
  }

  // Se l'utente deve cambiare password, reindirizza (a meno che non sia già sulla pagina di cambio)
  if (session.mustChangePassword && !request.url.startsWith('/login-change')) {
    return reply.redirect('/login-change');
  }
}

// Middleware per le pagine di login: se l'utente è già autenticato, reindirizza alla home.
export async function requireGuest(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const session = request.session;

  if (session && session.authenticated) {
    if (session.mustChangePassword) {
      return reply.redirect('/login-change');
    }
    return reply.redirect('/');
  }
}
