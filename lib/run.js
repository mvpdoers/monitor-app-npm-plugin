'use strict';

const fs = require('node:fs');
const path = require('node:path');
const env = require('./env');
const database = require('./database');
const packages = require('./packages');
const report = require('./report');
const { send } = require('./send');

function rootManifest(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  } catch {
    return {};
  }
}

/**
 * Zbiera dane i wysyła raport. Tryb hook (skrypt postinstall) nigdy nie kończy się błędem: każdy problem to
 * ostrzeżenie, a instalacja idzie dalej. Ręczne wywołanie zwraca kod 1, gdy się nie uda. dryRun tylko drukuje raport.
 *
 * @returns {Promise<number>} kod wyjścia
 */
async function run({ dir, processEnv, hook, dryRun, log }) {
  const warn = (message) => log.warn(`mvpdoers-monitor: ${message}`);
  try {
    const config = env.load(dir, processEnv);
    if (!config.flag('MVPDOERS_MONITOR_ENABLED', true)) return 0;

    const manifest = rootManifest(dir);
    const url = config.get('MVPDOERS_MONITOR_REPORT_URL') || (manifest['mvpdoers-monitor'] && manifest['mvpdoers-monitor'].url) || null;
    const token = config.get('MVPDOERS_MONITOR_TOKEN');

    const body = report.build({
      trigger: hook ? processEnv.npm_lifecycle_event || 'hook' : 'manual',
      at: new Date(),
      nodeVersion: process.versions.node,
      platform: process.platform,
      arch: process.arch,
      manager: report.managerFromUserAgent(processEnv.npm_config_user_agent),
      database: database.detect(config),
      root: { name: typeof manifest.name === 'string' ? manifest.name : null, version: typeof manifest.version === 'string' ? manifest.version : null },
      packages: packages.collect(dir),
    });

    if (dryRun) {
      log.out(JSON.stringify(body, null, 2));
      return 0;
    }

    if (!url || !token) {
      // Na maszynie programisty bez konfiguracji milczymy; ręczne wywołanie mówi, czego brakuje
      if (!hook) {
        warn('pominięto raport, brak MVPDOERS_MONITOR_REPORT_URL i MVPDOERS_MONITOR_TOKEN.');
        return 1;
      }
      return 0;
    }

    const result = await send(url, token, body);
    if (result.ok) {
      log.info(`mvpdoers-monitor: ${result.message}`);
      return 0;
    }
    warn(result.message);
    return hook ? 0 : 1;
  } catch (error) {
    warn(`nie udało się przygotować raportu (${error && error.message ? error.message : 'nieznany błąd'}).`);
    return hook ? 0 : 1;
  }
}

module.exports = { run };
