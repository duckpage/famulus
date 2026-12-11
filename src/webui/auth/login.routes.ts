// Web UI — Login Routes: login, cambio password obbligatorio, logout.

import { FastifyPluginAsync } from 'fastify';
import { loginController, DEFAULT_PASSWORD } from './login.controller';
import { requireGuest } from './auth.middleware';

export const loginRoutes: FastifyPluginAsync = async function (fastify) {
  // --- GET /login — mostra form di login ---
  fastify.get(
    '/login',
    { preHandler: [requireGuest] },
    async (request, reply) => {
      return reply.view('login.view.html', { error: null });
    }
  );

  // --- POST /login — elabora login ---
  fastify.post('/login', async (request, reply) => {
    const body = request.body as { password?: string };
    const password = body?.password?.trim() || '';

    if (await loginController.validatePassword(password)) {
      request.session.authenticated = true;
      request.session.username = 'admin';

      // Se la password è "admin" o è richiesto il cambio, forza il cambio password
      if (await loginController.isDefaultPassword() || await loginController.getMustChange()) {
        request.session.mustChangePassword = true;
        request.session.save();
        return reply.redirect('/login-change');
      }

      request.session.mustChangePassword = false;
      request.session.save();
      return reply.redirect('/');
    }

    // Password errata — mostra form con errore
    return reply.view('login.view.html', { error: 'Password errata. Riprova.' });
  });

  // --- GET /login-change — mostra form di cambio password ---
  fastify.get('/login-change', async (request, reply) => {
    // Deve essere autenticato e avere il flag mustChangePassword
    if (!request.session.authenticated) {
      return reply.redirect('/login');
    }
    if (!request.session.mustChangePassword) {
      return reply.redirect('/');
    }

    return reply.view('login-change.view.html', { authenticated: true, error: null });
  });

  // --- POST /login-change — elabora cambio password ---
  fastify.post('/login-change', async (request, reply) => {
    if (!request.session.authenticated || !request.session.mustChangePassword) {
      return reply.redirect('/');
    }

    const body = request.body as { password?: string; confirm_password?: string };
    const password = body?.password || '';
    const confirmPassword = body?.confirm_password || '';

    // Validazione
    if (!password) {
      return reply.view('login-change.view.html', { authenticated: true, error: 'La password non può essere vuota.' });
    }

    if (password.length < 4) {
      return reply.view('login-change.view.html', {
        authenticated: true,
        error: 'La password deve essere lunga almeno 4 caratteri.',
      });
    }

    if (password !== confirmPassword) {
      return reply.view('login-change.view.html', { authenticated: true, error: 'Le password non corrispondono.' });
    }

    if (password === DEFAULT_PASSWORD) {
      return reply.view('login-change.view.html', {
        authenticated: true,
        error: 'La password "admin" è riservata. Scegline un\'altra.',
      });
    }

    // Aggiorna password e rimuove flag di cambio obbligatorio
    await loginController.changePassword(password);
    request.session.mustChangePassword = false;
    request.session.save();

    return reply.redirect('/');
  });

  // --- GET /logout — distrugge sessione ---
  fastify.get('/logout', async (request, reply) => {
    request.session.destroy();
    return reply.redirect('/login');
  });
};

export default loginRoutes;
