'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const database = require('../lib/database');

const config = (url) => ({ get: (key) => (key === 'DATABASE_URL' ? url : null) });

test('brak DATABASE_URL to brak bazy', () => {
  assert.equal(database.detect(config(null)), null);
});

test('nieobsługiwany schemat jest pomijany', () => {
  assert.equal(database.detect(config('redis://localhost')), null);
});

test('rodzaj i serverVersion, bez hosta i haseł', () => {
  const result = database.detect(config('postgres://app:tajne@baza.wewnetrzna:5432/sklep?serverVersion=16.4&sslmode=require'));
  assert.deepEqual(result, { type: 'postgresql', version: '16.4' });
  assert.ok(!JSON.stringify(result).includes('tajne'));
  assert.ok(!JSON.stringify(result).includes('baza.wewnetrzna'));
});

test('bez serverVersion wersja jest pusta', () => {
  assert.deepEqual(database.detect(config('mysql://u:p@db/app')), { type: 'mysql', version: null });
});

test('mongodb+srv to mongodb', () => {
  assert.equal(database.detect(config('mongodb+srv://u:p@cluster/app')).type, 'mongodb');
});
