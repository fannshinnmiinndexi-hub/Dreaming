'use strict';
// Dreaming's brain, drawn alone in the title bar's text colour (build/icon.cjs), for the windows with the
// system's title bar (the memory setup). It follows the light/dark choice.
const path = require('node:path');

const ext = process.platform === 'win32' ? '.ico' : '.png';
const BUILD = path.join(__dirname, '..', 'build');
const FILES = {
  dreamingGlyph: { light: path.join(BUILD, 'dreaming-glyph-light' + ext), dark: path.join(BUILD, 'dreaming-glyph-dark' + ext) },
};

let dark = false;
const windows = new Map();
const appIcon = (kind) => FILES[kind][dark ? 'dark' : 'light'];

// Gives `win` the icon of `kind` now and whenever light or dark is chosen.
function followTheme(win, kind) {
  if (!win || win.isDestroyed()) return win;
  windows.set(win, kind);
  win.setIcon(appIcon(kind));
  win.once('closed', () => windows.delete(win));
  return win;
}
function setDark(value) {
  if (dark === (value === true)) return;
  dark = value === true;
  for (const [win, kind] of windows) if (!win.isDestroyed()) win.setIcon(appIcon(kind));
}

module.exports = { appIcon, followTheme, setDark, isDark: () => dark };
