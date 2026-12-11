// Home (/): pagina con l'UI di PI Web in iframe, servita in deploy dallo stesso origin (reverse proxy) cosi' condivide sessione e styling con la webui.
import { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../auth/auth.middleware';

export interface MonitoringRoutesOptions {
  /** URL (relativo all'origin o assoluto) della UI PI Web da incastonare. */
  monitoraggioUrl: string;
}

export const monitoringRoutes: FastifyPluginAsync<MonitoringRoutesOptions> = async function (
  fastify,
  opts
) {
  fastify.get(
    '/',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      return reply.view('monitoring.view.html', {
        authenticated: true,
        active: 'monitoraggio',
        frameUrl: opts.monitoraggioUrl,
      });
    }
  );
};

export default monitoringRoutes;
