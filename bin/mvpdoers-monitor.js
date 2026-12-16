#!/usr/bin/env node
'use strict';

const { run } = require('../lib/run');

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(
    [
      'mvpdoers-monitor [--hook] [--dry-run]',
      '',
      '  (bez opcji)  wysyła raport do Monitora; kod 1, gdy się nie uda',
      '  --hook       tryb dla skryptu postinstall: nigdy nie przerywa instalacji',
      '  --dry-run    drukuje raport zamiast go wysyłać (do sprawdzenia, co wychodzi)',
      '',
      'Zmienne: MVPDOERS_MONITOR_REPORT_URL, MVPDOERS_MONITOR_TOKEN, MVPDOERS_MONITOR_ENABLED=0, DATABASE_URL.',
      '',
    ].join('\n'),
  );
  process.exit(0);
}

run({
  // Skrypt postinstall działa w katalogu projektu; npx też
  dir: process.env.INIT_CWD || process.cwd(),
  processEnv: process.env,
  hook: args.includes('--hook'),
  dryRun: args.includes('--dry-run'),
  log: {
    out: (message) => process.stdout.write(`${message}\n`),
    info: (message) => process.stderr.write(`${message}\n`),
    warn: (message) => process.stderr.write(`${message}\n`),
  },
}).then((code) => {
  process.exitCode = code;
});
