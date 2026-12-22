"""What an update of memory refuses, and that a refused one changes nothing; then what it may do, and
how blocks fade. The plans come from an agent, so these rules are what keeps the memory honest."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from memsys import config
from memsys.checks import audit
from memsys.night import run_night
from memsys.store import Store

S1, S2 = "20261120-aaaa", "20261121-bbbb"
FACT, EVENT, QUESTION, PLAN = (f"{S1}.{n}" for n in (1, 2, 3, 4))
NEW = f"{S2}.1"


def block(bid, title, kind, text, entry, *tags):
    sid, date = bid.split(".")[0], f"{bid[:4]}-{bid[4:6]}-{bid[6:8]}"
    return "\n".join([f"### {date} — {title}", f"ID: {bid}", f"Kind: {kind}", *tags, "Topics: testing", "Area: work",
                      text, f"Source: {sid} [e{entry:03d}]"])


class Rules(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="memsys-rules-")
        self.addCleanup(tmp.cleanup)
        self.store = Store.init(Path(tmp.name) / "store", "bytes4")
        self.record(S1, "2026-11-20", ("user", "I use the minimal mode."), ("user", "I like tests."),
                    ("user", "Which editor?"), ("user", "I'll learn Rust."), ("agent", "You could share this."))
        self.record(S2, "2026-11-21", ("user", "I switched to lite mode. Others may see that."),
                    ("agent", "Lite mode is on."))
        self.summarize(S1, "2026-11-20", [
            block(FACT, "Uses minimal mode", "fact", "She said 「I use the minimal mode」.", 1, "Status: current"),
            block(EVENT, "Likes tests", "event", "She likes tests.", 2),
            block(QUESTION, "Which editor", "question", "She asked which editor.", 3, "Status: open"),
            block(PLAN, "Learn Rust", "plan", "She plans to learn Rust.", 4, "Status: open")])
        res = self.update("2026-11-20", place=[{"id": FACT, "level": 1}] + [
            {"id": x, "level": 2} for x in (EVENT, QUESTION, PLAN)], level1=[FACT])
        self.assertEqual(res["status"], "applied", res)

    def record(self, sid, date, *said):
        self.store.records.path(sid).write_text("\n".join(json.dumps(
            {"n": n, "kind": k, "text": t, "ts": date, "date": date, "agent": "Claude (Opus 5.5)" if k == "agent" else None})
            for n, (k, t) in enumerate(said, 1)), encoding="utf-8")

    def summarize(self, sid, date, blocks):
        self.store.commit([{"op": "wrapup", "session": sid, "date": date, "writer": "test", "reads_from": 1,
                            "reads_to": 2, "blocks": [{"id": f"{sid}.{n}", "obj": self.store.objects.put(b)}
                                                      for n, b in enumerate(blocks, 1)]}])

    def new_fact(self, text="She said 「I switched to lite mode」."):
        self.summarize(S2, "2026-11-21", [block(NEW, "Uses lite mode", "fact", text, 1, "Status: current")])

    def update(self, date="2026-11-21", **plan):
        return run_night(self.store, date, dry_run=False, plan=plan)

    def memory(self):
        """Every block's level and text, and level 1's order: all an update can change."""
        st = self.store.state()
        return {b: [(i.level, i.obj) for i in m.insts] for b, m in st.mems.items()}, st.level1_order, st.loose_ends

    def get(self, bid):
        inst = self.store.state().latest(bid)
        return inst.level, self.store.block(inst.obj)

    def refuses(self, *cases):
        for why, plan in cases:
            with self.subTest(why):
                before = self.memory()
                res = self.update(**plan)
                self.assertEqual(res["status"], "refused")
                self.assertTrue(any(why in e for e in res["errors"]), res["errors"])
                self.assertEqual(self.memory(), before)
        self.assertEqual(audit(self.store).errors, [])

    def test_a_plan_that_is_not_a_plan(self):
        self.refuses(("unknown plan keys: delete", {"delete": [{"id": FACT}]}),
                     ("close must be a list of objects", {"close": FACT}),
                     ("level1 must be a list of block IDs", {"level1": [1]}),
                     ("notes must be text", {"notes": ["x"]}),
                     ("each needs a text", {"loose_ends": [{"about": [FACT]}]}),
                     ("no block 20261120-aaaa.9", {"loose_ends": [{"text": "x", "about": [f"{S1}.9"]}]}))

    def test_where_new_blocks_go(self):
        self.new_fact()
        at = lambda level, bid=NEW: {"id": bid, "level": level}  # noqa: E731
        self.refuses(("has no level", {}),
                     ("must go to level 1, 2 or 3, not 4", {"place": [at(4)]}),
                     ("is placed twice", {"place": [at(2), at(3)]}),
                     ("is not one of today's new blocks", {"place": [at(2), at(2, EVENT)]}),
                     ("list what level 1 holds now", {"place": [at(1)]}),
                     ("place it on level 2 instead", {"place": [at(1)], "level1": [FACT]}),
                     ("nothing moves up", {"place": [at(2)], "level1": [FACT, EVENT]}))

    def test_moves_go_down_and_only_when_a_level_is_full(self):
        self.refuses(("need not move", {"moves": [{"id": EVENT, "from": 2, "to": 3}]}),
                     ("one level at a time", {"moves": [{"id": EVENT, "from": 2, "to": 4}]}),
                     ("one level at a time", {"moves": [{"id": EVENT, "from": 2, "to": 1}]}),
                     ("is on level 2, not 3", {"moves": [{"id": EVENT, "from": 3, "to": 4}]}))
        self.new_fact("She said 「I switched to lite mode」. " + "Long. " * 800)
        self.refuses(("level 1 would hold", {"place": [{"id": NEW, "level": 1}], "level1": [NEW, FACT]}))

    def test_closing(self):
        close = lambda bid, status, **more: {"close": [{"id": bid, "status": status, **more}]}  # noqa: E731
        self.refuses(("have no status and never close", close(EVENT, "done", reason="x")),
                     ("closes only as settled", close(QUESTION, "done", reason="x")),
                     ("settled by what?", close(QUESTION, "settled", reason="x")),
                     ("replaced by what?", close(FACT, "replaced", reason="x")),
                     ("needs a reason", close(PLAN, "done")),
                     ("does not exist", close(PLAN, "done", reason="x", cite=f"{S1} [e099]")),
                     ("does not exist", close(f"{S1}.9", "done", reason="x")))

    def test_links(self):
        link = lambda a, field, b: {"links": [{"from": a, "field": field, "to": b}]}  # noqa: E731
        self.refuses(("cannot link to itself", link(FACT, "Replaces", FACT)),
                     ("a fact replaces a fact", link(EVENT, "Replaces", FACT)),
                     ("a decision settles a question", link(EVENT, "Settles", PLAN)),
                     ("field must be Replaces or Settles", link(EVENT, "Links", FACT)))

    def test_her_words_and_her_say(self):
        fixed = lambda text, bid=FACT: block(bid, "Uses minimal mode", "fact", text, 1, "Status: current")  # noqa: E731
        right = fixed("She said 「I use the minimal mode」 every day.")
        correct = lambda text, cite: {"corrections": [{"id": FACT, "block": text, "reason": "x", "cite": cite}]}  # noqa: E731
        public = lambda cite: {"public": [{"id": FACT, "public": True, "reason": "x", "cite": cite}]}  # noqa: E731
        self.refuses(("must cite the user's line", correct(right, None)),
                     ("must cite the user's line", correct(right, f"{S2} [e002]")),  # an agent's line
                     ("keeps every quote word for word", correct(fixed("She uses it."), f"{S2} [e001]")),
                     ("is not word for word", correct(fixed("She said 「I use the minimal mode」 and 「always」."),
                                                      f"{S2} [e001]")),
                     ("keeps its ID", correct(right.replace(f"ID: {FACT}", f"ID: {EVENT}"), f"{S2} [e001]")),
                     ("must cite the user's line", public(None)),
                     ("must cite the user's line", public(f"{S1} [e005]")))

    def test_areas(self):
        self.refuses(("'garden' is not an area", {"reassign": [{"id": FACT, "area": "garden"}]}),
                     ("must be logged with a block", {"areas": [{"name": "garden", "description": "x"}]}),
                     ("is not a new area name", {"areas": [{"name": "work", "description": "x", "block": FACT}]}))

    def test_a_good_plan_does_all_of_it(self):
        self.new_fact()
        res = self.update(
            place=[{"id": NEW, "level": 1}], level1=[NEW],
            links=[{"from": NEW, "field": "Replaces", "to": FACT, "reason": "she switched"},
                   {"from": EVENT, "field": "Settles", "to": QUESTION, "reason": "she chose"}],
            close=[{"id": PLAN, "status": "dropped", "reason": "she said so", "cite": f"{S2} [e001]"}],
            public=[{"id": NEW, "public": True, "reason": "she said so", "cite": f"{S2} [e001]"}],
            reassign=[{"id": EVENT, "area": "study", "reason": "x"}])
        self.assertEqual((res["status"], res.get("audit")), ("applied", []), res)
        level, old = self.get(FACT)
        self.assertEqual((level, old.status, old.tag("Replaced by")), (2, "replaced", NEW))
        self.assertIn("「I use the minimal mode」", old.text)
        self.assertEqual((self.get(QUESTION)[1].status, self.get(PLAN)[1].status), ("settled", "dropped"))
        self.assertEqual((self.get(NEW)[1].tag("Public"), self.get(EVENT)[1].area), ("yes", "study"))

    def test_one_bad_part_refuses_the_whole_plan(self):
        self.refuses(("have no status", {"close": [{"id": PLAN, "status": "done", "reason": "x"},
                                                   {"id": EVENT, "status": "done", "reason": "x"}]}))

    def test_a_dry_run_changes_nothing(self):
        self.new_fact()
        before = self.memory()
        res = run_night(self.store, "2026-11-21", dry_run=True, plan={"place": [{"id": NEW, "level": 2}]})
        self.assertEqual((res["status"], self.memory()), ("dry-run", before))

    def test_fading(self):
        size = lambda level: self.store.level_size(self.store.state(), level)  # noqa: E731
        # Level 2 too small for its three blocks, and 3 to hold none: each goes on down.
        with patch.dict(config.LEVEL_SIZES, {2: 1, 3: 1}):
            down = [{"id": x, "from": a, "to": a + 1} for a in (2, 3) for x in (PLAN, QUESTION, EVENT)]
            res = self.update(moves=down)
        self.assertEqual(res["status"], "applied", res)
        self.assertEqual({x: self.get(x)[0] for x in (PLAN, QUESTION, EVENT)}, {PLAN: 4, QUESTION: 4, EVENT: 4})
        self.assertEqual((self.get(PLAN)[1].status, self.get(EVENT)[1].status), ("paused", None))
        # Over its size, level 4 lets go of what was used longest ago, and only until it fits.
        self.store.commit([{"op": "use", "id": x, "date": "2026-11-25", "kind": "link", "by": "test", "actor": "program"}
                           for x in (PLAN, EVENT)])
        with patch.dict(config.LEVEL_SIZES, {4: size(4) - 1}):
            self.assertEqual(self.update("2026-11-26")["status"], "applied")
        self.assertEqual({x: self.get(x)[0] for x in (PLAN, QUESTION, EVENT)}, {PLAN: 4, QUESTION: 5, EVENT: 4})
        self.assertEqual(audit(self.store).errors, [])


if __name__ == "__main__":
    unittest.main()
