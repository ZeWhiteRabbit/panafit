#!/usr/bin/env python3
"""Writes ROADMAP.md from docs/progress.json, the one place where the state of the project is written down.
  progress.py          write it
  progress.py --check  fail if it is out of date"""
import json, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
p = json.load(open(os.path.join(ROOT, "docs/progress.json"), encoding="utf-8"))
goals, items = {g["id"]: g for g in p["goals"]}, p["items"]
ids = [x["id"] for x in items]
bad = [x["id"] for x in items if x["goal"] not in goals or x["state"] not in ("done", "now", "next", "later") or ids.count(x["id"]) > 1 or (x["state"] != "done" and x.get("who") not in ("owner", "claude", "anyone"))]
if bad:
    sys.exit("These lines are not right: " + ", ".join(bad))
WHO = {"owner": "", "claude": "", "anyone": " **Help is welcome.**"}
line = lambda x: f"- [{'x' if x['state'] == 'done' else ' '}] {x['title']}{'. ' + x['note'] if x.get('note') and x.get('who') != 'owner' else ''}{WHO.get(x.get('who'), '')}"
part = lambda name, state: [f"## {name}", "", *[line(x) for x in items if x["state"] == state], ""]
rows = [f"| {g['name']} | {g['text']} | {sum(x['state'] == 'done' for x in items if x['goal'] == k)} of {sum(x['goal'] == k for x in items)} |" for k, g in goals.items()]
page = "\n".join(["# Roadmap", "", "Written by `tools/progress.py` from `docs/progress.json`. Change that file, not this one.", "", "| Goal | What it means | Done |", "|---|---|---|", *rows, "",
                  *part("Now", "now"), *part("Next", "next"), *part("Later", "later"), *part("Done", "done"),
                  "Something is missing? [Open an issue](https://github.com/ZeWhiteRabbit/panafit/issues/new/choose) and say what you wanted to do.", ""])
path = os.path.join(ROOT, "ROADMAP.md")
if "--check" in sys.argv:
    if not os.path.exists(path) or open(path, encoding="utf-8").read() != page:
        sys.exit("ROADMAP.md is out of date. Run tools/progress.py and commit it.")
    print("The roadmap is up to date.")
else:
    open(path, "w", encoding="utf-8").write(page)
    print("ROADMAP.md is written.")
