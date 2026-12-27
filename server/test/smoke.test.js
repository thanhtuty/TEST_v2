import assert from 'node:assert/strict';
import test from 'node:test';
import { smoke } from '../scripts/smoke.js';

test('deployment smoke rejects a healthy process without a connected database', async () => {
  await assert.rejects(smoke('https://staging.example.test', {
    fetchImpl: async () => new Response(JSON.stringify({ status: 'ok', database: 'disconnected' }), { status: 200 }),
  }), /database must be connected/);
});

test('deployment smoke rejects remote HTTP and credentials embedded in a URL', async () => {
  await assert.rejects(smoke('http://staging.example.test'), /HTTPS/);
  await assert.rejects(smoke('https://name:password@staging.example.test'), /credentials/);
});
