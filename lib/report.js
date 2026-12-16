'use strict';

const SCHEMA = 1;

/**
 * Składa treść raportu (kontrakt schematu 1, patrz README). Czysta funkcja bez dostępu do dysku i sieci.
 */
function build({ trigger, at, nodeVersion, platform, arch, manager, database, root, packages }) {
  return {
    schema: SCHEMA,
    generated_at: at.toISOString(),
    trigger,
    node: { version: nodeVersion, platform, arch },
    package_manager: { name: manager ? manager.name : null, version: manager ? manager.version : null },
    database: database ? { type: database.type, version: database.version } : null,
    root: { name: root ? root.name : null, version: root ? root.version : null },
    packages: [...packages].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
  };
}

/**
 * Menedżer paczek z npm_config_user_agent, np. „npm/10.9.0 node/v22.11.0 linux x64” albo „pnpm/9.12.0 …”.
 */
function managerFromUserAgent(userAgent) {
  const match = /^(npm|pnpm|yarn|bun)\/(\S+)/.exec(userAgent || '');
  return match ? { name: match[1], version: match[2] } : null;
}

module.exports = { SCHEMA, build, managerFromUserAgent };
