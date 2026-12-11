// Web UI — Core Routes Registry: registra le route core (auth) su un'istanza Fastify, usato da createWebUiServer() o direttamente da progetti esterni.

import { FastifyInstance } from 'fastify';
import { loginRoutes } from '../auth/login.routes';
import { logger } from '../../utils/logger';

export interface CoreRoutesOptions {
  /** Percorso del file di configurazione YAML (per i dati della dashboard) */
  configPath?: string;
}

// Registra le route core (auth + dashboard) su un'istanza Fastify esistente (deve già avere i plugin registrati).
export async function registerCoreRoutes(
  server: FastifyInstance,
  options: CoreRoutesOptions = {}
): Promise<void> {
  // Auth routes: /login, /login-change, /logout
  await server.register(loginRoutes);


  logger.info('Core routes registered: /login, /login-change, /logout');
}
