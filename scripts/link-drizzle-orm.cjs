const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const target = path.join(root, 'apps', 'backend', 'node_modules', 'drizzle-orm');
const link = path.join(root, 'node_modules', 'drizzle-orm');

if (fs.existsSync(target) && !fs.existsSync(link)) {
  try {
    fs.symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir');
  } catch {
    // Non-fatal: database generation is a development-only task.
  }
}
