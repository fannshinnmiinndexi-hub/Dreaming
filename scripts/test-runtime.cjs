'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
// The staged app (npm run stage) that the suites copy and drive.
const suite = path.join(root, '.cache', 'dreaming-app');
const target = path.join(root, '.cache', 'test-app');

// `source`: the staged app (app-installer.cjs stageOf).
function copyTestRuntime(directory = target, { inspectable = true, source = suite } = {}) {
  const relative = path.relative(path.join(root, '.cache'), path.resolve(directory));
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Runtime fixtures must stay in the project cache.');
  if (!fs.existsSync(path.join(source, 'resources', 'app.asar'))) {
    throw new Error('Stage Dreaming with npm run stage before running app tests.');
  }
  fs.cpSync(source, directory, { recursive: true, filter: file => {
    const part = path.relative(source, file);
    return part !== path.join('resources', 'installed.flag') && part.split(path.sep)[0] !== '.dreaming-app';
  } });
  // Playwright's main-process inspector is intentionally disabled in retail builds.
  // Inspectable tests swap only the executables; ASAR and native modules are the staged payload.
  if (inspectable) for (const name of ['Dreaming.exe']) if (fs.existsSync(path.join(directory, name))) fs.copyFileSync(require('electron'), path.join(directory, name));
  if (fs.existsSync(path.join(directory, 'resources', 'installed.flag'))) throw new Error('Runtime fixture has an installed flag.');
  return directory;
}

// Register only a directory created by THIS process. Never scan, prune or reuse old fixtures.
function newRuntimeFixture(prefix) {
  if (!/^[a-z][a-z0-9-]*-$/.test(prefix)) throw new Error('Invalid fixture prefix');
  const cache = path.join(fs.realpathSync(root), '.cache');
  fs.mkdirSync(cache, { recursive: true });
  if (fs.realpathSync(cache) !== cache) throw new Error('Test cache moved');
  const dir = fs.mkdtempSync(path.join(cache, prefix));
  cleanupOnSuccess(dir, cache);
  return dir;
}

function newTestProfile(executable = path.join(target, 'Dreaming.exe')) {
  const cache = path.join(fs.realpathSync(root), '.cache');
  const base = path.dirname(fs.realpathSync(executable));
  if (!base.startsWith(cache + path.sep)) throw new Error('Test profiles require a project-cache runtime');
  const parent = path.join(base, '.dreaming-app', 'tests');
  fs.mkdirSync(parent, { recursive: true });
  if (fs.realpathSync(parent) !== parent) throw new Error('Test profile folder moved');
  const uuid = require('node:crypto').randomUUID();
  const dir = path.join(parent, uuid);
  fs.mkdirSync(dir);
  cleanupOnSuccess(dir, parent);
  return uuid;
}

function cleanupOnSuccess(dir, parent) {
  process.once('beforeExit', async code => {
    if (code !== 0) { console.error('Retained test fixture:', dir); return; }
    try {
      if (fs.realpathSync(dir) !== dir || path.dirname(dir) !== parent) throw new Error('Test fixture moved');
      // Windows can hold Chromium's files briefly after the app closes.
      await fs.promises.rm(dir, { recursive: true, maxRetries: 8, retryDelay: 150 });
    } catch (error) { console.error('Fixture cleanup failed:', dir, error.message); process.exitCode = 1; }
  });
}

module.exports = { copyTestRuntime, newRuntimeFixture, newTestProfile };
if (require.main === module) copyTestRuntime();
