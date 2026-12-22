'use strict';
// Dreaming's installer:
//
//   node scripts/app-installer.cjs [--stage-only]        (npm run build)
//
// Its program from its entry (src/app/dreaming.cjs) and only the files that entry needs, its page built by Vite,
// the memory system and the Python that runs it. Stage: .cache/dreaming-app. Installer:
// dist/Dreaming-Setup-<version>-x64.exe, the version being package.json's.
// Use ELECTRON_BUILDER_COMPRESSION_LEVEL=3 (README.md, Build). One build at a time.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const cache = path.join(root, '.cache');
const VERSION = require('../package.json').version;
// electron-builder's temporary files and caches stay in the project.
const temp = path.join(cache, 'build-tmp');
fs.mkdirSync(temp, { recursive: true });
Object.assign(process.env, { TEMP: temp, TMP: temp, ELECTRON_BUILDER_CACHE: path.join(cache, 'electron-builder'), ELECTRON_CACHE: path.join(cache, 'electron'),
  electron_config_cache: path.join(cache, 'electron'), ELECTRON_GET_USE_PROXY: '1', NODE_USE_ENV_PROXY: '1', CSC_IDENTITY_AUTO_DISCOVERY: 'false' });

// The files `entry` needs: what it requires with a relative path, followed by hand (the require()s are
// plain strings), and the packages it needs from node_modules.
function closure(entry) {
  const files = new Set(), packages = new Set();
  const walk = (file) => {
    if (files.has(file)) return;
    files.add(file);
    if (!/\.(cjs|js)$/.test(file)) return;
    const text = fs.readFileSync(file, 'utf8');
    for (const [, name] of text.matchAll(/require\(\s*'([^']+)'\s*\)/g)) {
      if (name.startsWith('node:') || name === 'electron' || require('node:module').builtinModules.includes(name)) continue;
      if (!name.startsWith('.')) { packages.add(name.startsWith('@') ? name.split('/').slice(0, 2).join('/') : name.split('/')[0]); continue; }
      const base = path.resolve(path.dirname(file), name);
      const found = [base, base + '.cjs', base + '.js', base + '.json'].find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (found) walk(found); // else a file made at run time
    }
  };
  walk(entry);
  return { files: [...files], packages: [...packages] };
}

const APPS = {
  dreaming: {
    name: 'Dreaming', program: 'Dreaming.exe', package: 'dreaming-app', id: 'local.mdfx03.dreaming', icon: 'build/dreaming.ico',
    description: 'Your agents\' memory, to read and look after', entry: 'src/app/dreaming.cjs', renderer: 'renderer/vite.config.mjs',
    files: ['electron', 'renderer/dist', 'build', 'src/app/close-terminal.ps1'],
    packages: [], scripts: ['app-uninstall.ps1'],
    extra(stage, resources) {
      const memory = path.join(root, 'memory-system');
      if (!fs.existsSync(path.join(memory, 'vendor', 'models'))) throw new Error('memory-system/vendor is missing (not in git): run node scripts/sync-memory-system.cjs <a .dreaming folder> first.');
      require('./memory-payload.cjs').copyPayload(memory, path.join(resources, 'memory-system'));
      fs.cpSync(require('./python-bundle.cjs').ensurePython(), path.join(resources, 'python'), { recursive: true });
      fs.copyFileSync(path.join(root, 'setup', 'memory-uninstall.py'), path.join(resources, 'memory-uninstall.py'));
    },
  },
};
const stageOf = name => path.join(cache, name + '-app');

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
}

