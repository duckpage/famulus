// Custom Nunjucks View Plugin for Fastify: sostituisce @fastify/view, che passa il template come stringa a renderString() e non risolve include/extends.

import fastifyPlugin from 'fastify-plugin';
import * as nunjucks from 'nunjucks';

export interface NunjucksViewOptions {
  /** Directory contenente i template (può essere un array per view multipli) */
  root: string | string[];
  /** Layout di default */
  layout?: string;
  /** Opzioni Nunjucks aggiuntive */
  options?: nunjucks.ConfigureOptions;
}

// Plugin Fastify che registra reply.view() usando Nunjucks direttamente, con supporto a extends/include/from/import.
export const nunjucksView = fastifyPlugin<NunjucksViewOptions>(
  async function (fastify, opts) {
    const viewsDir = opts.root;
    const layout = opts.layout;
    const searchPaths = Array.isArray(viewsDir) ? viewsDir : [viewsDir];

    // Crea l'ambiente Nunjucks con FileSystemLoader (supporta multipli path)
    const env = new nunjucks.Environment(
      new nunjucks.FileSystemLoader(searchPaths),
      {
        autoescape: true,
        noCache: process.env.NODE_ENV !== 'production',
        ...opts.options,
      }
    );

    // Registra reply.view() come metodo custom sul reply
    fastify.decorateReply('view', function (page: string, data: object = {}, viewOpts?: any) {
      try {
        const html = env.render(page, data);
        return this.code(200).type('text/html; charset=utf-8').send(html);
      } catch (err: any) {
        fastify.log.error(`Nunjucks render error for '${page}': ${err.message}`);
        return this.code(500).send(`Template error: ${err.message}`);
      }
    });

    // Rendi l'ambiente disponibile per test e introspezione
    fastify.decorate('nunjucksEnv', env);

    fastify.log.info(`Nunjucks view plugin registered (root: ${searchPaths.join(', ')})`);
  },
  {
    name: 'nunjucks-view',
  }
);
