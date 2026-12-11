// The consult service refuses before any network call when it is off, paused, or the question carries data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConsultService, parseCloudConfig, type ConsultEvent } from '../dist/consult/consult';

const LOCAL = { baseUrl: 'http://127.0.0.1:9/v1', modelId: 'local', apiKey: '' };

test('ai.cloud without model_id is off', () => {
  assert.equal(parseCloudConfig(undefined), undefined);
  assert.equal(parseCloudConfig({ provider: 'anthropic', model_id: '' }), undefined);
});

test('ai.cloud defaults', () => {
  const cfg = parseCloudConfig({ model_id: 'm' })!;
  assert.equal(cfg.provider, 'openai');
  assert.equal(cfg.maxPerHour, 10);
  assert.equal(cfg.maxPerSession, 3);
  assert.equal(cfg.maxQuestionChars, 1500);
  assert.equal(cfg.autoEscalate, true);
  assert.equal(cfg.timeoutMs, 120000);
});

test('not configured: refused, never enabled', async () => {
  const s = new ConsultService();
  s.configure(undefined, LOCAL);
  assert.equal(s.enabled, false);
  assert.equal((await s.consult({ question: 'How to approach this?', source: 'tool' })).status, 'error');
});

test('cloud set but no local model: not enabled', () => {
  const s = new ConsultService();
  s.configure(parseCloudConfig({ model_id: 'm' }), undefined);
  assert.equal(s.enabled, false);
});

test('paused by the owner: refused', async () => {
  const s = new ConsultService();
  s.configure(parseCloudConfig({ model_id: 'm' }), LOCAL);
  s.paused = true;
  assert.equal((await s.consult({ question: 'How to approach this?', source: 'tool' })).status, 'paused');
});

test('a question with data is blocked, and observers see it', async () => {
  const s = new ConsultService();
  s.configure(parseCloudConfig({ model_id: 'm' }), LOCAL);
  const seen: ConsultEvent[] = [];
  const stop = s.onConsult((e) => { seen.push(e); });
  const r = await s.consult({ question: 'Write to mario.rossi@example.com?', source: 'tool', session: 's1' });
  assert.equal(r.status, 'blocked');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].result.status, 'blocked');
  stop();
  await s.consult({ question: 'Write to mario.rossi@example.com?', source: 'tool' });
  assert.equal(seen.length, 1);
});

test('the local check fails closed: nothing is sent when it cannot run', async () => {
  const s = new ConsultService();
  s.configure(parseCloudConfig({ model_id: 'm', base_url: 'http://127.0.0.1:9/v1', timeout_seconds: 2 }), LOCAL);
  const r = await s.consult({ question: 'How should I approach a quote when the variant is unclear?', source: 'tool' });
  assert.notEqual(r.status, 'answered');
});
