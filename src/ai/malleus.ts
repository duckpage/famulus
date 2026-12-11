// Malleus' router endpoints (also served by the llama.cpp router): model status and properties, read without loading anything.
export const MALLEUS_DEFAULT_URL = 'http://malleus:8090/v1';
export const MALLEUS_PROVIDER_ID = 'malleus';

export type EngineKind = 'malleus' | 'openai';

/** The engine of an `ai:` section: explicit `engine`, else Malleus when the provider id or URL says so. */
export function engineOf(ai: any): EngineKind {
  if (ai?.engine === 'malleus' || ai?.engine === 'openai') return ai.engine;
  const url = String(ai?.openai_base_url || '');
  return ai?.openai_provider_id === MALLEUS_PROVIDER_ID || /\/\/malleus[:/]/.test(url) ? 'malleus' : 'openai';
}

/** The router endpoints live at the root, the OpenAI API under /v1. */
export function routerRoot(baseUrl: string): string {
  return String(baseUrl || '').trim().replace(/\/+$/, '').replace(/\/v1$/, '');
}

async function getJson(url: string, apiKey?: string, timeoutMs = 4000): Promise<any> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

export type ModelState = 'loaded' | 'loading' | 'unloaded' | 'failed' | 'unknown';

export interface ModelInfo {
  id: string;
  state: ModelState;
  message?: string;
  contextLength?: number;
  vision?: boolean;
  /** The chat template takes enable_thinking: the model has a reasoning switch. */
  reasoning?: boolean;
}

/** One model's entry from GET /models (status, context, modalities); null when the server does not list it. */
export async function fetchModelStatus(baseUrl: string, modelId: string, apiKey?: string): Promise<ModelInfo | null> {
  const body = await getJson(`${routerRoot(baseUrl)}/models`, apiKey);
  const entry = (Array.isArray(body?.data) ? body.data : []).find((m: any) => m?.id === modelId);
  if (!entry) return null;
  const status = entry.status || {};
  const value = typeof status === 'string' ? status : status.value;
  const state: ModelState = ['loaded', 'loading', 'unloaded', 'failed'].includes(value) ? value : 'unknown';
  return {
    id: entry.id,
    state,
    message: status.message,
    contextLength: entry.context_length ?? entry.meta?.n_ctx,
    vision: Array.isArray(entry.architecture?.input_modalities) ? entry.architecture.input_modalities.includes('image') : undefined,
  };
}

/** Status plus GET /props (the chat template) for the form: context window, vision, reasoning. */
export async function fetchModelInfo(baseUrl: string, modelId: string, apiKey?: string): Promise<ModelInfo | null> {
  const info = await fetchModelStatus(baseUrl, modelId, apiKey);
  if (!info) return null;
  try {
    const props = await getJson(`${routerRoot(baseUrl)}/props?model=${encodeURIComponent(modelId)}`, apiKey);
    if (typeof props?.chat_template === 'string') info.reasoning = props.chat_template.includes('enable_thinking');
  } catch {
    // no /props on this server: leave reasoning unknown
  }
  return info;
}

/** The status bar item for the model: loaded = ok, loading or unloaded = waiting (with why), failed = error. */
export function modelStatusItem(info: ModelInfo | null, modelId: string): { state: 'ok' | 'error' | 'unknown'; message: string } {
  if (!info) return { state: 'error', message: `Model ${modelId} is not on the server` };
  switch (info.state) {
    case 'loaded': return { state: 'ok', message: `${modelId} loaded` };
    case 'loading': return { state: 'unknown', message: `${modelId} is loading (30–60 s): requests wait until it is ready` };
    case 'unloaded': return { state: 'unknown', message: `${modelId} is not loaded: the first request loads it (30–60 s)` };
    case 'failed': return { state: 'error', message: `${modelId} failed to load${info.message ? `: ${info.message}` : ''}` };
    default: return { state: 'unknown', message: `${modelId}: status unknown` };
  }
}
