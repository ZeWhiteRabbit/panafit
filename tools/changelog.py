#!/usr/bin/env python3
"""Writes the changelogs of the app and of the administration page. Each has its own numbers and its own file:
  web/src/lib/versions.json        -> CHANGELOG.md        tag vX.Y.Z
  web/src/lib/admin-versions.json  -> CHANGELOG-ADMIN.md  tag admin-vX.Y.Z
Both go online together, so one release can hold a new number of one of them or of both.
  changelog.py                   write both
  changelog.py --check           fail if one is out of date
  changelog.py --tags            the tags of the newest numbers
  changelog.py --notes TAG...    the text for a release with these new tags
  changelog.py --title TAG...    its title
  changelog.py --version         the newest number of the app"""
import json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PARTS = [("PanaFit", "versions.json", "CHANGELOG.md", "v"), ("PanaFit admin", "admin-versions.json", "CHANGELOG-ADMIN.md", "admin-v")]


def text(v):
    out = [f"**{v['title']}**", ""]
    lists = [("For members", v["new"]), ("For the owner", v["owner"])] if v.get("owner") else [("", v["new"])]
    for head, items in lists:
        if items:
            out += [*([f"### {head}"] if head else []), *[f"- {x}" for x in items], ""]
    if v.get("nas"):
        out += ["### Change on the server", v["nas"], ""]
    return "\n".join(out)


def problems(name, versions):
    n = [tuple(map(int, v["version"].split("."))) for v in versions]
    if n != sorted(set(n), reverse=True):
        yield f"{name}: the versions are not in order, newest first."
    for v in versions:
        if not re.fullmatch(r"\d+\.\d+\.\d+", v["version"]) or not re.fullmatch(r"\d{4}-\d\d-\d\d", v["date"]) or not (v["new"] or v.get("owner")):
            yield f"{name} {v['version']} needs a number, a date and at least one change."


parts, bad = [], []
for name, src, out, tag in PARTS:
    versions = json.load(open(os.path.join(ROOT, "web/src/lib", src), encoding="utf-8"))
    bad += problems(name, versions)
    page = f"# {name}: changelog\n\nWritten by `tools/changelog.py` from `web/src/lib/{src}`. Change that file, not this one.\n\n" + "\n".join(f"## {v['version']} · {v['date']}\n{text(v)}" for v in versions)
    parts.append(dict(name=name, newest=versions[0], tag=tag + versions[0]["version"], path=os.path.join(ROOT, out), page=page))
if bad:
    sys.exit("\n".join(bad))
how, given = (sys.argv[1:2] or [""])[0], sys.argv[2:]
chosen = [p for p in parts if not given or p["tag"] in given]
if how == "--version":
    print(parts[0]["newest"]["version"])
elif how == "--tags":
    print("\n".join(p["tag"] for p in parts))
elif how == "--title":
    print(" and ".join(f"{p['name']} {p['newest']['version']}" for p in chosen))
elif how == "--notes":
    print("\n".join(f"## {p['name']} {p['newest']['version']}\n{text(p['newest'])}" for p in chosen))
elif how == "--check":
    for p in parts:
        if not os.path.exists(p["path"]) or open(p["path"], encoding="utf-8").read() != p["page"]:
            sys.exit(f"{os.path.basename(p['path'])} is out of date. Run tools/changelog.py and commit it.")
    print("The changelogs are up to date.")
else:
    for p in parts:
        open(p["path"], "w", encoding="utf-8").write(p["page"])
    print("CHANGELOG.md and CHANGELOG-ADMIN.md are written.")
