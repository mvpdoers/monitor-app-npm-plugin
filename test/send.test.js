'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { send } = require('../lib/send');

function server(status) {
  const requests = [];
  const instance = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      requests.push({ method: req.method, auth: req.headers.authorization, type: req.headers['content-type'], body: JSON.parse(body) });
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end('{}');
    });
  });
  return new Promise((resolve) => instance.listen(0, '127.0.0.1', () => resolve({ instance, requests, url: `http://127.0.0.1:${instance.address().port}/monitor/api/reports` })));
}

test('wysyła POST JSON z tokenem Bearer', async () => {
  const { instance, requests, url } = await server(200);
  try {
    const result = await send(url, 'mon_x', { schema: 1 });
    assert.equal(result.ok, true);
    assert.deepEqual(requests, [{ method: 'POST', auth: 'Bearer mon_x', type: 'application/json', body: { schema: 1 } }]);
  } finally {
    instance.close();
  }
});

for (const [status, fragment] of [[401, 'token'], [403, 'projektu'], [500, '500']]) {
  test(`odpowiedź ${status} to błąd z czytelnym komunikatem`, async () => {
    const { instance, url } = await server(status);
    try {
      const result = await send(url, 'mon_x', {});
      assert.equal(result.ok, false);
      assert.ok(result.message.includes(fragment), result.message);
    } finally {
      instance.close();
    }
  });
}

test('http dla zdalnego hosta jest odrzucone bez łączenia się', async () => {
  const result = await send('http://monitor.firma.pl/monitor/api/reports', 'mon_x', {});
  assert.equal(result.ok, false);
  assert.ok(result.message.includes('HTTPS'));
});

test('zły adres i martwy serwer nie rzucają wyjątku', async () => {
  assert.equal((await send('nie adres', 'mon_x', {})).ok, false);
  assert.equal((await send('http://127.0.0.1:1/x', 'mon_x', {})).ok, false);
});
