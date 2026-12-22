'use strict';
// What Dreaming's installer holds, extracted and never run (npm run test:installer, after npm run build).
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { APPS, VERSION } = require('../scripts/app-installer.cjs');

const root = path.resolve(__dirname, '..');
const files = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(directory, entry.name)) : [path.join(directory, entry.name)]);
const sevenZip = files(path.join(root, '.cache', 'electron-builder')).find(file => path.basename(file) === '7za.exe');
const run = args => execFileSync(sevenZip, args, { cwd: root, windowsHide: true, encoding: 'utf8', maxBuffer: 1 << 26 });
const same = (a, b, message) => assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)), message || path.basename(a) + ' is the repository’s');

async function check(name) {
  const app = APPS[name], installer = path.join(root, 'dist', `${app.name}-Setup-${VERSION}-x64.exe`);
  const target = path.join(root, '.cache', 'app-installer-check', name);
  fs.rmSync(target, { recursive: true, force: true });
  run(['x', installer, `-o${path.join(target, 'setup')}`, '-y']);
  const payload = files(path.join(target, 'setup')).find(file => path.basename(file) === 'app-64.7z');
  let application = path.join(target, 'setup');
  if (payload) { application = path.join(target, 'application'); run(['x', payload, `-o${application}`, '-y']); }
  const resources = path.join(application, 'resources');

  const { getCurrentFuseWire, FuseV1Options } = await import('@electron/fuses');
  const fuses = await getCurrentFuseWire(path.join(application, app.program));
  for (const off of ['RunAsNode', 'EnableNodeOptionsEnvironmentVariable', 'EnableNodeCliInspectArguments']) assert.equal(fuses[FuseV1Options[off]], 48, off + ' is off');
  assert.equal(fuses[FuseV1Options.OnlyLoadAppFromAsar], 49, 'Only app.asar is run');

  assert.ok(fs.existsSync(path.join(resources, 'installed.flag')));
  for (const data of ['.dreaming-app', 'app', 'session', 'state.json']) assert.ok(!fs.existsSync(path.join(application, data)), 'No data in the installer: ' + data);
  for (const script of app.scripts) same(path.join(application, script), path.join(root, 'scripts', script));

  const { extractFile, listPackage } = await import('@electron/asar');
  const archive = path.join(resources, 'app.asar');
  const about = JSON.parse(extractFile(archive, 'package.json').toString());
  assert.deepEqual([about.name, about.version, about.main], [app.package, VERSION, app.entry]);
  const packed = listPackage(archive).map(file => file.replace(/^[\\/]/, '').split(path.sep).join('/'));
  const source = packed.filter(file => /^(src|electron|renderer\/dist|build)\/.*\.(cjs|js|html|css|ps1)$/.test(file));
  assert.ok(source.length > 5);
  for (const file of source) assert.ok(extractFile(archive, path.normalize(file)).equals(fs.readFileSync(path.join(root, file))), 'Packed as in the repository: ' + file);
  assert.ok(!packed.some(file => /(^|\/)(test|scripts|memory-system|task-manager|node_modules)\//.test(file)), 'No tests, build scripts, or Python in the archive');

  for (const file of ['python/python.exe', 'python/dreaming-python.json', 'python/Lib/site-packages/numpy/__init__.py', 'python/Lib/site-packages/onnxruntime/__init__.py']) assert.ok(fs.statSync(path.join(resources, file)).size > 0, file);
  const memory = path.join(resources, 'memory-system'), { code, vendor, tasks } = require('../scripts/memory-payload.json');
  assert.deepEqual(files(memory).map(file => path.relative(memory, file).split(path.sep).join('/')).sort(), require('../scripts/memory-payload.cjs').names, 'Exactly the reviewed files, and never a memory');
  for (const file of code) same(path.join(memory, file), path.join(root, 'memory-system', file));
  for (const [file, from] of Object.entries(tasks)) same(path.join(memory, file), path.join(root, from));
  for (const [file, hash] of Object.entries(vendor)) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(memory, file))).digest('hex'), hash, file);
  same(path.join(resources, 'memory-uninstall.py'), path.join(root, 'setup/memory-uninstall.py'));
  console.log(`${app.name} ${VERSION}: ${source.length} source files, ${Math.round(fs.statSync(installer).size / 1e6)} MB. PASS`);
}

check('dreaming').catch(error => { console.error(error); process.exitCode = 1; });
