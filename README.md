# Dreaming

English | [中文](README.zh.md)

<p>
  <a href="https://github.com/fannshinnmiinndexi-hub/Dreaming/releases/latest"><img alt="Version 0.6.21" src="https://img.shields.io/badge/version-0.6.21-d97757?style=flat-square"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-3b82c4?style=flat-square">
  <img alt="For Claude Code, Codex and Grok" src="https://img.shields.io/badge/for-Claude%20Code%20%7C%20Codex%20%7C%20Grok-3a9f6b?style=flat-square">
  <a href="https://claude.com/claude-code"><img alt="Built with Claude Code" src="https://img.shields.io/badge/built%20with-Claude%20Code-d97757?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-7a7870?style=flat-square"></a>
</p>

A long memory for Claude Code, Codex and Grok, kept in a folder on your own computer. When a chat ends, an AI forgets it. Dreaming keeps what mattered, in your exact words, and lets the rest sink slowly, like things in the sea. Nothing is deleted. And if you say "have a good dream", it dreams.

<a href="https://youtu.be/LUo8Zz1JVJI"><img alt="A cat walks across the full moon over the sea. Dreaming: your AI forgets, this one dreams. Watch the film, 2:08" src="docs/images/film-en.jpg"></a>

## What it does

- **It remembers what matters.** Every new session starts by reading a small page of what matters most now, and goes deeper only when the work needs it.
- **Your words stay yours.** Each memory names the line it came from, and a program checks every quote against what you really said.
- **Seven levels, like a sea.** What you use stays near the surface. What you don't need sinks, down to an archive. No memory is ever deleted.
- **It dreams.** A dream is made from the day and a few fading memories. It is only for you to read, and never becomes memory.
- **You can look inside.** The app shows your levels, people, diary, milestones and dreams, and lets you correct them.

| | |
|---|---|
| <img alt="Levels: the memories that matter most now, each with a moon that shows how fresh it is" src="docs/images/levels.png"> | <img alt="Dreams: a dream about a sea that is a drum" src="docs/images/dreams.png"> |
| <img alt="Milestones: learning the drums, from a borrowed practice pad to a stage" src="docs/images/milestones.png"> | <img alt="People: a net of the people in a life" src="docs/images/people.png"> |

Nia, the drummer in these pictures and in the film, is made up.

**New here?** Download [How Dreaming remembers](docs/how-dreaming-works.html) and open it in a browser: the ideas in plain words, with pictures.

## Install

You need Windows (x64; made and tested on Windows 11) and at least one of Claude Code, Codex or Grok.

1. Download `Dreaming-Setup-0.6.21-x64.exe` from [the latest release](https://github.com/fannshinnmiinndexi-hub/Dreaming/releases/latest) and run it. Setup is per user and needs no administrator. It isn't code-signed, so Windows may say "Windows protected your PC": choose **More info**, then **Run anyway**.
2. Open Dreaming and choose **Settings › Memory setup**. Make a new memory in the folder you work in. It shows what it would change on your computer, and waits for **Agree**.
3. Codex asks you once to approve the new hook: open Codex, type `/hooks`, and trust it.

Dreaming brings its own Python and search model, so nothing else needs installing. After an update, quit Dreaming, run the new setup, then **Memory setup** once more.

## Every day

Work as usual in that folder. When the day is done, tell your agent:

| Say | What happens |
|---|---|
| **/summarize** | It writes what is worth keeping from the day's chats. |
| **wrap up** | It places those memories on the levels. |
| **have a good dream** | It dreams. |

**The first week is a rehearsal.** A new memory starts with **Dry run** on: "wrap up" only writes a report of what it would do. When the reports look right, turn it off in **Settings**, and the days before are placed at once.

The [guide](memory-system/docs/GUIDE.md) has the rest.

## Your memory stays with you

- It is a `.dreaming` folder on your computer, in plain files. Dreaming has no account and no server.
- The agent you use reads parts of it while you work, so those parts go to that agent's AI service, like everything else in your chat.
- The files aren't encrypted, except memories you seal. Anyone who can read your files can read them, so never put a `.dreaming` folder in a public repository.
- Uninstalling never deletes a memory.

## How it is built

The [memory system](memory-system/README.md) (Python) has its [guide](memory-system/docs/GUIDE.md) and [design](memory-system/docs/DESIGN.md). The app is Electron, and reaches the memory only through the memory's own program, so every check is the same. The [task list](task-manager/DESIGN.md) comes with it.

To build it (Windows x64 and Node.js): the search model in `memory-system/vendor/` is not in git, so install Dreaming, set up a memory, and copy it from there. Each file is checked against its hash.

```powershell
npm.cmd ci
node scripts/sync-memory-system.cjs <a .dreaming folder>
npm.cmd test
npm.cmd run test:python
npm.cmd run test:tasks
$env:ELECTRON_BUILDER_COMPRESSION_LEVEL = '3'
npm.cmd run build
npm.cmd run test:installer
```

The build downloads a checksum-pinned CPython 3.12 once and installs `scripts/python-packages.lock` into it. To run from source: `npm.cmd run build:renderer`, then `npm.cmd start`.

## Credits

Designed by Fangxin Mingdi, built with [Claude Code](https://claude.com/claude-code). The film is by Claude: every picture and every sound in it is made by code.

MIT license. The installer also holds Electron, Python and other open-source parts, each under its own license.
