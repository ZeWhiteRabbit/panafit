#!/usr/bin/env python3
"""Writes CHANGELOG.md from web/src/lib/versions.json, the one place where versions are described.
  changelog.py            write it
  changelog.py --check    fail if it is out of date
  changelog.py --notes    the text of the newest version, for its release on GitHub
  changelog.py --version  the newest version number"""
import json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
versions = json.load(open(os.path.join(ROOT, "web/src/lib/versions.json"), encoding="utf-8"))


def text(v):
    out = [f"**{v['title']}**", ""]
    for head, items in (("For members", v["new"]), ("For the owner", v["owner"])):
        if items:
            out += [f"### {head}", *[f"- {x}" for x in items], ""]
    if v.get("nas"):
        out += ["### Change on the server", v["nas"], ""]
    return "\n".join(out)


def problems():
    n = [tuple(map(int, v["version"].split("."))) for v in versions]
    if n != sorted(set(n), reverse=True):
        yield "The versions are not in order, newest first."
    for v in versions:
        if not re.fullmatch(r"\d+\.\d+\.\d+", v["version"]) or not re.fullmatch(r"\d{4}-\d\d-\d\d", v["date"]) or not (v["new"] or v["owner"]):
            yield f"Version {v['version']} needs a number, a date and at least one change."


page = "# Changelog\n\nWritten by `tools/changelog.py` from `web/src/lib/versions.json`. Change that file, not this one.\n\n" + "\n".join(f"## {v['version']} · {v['date']}\n{text(v)}" for v in versions)
path = os.path.join(ROOT, "CHANGELOG.md")
if bad := list(problems()):
    sys.exit("\n".join(bad))
if "--version" in sys.argv:
    print(versions[0]["version"])
elif "--notes" in sys.argv:
    print(text(versions[0]))
elif "--check" in sys.argv:
    if not os.path.exists(path) or open(path, encoding="utf-8").read() != page:
        sys.exit("CHANGELOG.md is out of date. Run tools/changelog.py and commit it.")
    print("The changelog is up to date.")
else:
    open(path, "w", encoding="utf-8").write(page)
    print("CHANGELOG.md is written.")
