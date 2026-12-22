'use strict';
// What Dreaming's uninstaller takes away outside its folder (scripts/app-uninstall.ps1), on a made-up
// account: the setup's cache, and its data only when asked. Memory folders and everything else stay.
const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { newRuntimeFixture } = require('../scripts/test-runtime.cjs');

const root = path.join(__dirname, '..');
const fixture = newRuntimeFixture('app-uninstall-');
const at = (...parts) => path.join(fixture, ...parts);
const put = (file, text = 'x') => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return file; };
const system32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const shell = path.join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe');

test('the uninstaller takes its setup cache, and its data only when asked', () => {
  const env = { ...process.env, APPDATA: at('Roaming'), LOCALAPPDATA: at('Local'), USERPROFILE: at('home') };
  const run = (...more) => {
    const r = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'scripts', 'app-uninstall.ps1'), '-InstallDir', at('Dreaming'), ...more], { encoding: 'utf8', env, windowsHide: true });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  };
  const others = [['Roaming', 'MiniBrowser', 'profiles.json'], ['Roaming', 'Dreaming', 'state.json'], ['home', 'notes', '.dreaming', 'store', 'x.md'], ['home', '.dreaming-setup', 'r.json']].map(parts => put(at(...parts)));
  const data = put(at('Roaming', 'Dreaming App', 'state.json')), cache = put(at('Local', 'dreaming-app-updater', 'setup.exe'));
  run();
  assert.equal(fs.existsSync(cache), false, 'the setup cache goes');
  assert.ok(fs.existsSync(data), 'kept without being asked');
  run('-RemoveData');
  assert.equal(fs.existsSync(path.dirname(data)), false);
  for (const file of others) assert.ok(fs.existsSync(file), file);
});
