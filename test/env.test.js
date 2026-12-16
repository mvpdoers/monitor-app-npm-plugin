'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const env = require('../lib/env');
const { tempProject, remove } = require('./helpers');

test('parsuje proste pliki .env', () => {
  const values = env.parse(`# komentarz
APP_ENV=prod
DATABASE_URL="postgresql://u:p@db:5432/app?serverVersion=16"
export MVPDOERS_MONITOR_TOKEN='mon_abc'
WITH_COMMENT=wartość # po spacji
BROKEN LINE
`);
  assert.equal(values.APP_ENV, 'prod');
  assert.equal(values.DATABASE_URL, 'postgresql://u:p@db:5432/app?serverVersion=16');
  assert.equal(values.MVPDOERS_MONITOR_TOKEN, 'mon_abc');
  assert.equal(values.WITH_COMMENT, 'wartość');
  assert.equal(values['BROKEN LINE'], undefined);
});

test('środowisko procesu wygrywa z plikami, a .env.local z .env', () => {
  const dir = tempProject({ '.env': 'MVPDOERS_MONITOR_TOKEN=z_pliku\nOTHER=1\n', '.env.local': 'OTHER=2\n' });
  try {
    const config = env.load(dir, { MVPDOERS_MONITOR_TOKEN: 'z_procesu' });
    assert.equal(config.get('MVPDOERS_MONITOR_TOKEN'), 'z_procesu');
    assert.equal(config.get('OTHER'), '2');
  } finally {
    remove(dir);
  }
});

test('flagi: wartości fałszywe i domyślne', () => {
  const dir = tempProject({});
  try {
    const config = env.load(dir, { A: '0', B: 'off', C: '1', D: '' });
    assert.equal(config.flag('A', true), false);
    assert.equal(config.flag('B', true), false);
    assert.equal(config.flag('C', false), true);
    assert.equal(config.flag('D', true), true);
    assert.equal(config.flag('MISSING', false), false);
  } finally {
    remove(dir);
  }
});
