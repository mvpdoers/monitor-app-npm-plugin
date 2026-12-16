'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { run } = require('../lib/run');
const { tempProject, remove } = require('./helpers');

function logger() {
  const lines = { out: [], info: [], warn: [] };
  return { lines, log: { out: (m) => lines.out.push(m), info: (m) => lines.info.push(m), warn: (m) => lines.warn.push(m) } };
}

function project() {
  return tempProject({
    'package.json': { name: 'firma-panel', version: '1.4.0', dependencies: { express: '^4' } },
    'node_modules/express/package.json': { name: 'express', version: '4.21.1' },
    '.env': 'DATABASE_URL=postgresql://u:SEKRET@10.0.0.5:5432/app?serverVersion=16\n',
  });
}

test('hook bez konfiguracji milczy i kończy się kodem 0', async () => {
  const dir = project();
  const { lines, log } = logger();
  try {
    assert.equal(await run({ dir, processEnv: {}, hook: true, dryRun: false, log }), 0);
    assert.deepEqual(lines, { out: [], info: [], warn: [] });
  } finally {
    remove(dir);
  }
});

test('ręczne wywołanie bez konfiguracji kończy się kodem 1 i podpowiada', async () => {
  const dir = project();
  const { lines, log } = logger();
  try {
    assert.equal(await run({ dir, processEnv: {}, hook: false, dryRun: false, log }), 1);
    assert.match(lines.warn[0], /MVPDOERS_MONITOR_REPORT_URL/);
  } finally {
    remove(dir);
  }
});

test('hook z martwym adresem ostrzega, ale nie zwraca błędu', async () => {
  const dir = project();
  const { lines, log } = logger();
  try {
    const processEnv = { MVPDOERS_MONITOR_REPORT_URL: 'http://127.0.0.1:1/x', MVPDOERS_MONITOR_TOKEN: 'mon_x' };
    assert.equal(await run({ dir, processEnv, hook: true, dryRun: false, log }), 0);
    assert.equal(lines.warn.length, 1);
    assert.equal(await run({ dir, processEnv, hook: false, dryRun: false, log: logger().log }), 1);
  } finally {
    remove(dir);
  }
});

test('wysyła raport z paczkami, bazą i bez haseł', async () => {
  const dir = project();
  const received = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      received.push({ auth: req.headers.authorization, raw: body });
      res.writeHead(200);
      res.end('{}');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { lines, log } = logger();
  try {
    const processEnv = {
      MVPDOERS_MONITOR_REPORT_URL: `http://127.0.0.1:${server.address().port}/monitor/api/reports`,
      MVPDOERS_MONITOR_TOKEN: 'mon_x',
      npm_lifecycle_event: 'postinstall',
      npm_config_user_agent: 'npm/10.9.0 node/v22 linux x64',
    };
    assert.equal(await run({ dir, processEnv, hook: true, dryRun: false, log }), 0);

    assert.equal(received.length, 1);
    assert.equal(received[0].auth, 'Bearer mon_x');
    const body = JSON.parse(received[0].raw);
    assert.equal(body.trigger, 'postinstall');
    assert.deepEqual(body.root, { name: 'firma-panel', version: '1.4.0' });
    assert.deepEqual(body.database, { type: 'postgresql', version: '16' });
    assert.deepEqual(body.package_manager, { name: 'npm', version: '10.9.0' });
    assert.deepEqual(body.packages, [{ name: 'express', version: '4.21.1', dev: false, direct: true }]);
    assert.ok(!received[0].raw.includes('SEKRET'));
    assert.ok(!received[0].raw.includes('mon_x'));
    assert.match(lines.info[0], /Raport wysłany/);
  } finally {
    server.close();
    remove(dir);
  }
});

test('MVPDOERS_MONITOR_ENABLED=0 wyłącza wtyczkę', async () => {
  const dir = project();
  const { lines, log } = logger();
  try {
    const processEnv = { MVPDOERS_MONITOR_REPORT_URL: 'http://127.0.0.1:1/x', MVPDOERS_MONITOR_TOKEN: 'mon_x', MVPDOERS_MONITOR_ENABLED: '0' };
    assert.equal(await run({ dir, processEnv, hook: false, dryRun: false, log }), 0);
    assert.deepEqual(lines.warn, []);
  } finally {
    remove(dir);
  }
});

test('--dry-run drukuje raport i nic nie wysyła', async () => {
  const dir = project();
  const { lines, log } = logger();
  try {
    assert.equal(await run({ dir, processEnv: { MVPDOERS_MONITOR_REPORT_URL: 'http://127.0.0.1:1/x', MVPDOERS_MONITOR_TOKEN: 'mon_x' }, hook: false, dryRun: true, log }), 0);
    assert.equal(JSON.parse(lines.out[0]).schema, 1);
    assert.deepEqual(lines.warn, []);
  } finally {
    remove(dir);
  }
});
