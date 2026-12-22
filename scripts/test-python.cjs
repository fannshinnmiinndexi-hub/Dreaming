'use strict';
// `npm run test:python`: the memory system's Python tests (memory-system/tests), with the Python Dreaming
// ships. Each test makes its own throwaway memory.
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ensurePython } = require('./python-bundle.cjs');

const python = path.join(ensurePython(), 'python.exe');
const system = path.join(__dirname, '..', 'memory-system');
const r = spawnSync(python, ['-X', 'utf8', '-c', 'import sys, unittest; sys.path.insert(0, sys.argv[1]); unittest.main(module=None, argv=["unittest", "discover", "-s", "tests", "-q"])', system], { cwd: system, stdio: 'inherit' });
process.exit(r.status ?? 1);
