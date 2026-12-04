// The template and Playwright use child_process for encoding and headless Chrome.
const childProcess = require('node:child_process');
const { syncBuiltinESMExports } = require('node:module');

for (const name of ['spawn', 'spawnSync', 'execFileSync']) {
  const start = childProcess[name];
  childProcess[name] = function (file, args, options) {
    if (Array.isArray(args)) return start.call(this, file, args, { ...options, windowsHide: true });
    return start.call(this, file, { ...args, windowsHide: true });
  };
}
syncBuiltinESMExports();
