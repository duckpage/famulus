// Rotte pagina Log (portate da webui/app.py del progetto Python): /logs/stream rigioca lo storico del broadcaster e poi accoda le righe live del logger winston.
import { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../auth/auth.middleware';
import { logBroadcaster } from '../streaming';
import { sseStream } from '../sse';

export const logsRoutes: FastifyPluginAsync = async function (fastify) {
  fastify.get(
    '/logs',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      return reply.view('logs.view.html', {
        authenticated: true,
        active: 'logs',
      });
    }
  );

  fastify.get(
    '/logs/stream',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      sseStream(request, reply, logBroadcaster);
    }
  );
};

export default logsRoutes;
