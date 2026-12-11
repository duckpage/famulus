// Status bar of the Web UI: the AI check, every module with a statusLabel, and providers registered with registerStatusProvider.
import { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../auth/auth.middleware';
import { fetchModelStatus, modelStatusItem } from '../../ai/malleus';

export interface ServiceStatus {
  id: string;
  label: string;
  state: 'ok' | 'error' | 'unknown';
  message?: string;
}

export type StatusProvider = () => ServiceStatus | Promise<ServiceStatus>;

const providers: Map<string, StatusProvider> = new Map();

// Registra un provider di stato extra (es. dal fork, per Gitea): sostituisce un provider precedente con lo stesso id.
export function registerStatusProvider(id: string, provider: StatusProvider): void {
  providers.set(id, provider);
}

export function unregisterStatusProvider(id: string): boolean {
  return providers.delete(id);
}

export function clearStatusProviders(): void {
  providers.clear();
}

export interface StatusRoutesOptions {
  /** Stato del test connessione AI: {state, message}; 'inactive' se non c'e' agente nello stesso processo. */
  aiCheck: { state: string; message: string };
  agent?: { modules: Map<string, any> } | null;
  /** With Malleus: the model whose status the bar shows. */
  engine?: { kind: string; baseUrl: string; modelId: string; apiKey?: string } | null;
}

// The model status, cached briefly: every open page polls the bar.
let modelCache: { at: number; item: ServiceStatus } | null = null;
async function modelStatus(engine: NonNullable<StatusRoutesOptions['engine']>): Promise<ServiceStatus> {
  if (modelCache && Date.now() - modelCache.at < 5000) return modelCache.item;
  let item: ServiceStatus;
  try {
    const info = await fetchModelStatus(engine.baseUrl, engine.modelId, engine.apiKey);
    item = { id: 'model', label: 'Malleus', ...modelStatusItem(info, engine.modelId) };
  } catch (exc: any) {
    item = { id: 'model', label: 'Malleus', state: 'error', message: `Malleus unreachable: ${exc?.message || exc}` };
  }
  modelCache = { at: Date.now(), item };
  return item;
}

export const statusRoutes: FastifyPluginAsync<StatusRoutesOptions> = async function (fastify, opts) {
  fastify.get('/status/services', { preHandler: [requireAuth] }, async () => {
    const services: ServiceStatus[] = [];

    if (opts.aiCheck.state !== 'inactive') {
      const state = opts.aiCheck.state === 'testing' ? 'unknown' : (opts.aiCheck.state as ServiceStatus['state']);
      services.push({ id: 'ai', label: 'AI', state, message: opts.aiCheck.message });
    }

    if (opts.engine?.kind === 'malleus' && opts.engine.modelId) services.push(await modelStatus(opts.engine));

    // Every module that declares a status label.
    for (const mod of opts.agent?.modules?.values() || []) {
      if (!mod.statusLabel) continue;
      services.push({ id: mod.name, label: mod.statusLabel, ...mod.getHealthStatus() });
    }

    for (const [id, provider] of providers) {
      try {
        services.push(await provider());
      } catch (exc: any) {
        services.push({ id, label: id, state: 'error', message: exc?.message || String(exc) });
      }
    }

    return { services };
  });
};

export default statusRoutes;
