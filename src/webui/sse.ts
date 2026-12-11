// Helper per risposte Server-Sent Events in Fastify (usato da /logs/stream).
import { FastifyReply, FastifyRequest } from 'fastify';
import { EventBroadcaster } from './streaming';

export function sseStream<T>(
  request: FastifyRequest,
  reply: FastifyReply,
  broadcaster: EventBroadcaster<T> | null | undefined,
  keepAliveMs: number = 15000
): void {
  reply.hijack();
  const raw = reply.raw;

  raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const write = (chunk: string) => {
    try {
      if (!raw.writableEnded) raw.write(chunk);
    } catch {
      // cliente disconnesso: la gestione e' sul 'close'
    }
  };

  // Broadcaster assente (es. webui senza agente): chiudi subito
  if (!broadcaster) {
    write('event: end\ndata: {}\n\n');
    raw.end();
    return;
  }

  for (const entry of broadcaster.getHistory()) {
    write(`data: ${JSON.stringify(entry)}\n\n`);
  }

  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      raw.end();
    } catch {
      // gia' chiuso
    }
  };

  request.raw.on('close', stop);

  (async () => {
    while (!stopped) {
      const { data } = await broadcaster.next(keepAliveMs);
      if (stopped) break;
      if (data === null) {
        write(': keep-alive\n\n');
      } else {
        write(`data: ${JSON.stringify(data)}\n\n`);
      }
    }
  })().catch(stop);
}
