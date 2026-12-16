'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Zmienne wtyczki: najpierw środowisko procesu, potem pliki .env.local i .env projektu (tylko proste linie
 * KLUCZ=wartość; wtyczka niczego z tych plików nie wykonuje).
 */
function parse(content) {
  const values = {};
  for (const line of String(content).split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2];
    const quoted = /^"(.*)"$|^'(.*)'$/.exec(value);
    if (quoted) {
      value = quoted[1] !== undefined ? quoted[1] : quoted[2];
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    values[match[1]] = value;
  }
  return values;
}

function readFile(file) {
  try {
    return parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

function load(dir, processEnv) {
  const values = { ...readFile(path.join(dir, '.env')), ...readFile(path.join(dir, '.env.local')) };
  for (const [key, value] of Object.entries(processEnv || {})) {
    if (typeof value === 'string') values[key] = value;
  }
  return {
    get(key) {
      const value = values[key];
      return value === undefined || value.trim() === '' ? null : value.trim();
    },
    flag(key, fallback) {
      const value = this.get(key);
      return value === null ? fallback : !['0', 'false', 'no', 'off'].includes(value.toLowerCase());
    },
  };
}

module.exports = { parse, load };
