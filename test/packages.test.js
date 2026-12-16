'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const packages = require('../lib/packages');
const { tempProject, remove } = require('./helpers');

test('zbiera paczki z node_modules z flagami direct i dev', () => {
  const dir = tempProject({
    'package.json': { name: 'app', version: '1.0.0', dependencies: { express: '^4' }, devDependencies: { vite: '^6' } },
    'package-lock.json': { lockfileVersion: 3, packages: { 'node_modules/@types/node': { dev: true }, 'node_modules/vite': { dev: true }, 'node_modules/express': {} } },
    'node_modules/express/package.json': { name: 'express', version: '4.21.1' },
    'node_modules/vite/package.json': { name: 'vite', version: '6.0.1' },
    'node_modules/@types/node/package.json': { name: '@types/node', version: '22.9.0' },
    'node_modules/accepts/package.json': { name: 'accepts', version: '1.3.8' },
    'node_modules/express/node_modules/zagniezdzona/package.json': { name: 'zagniezdzona', version: '1.0.0' },
    'node_modules/.bin/vite': '',
    'node_modules/.package-lock.json': '{}',
  });
  try {
    const result = packages.collect(dir);
    assert.deepEqual(result.map((p) => p.name), ['@types/node', 'accepts', 'express', 'vite']);
    const by = Object.fromEntries(result.map((p) => [p.name, p]));
    assert.deepEqual(by.express, { name: 'express', version: '4.21.1', dev: false, direct: true });
    assert.deepEqual(by.vite, { name: 'vite', version: '6.0.1', dev: true, direct: true });
    assert.deepEqual(by['@types/node'], { name: '@types/node', version: '22.9.0', dev: true, direct: false });
    assert.deepEqual(by.accepts, { name: 'accepts', version: '1.3.8', dev: false, direct: false });
  } finally {
    remove(dir);
  }
});

test('brak node_modules to pusta lista', () => {
  const dir = tempProject({ 'package.json': { name: 'app' } });
  try {
    assert.deepEqual(packages.collect(dir), []);
  } finally {
    remove(dir);
  }
});

test('uszkodzony package.json paczki jest pomijany', () => {
  const dir = tempProject({ 'node_modules/zla/package.json': '{nie json', 'node_modules/dobra/package.json': { name: 'dobra', version: '1.0.0' } });
  try {
    assert.deepEqual(packages.collect(dir).map((p) => p.name), ['dobra']);
  } finally {
    remove(dir);
  }
});

test('lockfile v1 (dependencies) też oznacza dev', () => {
  assert.deepEqual([...packages.devNamesFromLock({ dependencies: { a: { dev: true }, b: {} } })], ['a']);
});
