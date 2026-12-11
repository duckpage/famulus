// Consult: the internal endpoint the Pi extension calls (token, localhost only) and the log for the Web UI.
import * as fs from 'fs';
import { timingSafeEqual } from 'crypto';
import { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../auth/auth.middleware';
import { CONSULT } from '../../consult/consult';
import { consultEndpointPath } from '../../consult/endpoint';
import { resolvePiAgentDir } from '../../ai/agent-dir';
import { registerStatusProvider } from '../status/status.routes';

export interface ConsultRoutesOptions {
  agentDir?: string;
  /** The port this server listens on: written for the Pi extension, which cannot know it. */
  port?: number;
}

function readToken(agentDir: string): string {
  try {
    return String(JSON.parse(fs.readFileSync(consultEndpointPath(agentDir), 'utf8')).token || '');
  } catch {
    return '';
  }
}

function sameToken(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

export const consultRoutes: FastifyPluginAsync<ConsultRoutesOptions> = async (app, opts) => {
  const agentDir = resolvePiAgentDir(opts.agentDir);
  const endpointFile = consultEndpointPath(agentDir);
  const token = readToken(agentDir);
  if (token && opts.port) {
    fs.writeFileSync(endpointFile, JSON.stringify({ url: `http://127.0.0.1:${opts.port}/internal/consult`, token }) + '\n', { mode: 0o600 });
  }

  // Visible whenever it is on: questions leave the machine, the team must know.
  if (CONSULT.cloudModel) registerStatusProvider('consult', () => ({
    id: 'consult',
    label: `Cloud consult (${CONSULT.cloudModel})`,
    state: CONSULT.enabled ? (CONSULT.paused ? 'unknown' : 'ok') : 'error',
    message: CONSULT.paused ? 'paused by the owner' : CONSULT.enabled ? 'generic questions only' : 'local model not configured',
  }));

  // No route at all when the feature is off.
  if (CONSULT.cloudModel) app.post('/internal/consult', async (request, reply) => {
    const ip = request.socket.remoteAddress || '';
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)) return reply.code(403).send({ error: 'local only' });
    const auth = String(request.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!sameToken(auth, readToken(agentDir))) return reply.code(401).send({ error: 'bad token' });
    const body = (request.body || {}) as Record<string, any>;
    const result = await CONSULT.consult({
      question: String(body.question || ''),
      context: String(body.context || ''),
      source: 'tool',
      session: body.session ? String(body.session) : undefined,
    });
    return result;
  });

  app.get('/consult/recent', { preHandler: [requireAuth] }, async () => ({
    enabled: CONSULT.enabled,
    paused: CONSULT.paused,
    model: CONSULT.cloudModel,
    items: await CONSULT.recent(50),
  }));
};
