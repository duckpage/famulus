import * as path from 'path';

// Percorso del profilo Pi condiviso: PI_CODING_AGENT_DIR è il contratto ufficiale di PI Web, col fallback a $HOME/.pi/agent per compatibilità con sviluppo locale e deploy precedenti.
export function resolvePiAgentDir(configured?: string): string {
  return configured?.trim()
    || process.env.PI_CODING_AGENT_DIR?.trim()
    || path.join(process.env.HOME || '/root', '.pi', 'agent');
}
