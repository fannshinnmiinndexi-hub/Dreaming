# Maintaining Dreaming

The app for a Dreaming memory (Electron, with a Vite page), the memory system it installs (Python) and the task list's program.

## Where things are

- `src/app/`: the entry (`dreaming.cjs`) and what surrounds the window (`host.cjs`: state, light/dark, the one-instance lock, the data folder).
- `electron/`: the main process: the window (`main.cjs`), the memory's pipe (`memory.cjs`) and the memory setup (`memory-setup.cjs`, `setup*`).
- `renderer/`: the page. `renderer/look/` holds the styles, icons and Markdown code it shares in looks with MiniBrowser, as copies of its own. `renderer/dist/` is built, not in git.
- `memory-system/`: the memory system. Change it here, never only in a `.dreaming` folder; raise the version (the app's too, see Rules) and add a `CHANGELOG.md` entry.
- `task-manager/`: the task list (`taskman`; read `DESIGN.md`). It ships with the memory system. The list itself is `.dreaming/tasks/log.jsonl`; agents use `mem task`.
- `scripts/memory-payload.json`: exactly which memory and task files ship. Update it when that list changes.
- `scripts/python-bundle.cjs`: the Python that ships, marked by `dreaming-python.json`.
- `setup/memory-uninstall.py`: takes away what `memsys/registration.py` recorded in `~/.dreaming-setup`, each only while unchanged.

## Rules

- **Never a real memory in a test.** Tests use `test/fixture` or a throwaway one, and the memory-setup suite a disposable home folder. Never point them at the real home or a real `.dreaming`, and never read or change `%APPDATA%\Dreaming App`.
- Never install a release, or run Memory setup, on the user's account without being asked.
- Run the app suites on the hidden desktop, as the `test:*` scripts do, one at a time: three started at once made the main one fail.
- After a change the suites check, stage again (`npm.cmd run stage`, then `node scripts/test-runtime.cjs`), or they test the last build.
- One build at a time: a build replaces `.cache/dreaming-app`, which the suites copy.
- `memory-system/vendor/` is not in git. `node scripts/sync-memory-system.cjs <a .dreaming folder>` fills it and copies nothing else.
- The app and the memory system have one version number: `memsys/__init__.py`'s, also in `package.json` and both root fields of `package-lock.json`.
- For a release: that version raised, a changelog entry, `npm.cmd test`, `test:python`, `test:tasks`, the app suites, `npm.cmd run build`, `npm.cmd run test:installer`.
- Words in the app and the docs are plain and short.
- Never commit a `.dreaming` folder, or anything from a real memory, not even as an example.

## Things learned

- The title-bar buttons (`win:*`) are answered by `src/app/dreaming.cjs`; `test/dreaming-window.test.cjs` presses them.
- Settings are in `%APPDATA%\Dreaming App`, not `%APPDATA%\Dreaming`, which an older install used.
- A launch always opens on Tonight, with the dream's preview.
- A suggestion is one `## ` part with one `Status:` line, the first, for profile, people and milestones alike.
