// Broadcaster per lo streaming SSE dei log (/logs/stream): ring buffer + subscriber live.
import * as winston from 'winston';
import Transport from 'winston-transport';
import * as os from 'os';

export interface LogEntry {
  ts: string;
  level: string;
  message: string;
}

// Ring buffer con notifica sincrona dei listener: in Node non c'e' il problema thread-safe della versione Python, tutto gira nello stesso event loop.
export class EventBroadcaster<T> {
  private history: T[] = [];
  private listeners = new Set<(e: SseEvent) => void>();
  private capacity: number;

  constructor(capacity: number = 1000) {
    this.capacity = capacity;
  }

  emit(entry: T): void {
    this.history.push(entry);
    if (this.history.length > this.capacity) this.history.shift();
    const event: SseEvent = { data: entry, event: undefined };
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(event);
      } catch {
        // un listener rotto non deve fermare gli altri
      }
    }
  }

  getHistory(): T[] {
    return [...this.history];
  }

  clear(): void {
    this.history = [];
  }

  // Attende l'evento successivo: risolve con {data, event}, oppure {data: null} dopo timeoutMs (keep-alive).
  next(timeoutMs: number): Promise<{ data: T | null; event?: string }> {
    return new Promise((resolve) => {
      let settled = false;
      const listener = (e: SseEvent) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ data: e.data as T, event: e.event });
      };
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ data: null, event: undefined });
      }, timeoutMs);
      const cleanup = () => {
        this.listeners.delete(listener);
        clearTimeout(timer);
      };
      this.listeners.add(listener);
    });
  }

  listenerCount(): number {
    return this.listeners.size;
  }
}

// Un evento SSE opzionalmente nominato (es. "end")
export interface SseEvent {
  data: any;
  event?: string;
}

export class LogBroadcaster extends EventBroadcaster<LogEntry> {
  constructor(capacity: number = 1000) {
    super(capacity);
  }
}

// Winston transport che inietta ogni record di log nel LogBroadcaster, con formato riga identico a quello della console.
class LogBroadcasterTransport extends Transport {
  constructor(private broadcaster: LogBroadcaster) {
    super({ name: 'sse-log-broadcaster' });
    this.name = 'sse-log-broadcaster'; // evita l'avviso "legacy transport" di winston
  }


  log(info: any, callback: () => void): void {
    const level: string = info.level || 'info';
    const meta: Record<string, any> = {};
    for (const [k, v] of Object.entries(info)) {
      if (['level', 'message', 'timestamp', 'splat'].includes(k)) continue;
      meta[k] = v;
    }
    const metaStr = Object.keys(meta).length ? ' ' + JSON.stringify(meta) : '';
    const ts = info.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19);
    this.broadcaster.emit({
      ts: new Date().toISOString(),
      level,
      message: `${ts} [${level}] ${info.message}${metaStr}`,
    });
    callback();
  }
}

/** Singleton condiviso: un solo broadcaster per processo. */
export const logBroadcaster = new LogBroadcaster();

// Aggancia il winston transport al logger (idempotente); da chiamare all'avvio della Web UI.
let transportInstalled = false;
export function installLogTransport(logger: winston.Logger): void {
  if (transportInstalled) return;
  transportInstalled = true;
  logger.add(new LogBroadcasterTransport(logBroadcaster));
}

export function hostname(): string {
  return os.hostname();
}
