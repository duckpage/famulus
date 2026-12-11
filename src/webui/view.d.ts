// Type augmentation: adds reply.view() for our custom Nunjucks plugin, replacing @fastify/view's declaration.
import { FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyReply {
    view(page: string, data?: object, opts?: { layout?: string }): FastifyReply;
  }

  interface FastifyInstance {
    nunjucksEnv: any;
  }
}
