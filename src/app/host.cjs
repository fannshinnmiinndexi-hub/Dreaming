'use strict';
// What Dreaming's window (electron/main.cjs) needs around it: its light/dark choice, kept in
// <data>/app/state.json, and the terminal that typed `dreaming`, closed once the window shows. claim()
// picks the data folder and takes the single-instance lock.
const { app, nativeTheme } = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { createStateStore } = require('./state.cjs');
const appIcons = require('../app-icons.cjs');
const themes = require('../themes.cjs');

const SCRIPT = path.join('src', 'app', 'close-terminal.ps1');

function createHost({ dataDirectory }) {
  const state = createStateStore(path.join(dataDirectory, 'app'));
  const listeners = new Set();
  function appearance() {
    const dark = state.read().theme === 'dark';
    return { theme: dark ? 'dark' : 'light', colours: { dreaming: themes.palette(dark) } };
  }
  function apply(theme) {
    if (theme !== 'dark' && theme !== 'light') return;
    nativeTheme.themeSource = theme;
    appIcons.setDark(theme === 'dark');
  }
  apply(state.read().theme);

  // `dreaming` in a terminal: type `exit` there once the window shows, so it closes.
  // Shells only (the script checks), never a program that started the app.
  function closeLauncherTerminal(pid, win) {
    if (process.platform !== 'win32' || !Number.isInteger(pid) || pid <= 0 || !win) return;
    const script = app.isPackaged ? path.join(process.resourcesPath, 'app.asar.unpacked', SCRIPT) : path.join(__dirname, '..', '..', SCRIPT);
    const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    // The command exits first; its shell needs a moment to be back at its prompt.
    const type = () => setTimeout(() => {
      if (win.isDestroyed() || !win.isVisible()) return;
      execFile(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-ShellPid', String(pid)], { windowsHide: true, timeout: 5000 }, () => {});
    }, 350);
    if (win.isVisible()) type(); else win.once('show', type);
  }

  return {
    state,
    closeLauncherTerminal,
    theme: {
      saved: () => state.read().theme,
      get: appearance,
      set({ theme } = {}) {
        if ((theme !== 'dark' && theme !== 'light') || state.read().theme === theme) return;
        apply(theme);
        state.write({ theme });
        const now = appearance();
        for (const listener of listeners) { try { listener(now); } catch (error) { console.error(error); } }
      },
      onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    },
  };
}

// The data folder and the single-instance lock. Installed: %APPDATA%\Dreaming App. A copy or a source run
// keeps its data beside itself (.dreaming-app), or in DREAMING_DATA; a test (DREAMING_TEST=1) in a folder of
// its own under .dreaming-app/tests. Null: another Dreaming runs and was told.
function claim(launch) {
  app.setName('Dreaming');
  const root = app.isPackaged ? path.dirname(process.execPath) : path.resolve(__dirname, '../..');
  const installed = app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'installed.flag'));
  const testing = process.env.DREAMING_TEST === '1';
  if (installed && testing) throw new Error('DREAMING_TEST is not supported by the installed edition.');
  const given = !installed && process.env.DREAMING_DATA;
  const profile = /^[a-f\d-]{36}$/i.test(process.env.DREAMING_TEST_PROFILE || '') ? process.env.DREAMING_TEST_PROFILE : 'default';
  const dataDirectory = given ? path.resolve(given) : testing ? path.join(root, '.dreaming-app', 'tests', profile)
    : installed ? path.join(app.getPath('appData'), 'Dreaming App') : path.join(root, '.dreaming-app');
  fs.mkdirSync(dataDirectory, { recursive: true });
  app.setPath('userData', dataDirectory);
  app.setPath('sessionData', path.join(dataDirectory, 'session'));
  app.setPath('crashDumps', path.join(dataDirectory, 'crashes'));
  app.setAppLogsPath(path.join(dataDirectory, 'logs'));
  app.setAppUserModelId('local.dreaming');
  if (!app.requestSingleInstanceLock(launch)) { app.quit(); return null; }
  return { dataDirectory, installed, testing };
}

module.exports = { createHost, claim };
