#!/usr/bin/env python3
"""Builds 2D Tool: joins the files in src/ into single-file web pages in ../2D-Tool/.

Run:  python3 build.py        (needs only Python 3, no installs, no internet)
"""
import base64, json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE / "src", HERE.parent / "2D-Tool"
read = lambda name: (SRC / name).read_text(encoding="utf-8")

# The app, in load order (later files use things defined in earlier ones)
APP = ["core", "rules", "synth", "battle", "layers", "spawn", "game", "synthow", "moves", "anim", "menu", "editor", "select",
       "animed", "rulesed", "synthed", "pixelart", "paint", "map", "rooms", "flags", "dnd", "project", "data"]

# Pages that open one particular project kept in a private GitHub repo: folder name -> where the project lives
PROJECTS = {
    "SerpentSynth": {"title": "Serpent Synth", "owner": "Pallasayde", "repo": "private-project-data", "path": "SerpentSynth"},
}

js = "".join(read(f + ".js") for f in APP)
js = js.replace("/*__GRID__*/", "null").replace("/*__ROUTES__*/", "null")            # no built-in world map
js = 'const PT_B64="' + base64.b64encode((SRC / "pixel-art.html").read_bytes()).decode() + '";\n' + js   # Pixel Art runs in its own frame
page = read("shell.html").replace("/*__SCRIPT__*/", js)


def with_scripts(html, *scripts):
    """Put scripts in front of the app's own script."""
    i = html.index("<script>")
    return html[:i] + "".join("<script>" + s + "</script>\n" for s in scripts) + html[i:]


def write(path, html):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(html, encoding="utf-8", newline="\n")
    print(f"{path.relative_to(OUT.parent)}  {len(html):,} characters")


fmt, store = read("format.js"), read("local-storage.js")
config = lambda c: "window.__LOCAL=" + json.dumps(c) + ";"

# The public page: starts empty, everything stays in the visitor's browser
write(OUT / "index.html", with_scripts(page, config({"db": "2d-tool", "online": True}), fmt, store))
# One page per GitHub-kept project
for folder, p in PROJECTS.items():
    cfg = {"db": "2d-tool:" + folder, "online": True, "name": p["title"], "root": "../",
           "git": {"owner": p["owner"], "repo": p["repo"], "path": p["path"], "title": p["title"]}}
    write(OUT / folder / "index.html", with_scripts(page, config(cfg), fmt, read("github.js"), store))
# The downloadable version that runs from a file
write(OUT / "offline.html", re.sub(r"<title>(.*?)</title>", r"<title>\1 (offline)</title>", with_scripts(page, fmt, store), count=1))
