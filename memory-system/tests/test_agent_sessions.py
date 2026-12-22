"""Reading Codex's and Grok's sessions: whose words each line is, and which sessions the user held.
The sessions here are made up, in the form both programs wrote in December 2026."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from memsys import agents
from memsys.records import RecordError
from memsys.store import Store

TS = "2026-12-10T08:00:00.000Z"


def codex(type_, payload):
    return {"timestamp": TS, "ordinal": 1, "type": type_, "payload": payload}


def codex_user(*texts, kinds=None):
    p = {"type": "message", "role": "user", "content": [{"type": "input_text", "text": t} for t in texts]}
    if kinds:
        p["internal_chat_message_metadata_passthrough"] = {"turn_id": "t", "content_item_kinds": kinds}
    return codex("response_item", p)


def codex_says(text):
    return codex("response_item", {"type": "message", "role": "assistant", "phase": "final",
                                   "content": [{"type": "output_text", "text": text, "annotations": []}]})


def grok(kind, text=None, **update):
    if text is not None:
        update["content"] = {"type": "text", "text": text}
    return {"timestamp": 1797926400, "method": "session/update",
            "params": {"sessionId": "s", "update": {"sessionUpdate": kind, **update}}}


def lines(*objs):
    return [json.dumps(o, ensure_ascii=False).encode() for o in objs]


def said(entries):
    return [(e["kind"], e["text"]) for e in entries]


class Codex(unittest.TestCase):
    def test_a_turn(self):
        out = agents.parse_codex_lines(lines(
            codex("session_meta", {"id": "x", "cwd": "C:/p"}),
            codex("turn_context", {"model": "gpt-6-sol"}),
            codex_user("帮我看看 the tests", kinds=["user.text"]),
            codex("response_item", {"type": "reasoning", "summary": [], "encrypted_content": "zz"}),
            codex("response_item", {"type": "function_call", "name": "shell", "arguments": '{"command": "npm test"}'}),
            codex("response_item", {"type": "function_call_output", "output": [{"type": "input_text", "text": "ok"}]}),
            codex("response_item", {"type": "custom_tool_call", "name": "apply_patch", "input": "*** Begin Patch"}),
            codex("event_msg", {"type": "task_complete", "last_agent_message": "They pass."}),
            codex_says("They pass.")))
        self.assertEqual(said(out), [("user", "帮我看看 the tests"), ("tool", "shell: npm test"),
                                     ("tool", "apply_patch: *** Begin Patch"), ("agent", "They pass.")])
        self.assertEqual([e["agent"] for e in out], [None] + ["Codex (gpt-6-sol)"] * 3)

    def test_only_what_she_typed_is_hers(self):
        out = agents.parse_codex_lines(lines(
            codex_user("# AGENTS.md instructions for C:/p", "<environment_context>x</environment_context>",
                       kinds=["agents_md.instructions", "environments.environment_context"]),
            codex_user("A note Codex adds next year", kinds=["some.new_context"]),
            codex_user('<codex_internal_context source="recovery">Go on</codex_internal_context>'),
            codex("response_item", {"type": "message", "role": "developer",
                                    "content": [{"type": "input_text", "text": "Rules"}]}),
            codex("response_item", {"type": "agent_message", "author": "a",
                                    "content": [{"type": "input_text", "text": "A subagent's report"}]}),
            codex_user("<turn_aborted>x</turn_aborted>"),
            codex_user('<image name=[Image #1] path="C:/a.png">', "</image>", "What is this?",
                       kinds=["user.text", "user.text", "user.text"])))
        self.assertEqual(said(out), [("user", "What is this?")])

    def test_kinds_that_do_not_line_up_are_not_trusted(self):
        # Losing her words is worse than an extra line: with fewer kinds than parts, go by the text.
        out = agents.parse_codex_lines(lines(codex_user("One", "Two", kinds=["other.thing"])))
        self.assertEqual(said(out), [("user", "One"), ("user", "Two")])

    def test_a_damaged_line_is_passed_over(self):
        out = agents.parse_codex_lines([b"", b'{"type": "resp', *lines(codex_user("Still here"))])
        self.assertEqual(said(out), [("user", "Still here")])


class Grok(unittest.TestCase):
    def test_chunks_become_one_message(self):
        out = agents.parse_grok_lines(lines(
            grok("user_message_chunk", "Look at ", _meta={"modelId": "grok-4.7"}), grok("user_message_chunk", "this"),
            grok("agent_thought_chunk", "Hmm"), grok("agent_message_chunk", "I "), grok("agent_message_chunk", "will."),
            grok("tool_call", title="read_file", rawInput={"path": "a.md"}), grok("tool_call_update", status="completed"),
            grok("agent_message_chunk", "Done."), grok("turn_completed", stop_reason="end_turn")))
        self.assertEqual(said(out), [("user", "Look at this"), ("agent", "I will."), ("tool", "read_file: a.md"),
                                     ("agent", "Done.")])
        self.assertEqual({e["agent"] for e in out}, {None, "Grok (grok-4.7)"})

    def test_a_monitor_event_is_not_hers(self):
        out = agents.parse_grok_lines(lines(
            grok("user_message_chunk", '<monitor-event task_id="t">The build ended</monitor-event>'),
            grok("turn_completed"), grok("user_message_chunk", "Good"), grok("turn_completed")))
        self.assertEqual(said(out), [("user", "Good")])

    def test_only_finished_turns_are_read(self):
        whole = lines(grok("user_message_chunk", "Hi"), grok("turn_completed"))
        self.assertEqual(agents.grok_complete(whole + lines(grok("user_message_chunk", "Half"))), whole)
        self.assertEqual(agents.grok_complete(lines(grok("user_message_chunk", "Half"))), [])


class Sessions(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="memsys-agents-")
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        env = patch.dict(os.environ, {"CLAUDE_CONFIG_DIR": str(self.root / "claude"),
                                      "CODEX_HOME": str(self.root / "codex"), "GROK_HOME": str(self.root / "grok")})
        env.start()
        self.addCleanup(env.stop)
        self.store = Store.init(self.root / "store", "bytes4")

    def write(self, path, *objs):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"".join(x + b"\n" for x in lines(*objs)))
        return path

    def codex_file(self, name, *objs, **meta):
        return self.write(self.root / f"codex/sessions/2026/12/10/rollout-{name}.jsonl",
                          codex("session_meta", {"id": name, "cwd": "C:/p", **meta}), *objs)

    def grok_file(self, name, *objs, **summary):
        p = self.write(self.root / f"grok/sessions/p/{name}/updates.jsonl", *objs)
        (p.parent / "summary.json").write_text(json.dumps({"info": {"id": name, "cwd": "C:/p"}, **summary}),
                                               encoding="utf-8")
        return p

    def test_only_sessions_she_held(self):
        self.codex_file("hers", source="cli", thread_source="user")
        self.codex_file("run", source="exec")
        self.codex_file("sub", source={"subagent": {}}, thread_source="subagent")
        turn = (grok("user_message_chunk", "Hi"), grok("turn_completed"))
        self.grok_file("mine", *turn)
        self.grok_file("headless", *turn, session_kind="headless")
        self.grok_file("subagent", *turn, session_kind="subagent")
        found = list(agents.transcripts(0))
        self.assertEqual({(t["agent"], t["id"], t["cwd"]) for t in found},
                         {("codex", "hers", "C:/p"), ("grok", "mine", "C:/p")})
        self.assertEqual(list(agents.transcripts(max(t["path"].stat().st_mtime for t in found) + 60)), [])

    def test_a_session_read_twice_gains_only_what_is_new(self):
        turn = (codex("turn_context", {"model": "gpt-6-sol"}), codex_user("One", kinds=["user.text"]))
        path = self.codex_file("a", *turn)
        sid, new = agents.register_found(self.store, next(agents.transcripts(0)))
        self.assertTrue(new)
        self.assertEqual([e.text for e in self.store.records.update(sid)], ["One"])
        with path.open("ab") as f:
            f.write(lines(codex_user("Two", kinds=["user.text"]))[0] + b"\n" + b'{"half')
        self.assertEqual([(e.n, e.text) for e in self.store.records.update(sid)], [(2, "Two")])
        self.assertEqual(self.store.records.update(sid), [])
        self.assertEqual(agents.register_found(self.store, next(agents.transcripts(0))), (sid, False))
        path.write_bytes(path.read_bytes().replace(b"Two", b"Six"))
        with self.assertRaises(RecordError):
            self.store.records.update(sid)
        self.assertEqual([e.text for e in self.store.records.entries(sid)], ["One", "Two"])

    def test_mem_start_s_id_is_kept(self):
        sid = self.store.records.claim("grok", "C:/p")
        self.grok_file("g", grok("user_message_chunk", "Hi"),
                       grok("tool_call_update", f"This session's memory ID: {sid}."), grok("turn_completed"))
        self.assertEqual(agents.register_found(self.store, next(agents.transcripts(0))), (sid, True))
        self.assertEqual([e.text for e in self.store.records.update(sid)], ["Hi"])


if __name__ == "__main__":
    unittest.main()
