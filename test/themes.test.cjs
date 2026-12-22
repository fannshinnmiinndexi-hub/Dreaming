'use strict';
// Dreaming's colours (src/themes.cjs) and the sheet its page uses (renderer/look/colours.css).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const themes = require('../src/themes.cjs');

const hex = /^#[0-9a-f]{6}([0-9a-f]{2})?$/;

test('every colour, light and dark', () => {
  const roles = Object.keys(themes.palette(false).vars).sort();
  for (const dark of [false, true]) {
    const p = themes.palette(dark);
    assert.deepEqual(Object.keys(p.vars).sort(), roles);
    for (const [name, value] of Object.entries(p.vars)) if (name !== '--focus-ring') assert.match(value, hex, name);
  }
  assert.equal(themes.palette(false).vars['--strip'], '#ffffff', 'a white title bar in light');
  assert.deepEqual([themes.palette(true).bg, themes.palette(true).vars['--accent']], ['#1e1e1e', '#7aa7ff']);
});

test('the colour sheet matches src/themes.cjs', () => {
  const sheet = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'look', 'colours.css'), 'utf8').replace(/\r\n/g, '\n').replace(/^\/\*.*\*\/\n/, '');
  assert.equal(sheet, themes.css());
});
