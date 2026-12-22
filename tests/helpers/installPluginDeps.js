const childProcess = require('child_process');
const fs = require('fs');
const path = require('path');

const nodeModules = path.join(__dirname, '..', '..', 'node_modules');

// Installs a plugin's dependencies the way Tdarr does, so they don't need adding to package.json.
// Keep the pnpm version in package.json the same as the one bundled with Tdarr.
// Each plugin has its own folder as tests run in parallel and may need different versions.
const installPluginDeps = (filename, dependencies) => {
  const dir = path.join(nodeModules, '.cache', 'plugin-test-deps', filename);

  // Start clean so dependencies the plugin no longer declares can't be loaded
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  childProcess.execFileSync(
    process.execPath,
    [path.join(nodeModules, 'pnpm', 'bin', 'pnpm.cjs'), 'add', ...dependencies, '--dir', dir],
    { stdio: 'inherit' },
  );

  return path.join(dir, 'node_modules');
};

module.exports = installPluginDeps;
