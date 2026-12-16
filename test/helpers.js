'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function tempProject(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-monitor-'));
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(dir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, typeof content === 'string' ? content : JSON.stringify(content));
  }
  return dir;
}

function remove(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

module.exports = { tempProject, remove };
