// Rotte pagina Azioni (portato da webui/app.py + JS inline di actions.html): senza il modulo actions che attiva il poll, la pagina resta comunque utilizzabile per configurare azioni e webhook.
import { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../auth/auth.middleware';
import { logger } from '../../utils/logger';

// Callback built-in (stessa lista del vecchio tasks/action.py, estendibile dai fork quando il modulo task verra' portato in TS).
export const BUILTIN_CALLBACKS: Array<{ value: string; label: string }> = [
  { value: 'note', label: 'Nota nel chatter' },
  { value: 'notify', label: 'Notifica utenti' },
  { value: 'stage', label: 'Cambia stage' },
  { value: 'create_record', label: 'Crea record' },
  { value: 'upload_attachment', label: 'Allega file' },
  { value: 'enqueue_task', label: 'Accoda task (con allegati)' },
];

export interface ActionsRoutesOptions {
  /** DatabaseModule dell'agente, se disponibile */
  db: () => any | null;
}

function toSnake(a: any) {
  return {
    id: a.id,
    name: a.name,
    trigger_type: a.triggerType ?? a.trigger_type,
    trigger_conf: a.triggerConf ?? a.trigger_conf ?? {},
    prompt: a.prompt,
    callback_type: a.callbackType ?? a.callback_type,
    callback_conf: a.callbackConf ?? a.callback_conf ?? {},
    active: a.active,
  };
}

export const actionsRoutes: FastifyPluginAsync<ActionsRoutesOptions> = async function (
  fastify,
  opts
) {
  fastify.get(
    '/actions',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      return reply.view('actions.view.html', {
        authenticated: true,
        active: 'actions',
        callbacks: BUILTIN_CALLBACKS,
      });
    }
  );

  fastify.get('/actions/list', { preHandler: [requireAuth] }, async () => {
    const db = opts.db();
    if (!db) return { actions: [] };
    try {
      const actions = await db.getActions();
      return { actions: actions.map(toSnake) };
    } catch (err) {
      logger.warning(`actions/list: errore DB: ${err}`);
      return { actions: [] };
    }
  });

  fastify.post('/actions/save', { preHandler: [requireAuth] }, async (request) => {
    const db = opts.db();
    if (!db) return { ok: false, error: 'Database non disponibile' };

    const form = request.body as Record<string, string>;
    const actionId = form.id ? parseInt(form.id, 10) : undefined;

    const triggerConf: Record<string, any> = {};
    if (form.trigger_model) triggerConf.model = form.trigger_model;
    if (form.trigger_conf_stage) triggerConf.stage = form.trigger_conf_stage;
    if (form.trigger_conf_interval_minutes) {
      triggerConf.interval_minutes = parseInt(form.trigger_conf_interval_minutes, 10);
    }

    const callbackConf: Record<string, any> = {};
    if (form.callback_model) callbackConf.model = form.callback_model;
    if (form.callback_stage) callbackConf.stage = form.callback_stage;
    if (form.callback_task) callbackConf.task_kind = form.callback_task;

    try {
      const id = await db.saveAction(
        (form.name || '').trim() || 'Senza nome',
        form.trigger_type || 'mention',
        form.prompt || '',
        form.callback_type || 'note',
        triggerConf,
        callbackConf,
        form.active === '1' || form.active === 'on' || form.active === 'true',
        actionId
      );
      return { ok: true, id };
    } catch (err: any) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  fastify.post(
    '/actions/:actionId/delete',
    { preHandler: [requireAuth] },
    async (request) => {
      const db = opts.db();
      const actionId = parseInt((request.params as any).actionId, 10);
      if (db) {
        try {
          await db.deleteAction(actionId);
        } catch (err: any) {
          return { ok: false, error: String(err?.message || err) };
        }
      }
      return { ok: true };
    }
  );

  // Webhook: nessuna auth (stesso contratto della versione Python), proteggere tramite rete/ingress se esposto.
  fastify.post('/trigger/:actionId', async (request, reply) => {
    const db = opts.db();
    if (!db) {
      return reply.code(503).send({ ok: false, error: 'Database non disponibile' });
    }
    const actionId = parseInt((request.params as any).actionId, 10);
    let action: any;
    try {
      action = await db.getAction(actionId);
    } catch {
      action = null;
    }
    if (!action || !action.active) {
      return { ok: false, error: 'Azione non trovata o disattiva' };
    }
    const body = (request.body as any) || {};
    const payload = JSON.stringify({ action_id: actionId, event: body }, null, 2);
    try {
      const taskId = await db.enqueueTask(
        'action',
        `Webhook: ${action.name}`,
        undefined,
        undefined,
        payload
      );
      return { ok: true, task_id: taskId };
    } catch (err: any) {
      return { ok: false, error: String(err?.message || err) };
    }
  });
};

export default actionsRoutes;
