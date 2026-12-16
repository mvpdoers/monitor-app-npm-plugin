'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const report = require('../lib/report');

test('składa raport schematu 1 z posortowanymi paczkami', () => {
  const body = report.build({
    trigger: 'postinstall',
    at: new Date('2026-12-16T08:00:00Z'),
    nodeVersion: '22.11.0',
    platform: 'linux',
    arch: 'x64',
    manager: { name: 'npm', version: '10.9.0' },
    database: { type: 'postgresql', version: '16' },
    root: { name: 'app', version: '1.0.0' },
    packages: [{ name: 'vite', version: '6', dev: true, direct: true }, { name: 'express', version: '4', dev: false, direct: true }],
  });
  assert.equal(body.schema, 1);
  assert.equal(body.generated_at, '2026-12-16T08:00:00.000Z');
  assert.deepEqual(body.packages.map((p) => p.name), ['express', 'vite']);
  assert.deepEqual(body.database, { type: 'postgresql', version: '16' });
});

test('baza i menedżer mogą być puste', () => {
  const body = report.build({ trigger: 'manual', at: new Date(), nodeVersion: '22', platform: 'linux', arch: 'x64', manager: null, database: null, root: null, packages: [] });
  assert.equal(body.database, null);
  assert.deepEqual(body.package_manager, { name: null, version: null });
});

test('rozpoznaje menedżera paczek z user agenta', () => {
  assert.deepEqual(report.managerFromUserAgent('npm/10.9.0 node/v22.11.0 linux x64 workspaces/false'), { name: 'npm', version: '10.9.0' });
  assert.deepEqual(report.managerFromUserAgent('pnpm/9.12.0 npm/? node/v22'), { name: 'pnpm', version: '9.12.0' });
  assert.equal(report.managerFromUserAgent(undefined), null);
});
