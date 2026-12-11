// Registro delle attivita' dell'agente (portato da activity.py): con DatabaseModule collegato persiste su agent_tasks, altrimenti resta solo in-memory.
import { logger } from './utils/logger';

// Tipi di attivita' tracciati (cosa sta facendo l'agent).
export const KIND_EMBEDDING = 'embedding';
export const KIND_LLM = 'llm';

// Stati di un'attivita'.
export const STATUS_RUNNING = 'running';
export const STATUS_DONE = 'done';
export const STATUS_ERROR = 'error';

export interface ActivityItem {
  id: number;
  kind: string;
  reference: string;
  status: string;
  startedAt: Date | null;
  finishedAt: Date | null;
  progress?: string | null;
}

class ActivityRegistry {
  private db: any = null;
  private maxlen = 10;
  // Fallback in-memory (usato solo senza DB)
  private running: Map<number, ActivityItem> = new Map();
  private history: ActivityItem[] = [];
  private counter = 0;

  setDb(db: any): void {
    this.db = db;
  }

  getDb(): any {
    return this.db;
  }

  /** Apre un'attivita' (in esecuzione). Ritorna l'id per chiuderla. */
  async start(kind: string, reference: string): Promise<number> {
    if (this.db) {
      try {
        return await this.db.enqueueTask(kind, reference);
      } catch (err) {
        logger.warning(`ActivityRegistry.start: DB non disponibile, fallback in-memory: ${err}`);
        this.db = null;
      }
    }
    return this.startMemory(kind, reference);
  }

  // Come start() ma marca subito come running (per attivita' sincrone tipo embedding che non passano dalla coda pending).
  async startRunning(kind: string, reference: string): Promise<number> {
    if (this.db) {
      try {
        const taskId = await this.db.enqueueTask(kind, reference);
        await this.db.dequeueTaskById(taskId);
        return taskId;
      } catch (err) {
        logger.warning(`ActivityRegistry.startRunning: DB non disponibile, fallback in-memory: ${err}`);
        this.db = null;
      }
    }
    return this.startMemory(kind, reference, STATUS_RUNNING);
  }

  /** Chiude un'attivita'. */
  async finish(activityId: number, status: string = STATUS_DONE, error?: string | null): Promise<void> {
    if (this.db) {
      try {
        await this.db.finishTask(activityId, status, error ?? undefined);
        return;
      } catch (err) {
        logger.warning(`ActivityRegistry.finish: DB non disponibile, fallback in-memory: ${err}`);
        this.db = null;
      }
    }
    const item = this.running.get(activityId);
    if (item === undefined) return;
    this.running.delete(activityId);
    item.status = status;
    item.finishedAt = new Date();
    this.history.unshift(item);
    if (this.history.length > this.maxlen) this.history.pop();
  }

  /** Attivita' in esecuzione + storico recente. */
  list(limit: number = 10): ActivityItem[] {
    if (this.db) {
      // La versione DB si usa dal route (async); qui solo il contenuto in-memory corrente.
    }
    const out: ActivityItem[] = [];
    for (const item of this.running.values()) out.push(item);
    out.push(...this.history.slice(0, limit - out.length));
    return out.slice(0, limit);
  }

  /** Lista asincrona: usa il DB se disponibile (persistito), altrimenti in-memory. */
  async listAsync(limit: number = 10): Promise<ActivityItem[]> {
    if (this.db) {
      try {
        const rows: any[] = await this.db.loadRecentTasks(limit);
        return rows.map((r) => ({
          id: r.id,
          kind: r.kind,
          reference: r.reference,
          status: r.status,
          startedAt: r.startedAt ? new Date(r.startedAt) : null,
          finishedAt: r.finishedAt ? new Date(r.finishedAt) : null,
          progress: r.progress ?? null,
        }));
      } catch (err) {
        logger.warning(`ActivityRegistry.list: DB non disponibile, fallback in-memory: ${err}`);
        this.db = null;
      }
    }
    return this.list(limit);
  }

  private startMemory(kind: string, reference: string, status: string = STATUS_RUNNING): number {
    this.counter += 1;
    const item: ActivityItem = {
      id: this.counter,
      kind,
      reference,
      status,
      startedAt: new Date(),
      finishedAt: null,
    };
    if (status === STATUS_RUNNING) this.running.set(this.counter, item);
    else {
      this.history.unshift(item);
      if (this.history.length > this.maxlen) this.history.pop();
    }
    return this.counter;
  }
}

export const ACTIVITY_REGISTRY = new ActivityRegistry();