async function buildApp(name = 'dreaming', { stageOnly = false } = {}) {
  const app = APPS[name];
  if (!app) throw new Error('Unknown app: ' + name);
  const stage = stageOf(name), source = path.join(cache, name + '-source'), output = path.join(cache, name + '-output');
  for (const directory of [stage, source, output]) {
    if (fs.existsSync(directory) && fs.realpathSync(directory) !== directory) throw new Error('A build folder has moved: ' + directory);
    fs.rmSync(directory, { recursive: true, force: true });
    fs.mkdirSync(directory, { recursive: true });
  }
  execFileSync(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--config', app.renderer], { cwd: root, stdio: 'inherit' });

  const runtime = path.dirname(require('electron'));
  fs.cpSync(runtime, stage, { recursive: true, filter: file => !['resources', '.dreaming-app'].includes(path.relative(runtime, file).split(path.sep)[0]) });
  const executable = path.join(stage, app.program);
  fs.renameSync(path.join(stage, 'electron.exe'), executable);
  // Chromium's own menus and messages: English, Chinese and Japanese; the other languages are 45 MB.
  for (const file of fs.readdirSync(path.join(stage, 'locales'))) if (!['en-US.pak', 'zh-CN.pak', 'zh-TW.pak', 'ja.pak'].includes(file)) fs.rmSync(path.join(stage, 'locales', file));

  const main = closure(path.join(root, app.entry));
  for (const file of main.files) copy(file, path.join(source, path.relative(root, file)));
  for (const entry of app.files) copy(path.join(root, entry), path.join(source, entry));
  const lock = require('../package-lock.json').packages;
  for (const dependency of new Set([...main.packages, ...app.packages])) {
    const directory = path.join(root, 'node_modules', dependency), entry = lock['node_modules/' + dependency];
    if (!entry || JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8')).version !== entry.version) throw new Error('Runtime package differs from lockfile: ' + dependency);
    copy(directory, path.join(source, 'node_modules', dependency));
  }
  fs.writeFileSync(path.join(source, 'package.json'), JSON.stringify({ name: app.package, productName: app.name, version: VERSION, description: app.description, main: app.entry }, null, 2));

  const { resedit } = await import('@electron/packager/resedit');
  await resedit(executable, { productName: app.name, productVersion: VERSION, fileVersion: VERSION, iconPath: path.join(root, app.icon),
    win32Metadata: { CompanyName: 'MDFX03', FileDescription: app.name } });
  await require('./fuses.cjs')(executable);
  const resources = path.join(stage, 'resources');
  fs.mkdirSync(resources, { recursive: true });
  const { createPackageWithOptions } = await import('@electron/asar');
  await createPackageWithOptions(source, path.join(resources, 'app.asar'), { unpack: '*.ps1' });
  fs.writeFileSync(path.join(resources, 'installed.flag'), app.name + ' installer edition\n');
  for (const script of app.scripts) fs.copyFileSync(path.join(__dirname, script), path.join(stage, script));
  app.extra(stage, resources);
  if (stageOnly) { console.log(`Staged application: ${executable}`); return executable; }

  const { build, Platform, Arch } = require('electron-builder');
  const icon = path.join(root, app.icon);
  const artifacts = await build({
    projectDir: root, prepackaged: stage, publish: 'never', targets: Platform.WINDOWS.createTarget('nsis', Arch.x64),
    config: {
      appId: app.id, productName: app.name, extraMetadata: { name: app.package, version: VERSION },
      electronVersion: require('../package.json').devDependencies.electron,
      directories: { output, buildResources: path.join(root, 'assets') }, compression: 'normal', publish: null,
      win: { icon, executableName: path.parse(app.program).name, signAndEditExecutable: false },
      nsis: {
        oneClick: false, perMachine: false, allowElevation: false, allowToChangeInstallationDirectory: true,
        createDesktopShortcut: false, createStartMenuShortcut: false, shortcutName: app.name, uninstallDisplayName: app.name,
        installerIcon: icon, uninstallerIcon: icon, runAfterFinish: false, deleteAppDataOnUninstall: false, differentialPackage: false,
        include: path.join(__dirname, 'dreaming-installer.nsh'), artifactName: app.name + '-Setup-${version}-${arch}.${ext}',
      },
    },
  });
  const installers = artifacts.filter(file => file.endsWith('.exe'));
  if (installers.length !== 1) throw new Error('Expected one Windows setup executable.');
  const destination = path.join(root, 'dist', path.basename(installers[0]));
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(installers[0], destination);
  console.log(`Windows installer: ${destination}`);
  return destination;
}

if (require.main === module) buildApp('dreaming', { stageOnly: process.argv.includes('--stage-only') }).catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { APPS, VERSION, stageOf, buildApp };
