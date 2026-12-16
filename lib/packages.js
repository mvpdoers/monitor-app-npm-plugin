'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_PACKAGES = 5000;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Nazwy paczek oznaczonych w package-lock.json jako tylko dev (lockfile v2/v3: packages, v1: dependencies).
 */
function devNamesFromLock(lock) {
  const dev = new Set();
  if (!lock) return dev;
  if (lock.packages && typeof lock.packages === 'object') {
    for (const [key, value] of Object.entries(lock.packages)) {
      const match = /^node_modules\/((?:@[^/]+\/)?[^/]+)$/.exec(key);
      if (match && value && value.dev === true) dev.add(match[1].toLowerCase());
    }
  } else if (lock.dependencies && typeof lock.dependencies === 'object') {
    for (const [name, value] of Object.entries(lock.dependencies)) {
      if (value && value.dev === true) dev.add(name.toLowerCase());
    }
  }
  return dev;
}

function names(object) {
  return object && typeof object === 'object' ? Object.keys(object).map((name) => name.toLowerCase()) : [];
}

/**
 * Paczki z node_modules na najwyższym poziomie (także w katalogach @zakres). Zagnieżdżone kopie
 * (node_modules/a/node_modules/b) pomijamy: raport ma jedną wersję paczki, tę, którą widzi aplikacja.
 * Oznaczenia: direct (w package.json aplikacji), dev (devDependencies albo „dev” w package-lock.json).
 */
function collect(dir) {
  const root = readJson(path.join(dir, 'package.json')) || {};
  const lock = readJson(path.join(dir, 'package-lock.json'));
  const devFromLock = devNamesFromLock(lock);
  const devDirect = new Set(names(root.devDependencies));
  const prodDirect = new Set([...names(root.dependencies), ...names(root.optionalDependencies)]);

  const modules = path.join(dir, 'node_modules');
  let entries;
  try {
    entries = fs.readdirSync(modules, { withFileTypes: true });
  } catch {
    return [];
  }

  const candidates = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    if (entry.name.startsWith('@')) {
      try {
        for (const inner of fs.readdirSync(path.join(modules, entry.name), { withFileTypes: true })) {
          if (!inner.name.startsWith('.')) candidates.push(`${entry.name}/${inner.name}`);
        }
      } catch {
        // niedostępny katalog zakresu: pomijamy
      }
    } else {
      candidates.push(entry.name);
    }
  }

  const packages = [];
  for (const candidate of candidates.sort()) {
    const manifest = readJson(path.join(modules, candidate, 'package.json'));
    if (!manifest || typeof manifest.name !== 'string') continue;
    const name = manifest.name.toLowerCase();
    const direct = devDirect.has(name) || prodDirect.has(name);
    const dev = prodDirect.has(name) ? false : devDirect.has(name) || devFromLock.has(name);
    packages.push({ name, version: typeof manifest.version === 'string' ? manifest.version : null, dev, direct });
    if (packages.length >= MAX_PACKAGES) break;
  }
  return packages;
}

module.exports = { collect, devNamesFromLock };
