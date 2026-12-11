import * as path from 'path';

/** Root of the persistent data volume. */
export function dataDir(): string {
  return process.env.DATA_DIR || '/data';
}

/** Working area used by agent tasks, separate from shared service state. */
export function agentDataDir(): string {
  return process.env.AGENT_DATA_DIR || path.join(dataDir(), 'agent');
}
