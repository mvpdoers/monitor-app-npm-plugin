'use strict';

/**
 * Wykrywa rodzaj bazy danych z DATABASE_URL (np. postgresql://u:p@host:5432/app?serverVersion=16). Do raportu trafia
 * tylko rodzaj i wersja z parametru serverVersion: nigdy host, nazwa bazy, użytkownik ani hasło. Wtyczka nie łączy
 * się z bazą (Node nie ma wspólnych sterowników), więc bez serverVersion wersja zostaje pusta.
 */
const TYPES = {
  mysql: 'mysql',
  mysql2: 'mysql',
  mariadb: 'mariadb',
  postgres: 'postgresql',
  postgresql: 'postgresql',
  pgsql: 'postgresql',
  sqlite: 'sqlite',
  sqlite3: 'sqlite',
  mongodb: 'mongodb',
  'mongodb+srv': 'mongodb',
  sqlserver: 'sqlserver',
  mssql: 'sqlserver',
};

function detect(env) {
  const url = env.get('DATABASE_URL');
  if (!url) return null;

  const scheme = /^([a-z0-9+.-]+):/i.exec(url);
  if (!scheme) return null;
  const type = TYPES[scheme[1].toLowerCase()];
  if (!type) return null;

  let version = null;
  const query = /\?(.*)$/.exec(url);
  if (query) {
    const declared = new URLSearchParams(query[1]).get('serverVersion');
    const clean = declared ? /\d+(?:\.\d+){0,2}/.exec(declared) : null;
    version = clean ? clean[0] : null;
  }

  return { type, version };
}

module.exports = { detect };
