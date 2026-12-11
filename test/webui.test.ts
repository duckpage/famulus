// The Web UI routes that exist, and the ones that must not (the removed Actions page and its open webhook).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

test('no Actions page and no open webhook; /health answers', async () => {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'famulus-webui-'));
  const { createWebUiServer } = require('../dist/webui');
  const server = await createWebUiServer({});
  const app = server.getApp();
  try {
    assert.equal((await app.inject({ method: 'GET', url: '/health' })).statusCode, 200);
    assert.equal((await app.inject({ method: 'GET', url: '/actions' })).statusCode, 404);
    assert.equal((await app.inject({ method: 'GET', url: '/actions/list' })).statusCode, 404);
    assert.equal((await app.inject({ method: 'POST', url: '/trigger/1', payload: { text: 'do something' } })).statusCode, 404);
  } finally {
    await app.close();
  }
});
