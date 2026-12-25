// The two real adapters, tested against a server in this process that writes down what it gets.

import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { ANSWER, SYSTEM } from '../lib/ask.ts';
import { chooseModel } from '../lib/models.ts';

type Call = { path?: string; headers: http.IncomingHttpHeaders; body: unknown };
let calls: Call[] = [];
let reply: { status?: number; body: unknown };

const server = http.createServer(async (request, response) => {
  const body = JSON.parse((await request.toArray()).join(''));
  calls.push({ path: request.url, headers: request.headers, body });
  response.writeHead(reply.status ?? 200, { 'content-type': 'application/json', 'retry-after-ms': '1' });
  response.end(JSON.stringify(reply.body));
});
let address: string;
before(async () => {
  await once(server.listen(0, '127.0.0.1'), 'listening');
  address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.ANTHROPIC_BASE_URL = address;
  process.env.ANTHROPIC_API_KEY = 'a pretend key';
});
after(() => server.close());

const question = { system: SYSTEM, words: 'Two doors for Sam', schema: ANSWER };
const send = async (settings: Record<string, string>, body: unknown, status = 200) => {
  calls = [];
  reply = { status, body };
  return chooseModel(settings).answer(question);
};

test('Claude gets exactly this request, and its text comes back', async () => {
  const settings = { ANTHROPIC_API_KEY: 'a pretend key' };
  const content = [
    { type: 'thinking', thinking: '', signature: '' },
    { type: 'text', text: '{"ok":1}' },
  ];
  assert.equal(await send(settings, { content, stop_reason: 'end_turn' }), '{"ok":1}');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/v1/messages');
  assert.equal(calls[0].headers.authorization, 'Bearer a pretend key');
  assert.deepEqual(calls[0].body, {
    model: 'claude-haiku-5-5',
    max_tokens: 16_000,
    system: SYSTEM,
    messages: [{ role: 'user', content: 'Two doors for Sam' }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER } },
  });

  await assert.rejects(send(settings, { content, stop_reason: 'max_tokens' }), /did not finish its answer/);
  const error = { type: 'error', error: { type: 'some_error', message: 'no' } };
  await assert.rejects(send(settings, error, 401), /does not accept the key/);
  await assert.rejects(send({ MODEL: 'claude-typo' }, error, 404), /no such model/);
  await assert.rejects(send(settings, error, 529), /busy/);
  assert.equal(calls.length, 3, 'when it is busy the client tries two more times by itself');
});

test('every address that speaks the OpenAI format works the same way', async () => {
  const settings = { MODEL_URL: `${address}/v1/`, MODEL: 'qwen', MODEL_KEY: 'another key' };
  const finished = (finish_reason: string) => ({ choices: [{ finish_reason, message: { content: '{"ok":2}' } }] });
  assert.equal(await send(settings, finished('stop')), '{"ok":2}');
  assert.equal(calls[0].path, '/v1/chat/completions');
  assert.equal(calls[0].headers.authorization, 'Bearer another key');
  assert.deepEqual(calls[0].body, {
    model: 'qwen',
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: 'Two doors for Sam' },
    ],
    response_format: { type: 'json_schema', json_schema: { name: 'job', strict: true, schema: ANSWER } },
  });

  await assert.rejects(send(settings, finished('length')), /did not finish its answer/);
  await assert.rejects(send(settings, {}, 401), /does not accept the key/);
  await assert.rejects(send({ ...settings, MODEL_URL: 'http://127.0.0.1:1' }, {}), /did not answer. Check the connection/);
  assert.throws(() => chooseModel({ MODEL_URL: address }), /name of the model is missing/);
});
