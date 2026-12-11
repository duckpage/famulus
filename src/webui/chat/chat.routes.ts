// Rotta compat Chat: la pagina Chat e' stata sostituita da PI Web (home /), /chat resta come redirect per chi ce l'ha nei preferiti.
import { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../auth/auth.middleware';

export const chatRoutes: FastifyPluginAsync = async function (fastify) {
  fastify.get(
    '/chat',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      return reply.redirect('/');
    }
  );
};

export default chatRoutes;
