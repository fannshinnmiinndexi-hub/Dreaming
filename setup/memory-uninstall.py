"""Remove only unchanged registrations recorded for this installation's Python.

No memory code is executed and no memory folder needs to exist. Older installations
without receipts are deliberately left alone rather than guessing who owns a hook.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "memory-system"))
import install as system
from memsys.registration import receipts, digest


def remove_hooks(path, owned):
    settings = system.load_settings(path)
    entries = settings.get("hooks", {}).get("SessionStart", [])
    kept = []
    for entry in entries:
        hooks = entry.get("hooks", [])
        left = [h for h in hooks if h not in owned]
        if left == hooks:
            kept.append(entry)
        elif left:
            kept.append(dict(entry, hooks=left))
    if kept != entries:
        settings["hooks"]["SessionStart"] = kept
        system.save_settings(path, settings)


def main():
    root = receipts()
    records = list(root.glob("*.json"))
    if not records:
        print('No setup receipts for this Python; registrations left unchanged.')
        return
    receipts_data = [json.loads(f.read_text(encoding="utf-8")) for f in records]
    home = Path.home() / ".claude"
    for path in (home / "settings.json", system.codex_home() / "hooks.json"):
        remove_hooks(path, [r["hooks"][str(path)] for r in receipts_data if str(path) in r["hooks"]])

    def remove_file(path):
        if path.is_file() and any(r["files"].get(str(path)) == digest(path) for r in receipts_data):
            path.unlink()

    for rule in (system.grok_home() / "rules").glob("dreaming-*.md"):
        remove_file(rule)
    remove_file(system.launcher_path())
    remaining = any(system.memory_hooks(system.load_settings(f)) for f in
                    (home / "settings.json", system.codex_home() / "hooks.json"))
    if not remaining and not system.grok_rules():
        for skills in system.agent_skill_dirs(home):
            for name in system.SKILLS:
                remove_file(skills / name / "SKILL.md")
    for f in records:
        f.unlink()


if __name__ == "__main__":
    main()
