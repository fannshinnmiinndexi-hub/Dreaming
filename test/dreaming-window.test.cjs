'use strict';
// Dreaming's window from source (src/app/dreaming.cjs), on the fake memory and disposable data: it opens
// the memory it is given, keeps its own light or dark, runs once, its buttons work, and it ends when its
// window closes.
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { newRuntimeFixture } = require('../scripts/test-runtime.cjs');

const root = path.join(__dirname, '..');
const ENTRY = path.join(root, 'src', 'app', 'dreaming.cjs');
const fixture = newRuntimeFixture('dreaming-window-');
const at = (...parts) => path.join(fixture, ...parts);
const find = name => execFileSync('where', [name], { encoding: 'utf8' }).split(/\r?\n/).find(p => /python\.exe$/i.test(p) && !/WindowsApps/i.test(p));
const real = find('python');
assert.ok(real, 'Python on PATH for the fake memory');
fs.cpSync(path.join(root, 'test', 'fixture'), at('memory'), { recursive: true });
for (const dir of ['home', 'data']) fs.mkdirSync(at(dir), { recursive: true });
const env = { ...process.env, DREAMING_DATA: at('data'), DREAMING_SETUP_PYTHON: real, DREAMING_SETUP_SYSTEM: path.join(root, 'memory-system'),
  USERPROFILE: at('home'), HOME: at('home'), CODEX_HOME: at('home', '.codex'), GROK_HOME: at('home', '.grok'), ELECTRON_NO_ATTACH_CONSOLE: '1' };
for (const name of ['ELECTRON_RUN_AS_NODE', 'DREAMING_TEST']) delete env[name];
const json = (...parts) => JSON.parse(fs.readFileSync(at(...parts), 'utf8'));
async function until(check, message, ms = 20000) {
  for (const end = Date.now() + ms; ;) {
    const result = await check();
    if (result) return result;
    if (Date.now() > end) throw new Error(message);
    await delay(50);
  }
}
let app, page;
async function open(...args) {
  app = await _electron.launch({ executablePath: require('electron'), args: [ENTRY, ...args], cwd: root, env, timeout: 40000 });
  page = await until(() => app.windows().find(p => /renderer\/dist\/index\.html|setup\.html/.test(p.url())), 'No window opened.');
}
const ended = () => { const child = app.process(); return until(() => child.exitCode !== null, 'Dreaming still runs.', 10000); };
after(async () => { await app?.close().catch(() => {}); });

test('it opens the memory it is given, light, and keeps light or dark in its data folder', async () => {
  await open(`--memory=${at('memory')}`, `--python=${real}`);
  await page.waitForSelector('.dg-tonight .dg-row[data-kind="dream"]');
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), false);
  const info = await page.evaluate(() => window.dg.info());
  assert.equal(info.memory.ok, true, JSON.stringify(info.memory));
  assert.equal(json('data', 'state.json').python, real);
  await page.evaluate(() => window.dg.setTheme('dark'));
  await until(() => page.evaluate(() => document.documentElement.classList.contains('dark')), 'It stayed light.');
  assert.equal(json('data', 'app', 'state.json').theme, 'dark');
});

test('a second start goes to the running one', async () => {
  const second = spawn(require('electron'), [ENTRY, `--memory=${at('memory')}`], { env, windowsHide: true });
  const code = await Promise.race([new Promise(resolve => second.once('exit', resolve)), delay(15000, 'still running', { ref: false })]);
  second.kill();
  assert.equal(code, 0);
  assert.equal(app.windows().filter(p => p.url().includes('renderer/dist/')).length, 1);
});

test('its own buttons work, and closing the window ends it, after the memory setup too', async () => {
  // The title bar's buttons, as she presses them: on its own, nothing answered them (2026-12-21).
  const state = () => app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().includes('renderer/dist/')); return { max: w.isMaximized(), min: w.isMinimized() }; });
  await page.evaluate(() => window.dg.win.toggleMaximize());
  await until(async () => (await state()).max, 'Maximize did nothing.');
  await page.evaluate(() => window.dg.win.toggleMaximize());
  await until(async () => !(await state()).max, 'It stayed maximized.');
  await page.evaluate(() => window.dg.win.minimize());
  await until(async () => (await state()).min, 'Minimize did nothing.');
  await page.evaluate(() => window.dg.win.close()).catch(() => {});
  await ended();
  await open('--memory-setup');
  assert.match(page.url(), /setup\.html/);
  await app.evaluate(({ BrowserWindow }) => { for (const w of BrowserWindow.getAllWindows()) w.close(); }).catch(() => {});
  await ended();
});
