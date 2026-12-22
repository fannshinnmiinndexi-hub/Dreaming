'use strict';
// Dreaming: the window is electron/main.cjs, host.cjs keeps its light/dark choice and data folder. It
// carries the memory system and the Python that runs it (resources/memory-system, resources/python).
const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const { claim, createHost } = require('./host.cjs');

// `--terminal=<pid>`: started by the `dreaming` command from that terminal's shell, which closes once the
// window shows. 0 when not.
function terminalPid(argv) {
  const value = Number((Array.isArray(argv) ? argv : []).find(arg => typeof arg === 'string' && arg.startsWith('--terminal='))?.slice(11));
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function start() {
  const argv = process.argv;
  delete process.env.ELECTRON_NO_ATTACH_CONSOLE;
  const own = claim({ argv });
  if (!own) return;
  const { dataDirectory } = own;
  const host = createHost({ dataDirectory });
  let dreaming;
  dreaming = require('../../electron/main.cjs').startDreaming({ host, dataDirectory, executable: process.execPath, ownPython: true,
    quitIfIdle: () => { if (dreaming && !dreaming.hasWindows()) app.quit(); },
    initialLaunch: { argv, terminal: terminalPid(argv) } });
  app.on('window-all-closed', () => {}); // quitIfIdle says when: the setup window may close as Dreaming's opens
  // The window's own buttons (electron/preload.cjs).
  const from = event => BrowserWindow.fromWebContents(event.sender);
  ipcMain.on('win:minimize', event => from(event)?.minimize());
  ipcMain.on('win:toggle-maximize', event => { const w = from(event); if (w) w.isMaximized() ? w.unmaximize() : w.maximize(); });
  ipcMain.on('win:close', event => from(event)?.close());
  // Another start (the `dreaming` command, the Start entry): its window, on what it was given.
  app.on('second-instance', (_event, _argv, _cwd, data) => {
    const given = Array.isArray(data?.argv) ? data.argv.filter(arg => typeof arg === 'string') : [];
    Promise.resolve().then(() => dreaming.open({ argv: given, terminal: terminalPid(given) })).catch(console.error);
  });
}

try { start(); }
catch (error) {
  console.error(error);
  dialog.showErrorBox('Could not start Dreaming', error.message);
  app.exit(1);
}
