# 2D Tool: source

Everything 2D Tool is made from. `build.py` joins these files into the single-file pages in `../2D-Tool/`, which is what the website serves.

    python3 build.py

It needs only Python 3: nothing to install, no internet, no accounts. **Change files here, never in `../2D-Tool/`**, because a build overwrites that folder. After a build, commit and push both folders to `main` and the website updates.

To try a change first, run `python3 -m http.server` in the folder above this one and open <http://localhost:8000/2D-Tool/>.

`python3 test.py` checks that the app opens, paints, saves, plays, and that a project survives a trip through a Zip. It needs Playwright (`pip install playwright && playwright install chromium`).

## What's in `src/`

| File | What it does |
|---|---|
| `shell.html` | The page itself: markup and styles. The scripts are inserted into it. |
| `core.js` | Shared data (`C` = everything in the project, `S` = the running game's state, `P` = the player), the world, tiles, conditions |
| `rules.js`, `battle.js` | Elements, damage maths, statuses; the battle system |
| `synth.js`, `synthow.js` | Synth rules and data; synth functions in the overworld |
| `layers.js`, `spawn.js` | Painted layers (decoration, above, zones, triggers, places); roaming monsters |
| `game.js`, `moves.js`, `anim.js`, `menu.js` | The game loop, input, drawing and cutscene steps; movement; animations; pause menu and save slots |
| `editor.js`, `select.js`, `animed.js`, `rulesed.js`, `synthed.js`, `flags.js`, `rooms.js`, `dnd.js` | The Edit tab: lists and forms, Select mode, animations and sheet cutting, battle rules, synth, flags, rooms, dragging steps |
| `paint.js`, `map.js` | The Paint and Map tabs |
| `pixelart.js`, `pixel-art.html` | The Pixel Art tab: the link to the project, and the drawing app itself (a complete page that runs in its own frame) |
| `format.js` | The project format: a project in memory to files and back, and reading/writing Zips |
| `project.js` | Import, export, world size, new project |
| `data.js` | Loads the project, watches it for changes, starts the app. Must be last. |
| `local-storage.js` | Keeps the project in the browser (IndexedDB) |
| `github.js` | Only on pages listed under `PROJECTS` in `build.py`: loads the project from a private GitHub repo and saves it back |

The scripts share one scope and load in the order listed in `build.py`; there are no modules. The app reaches its storage through a small interface, `window.claude.use("db" | "assets" | "user" | "downloads")`. The name is left over from where the tool was first made. Here `local-storage.js` provides it, and nothing goes to an outside service.

## Rules worth keeping

- **Don't rename the browser databases** (`2d-tool`, `2d-tool:<project>`, `rpg-studio-offline`) or the `rpgstudio.*` / `2dtool.*` settings keys. People's saved projects are stored under those names.
- **Old projects must keep opening.** If the project format changes, raise `VERSION` in `format.js` and keep reading the older versions.
- **alert, confirm and prompt aren't used.** Use `askConfirm` and `askText`.
- No project data belongs in this repo.

`GUIDE.md` describes how every feature behaves and why.
