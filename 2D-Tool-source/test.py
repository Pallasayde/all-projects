#!/usr/bin/env python3
"""Quick check of the built pages. Needs: pip install playwright && playwright install chromium"""
import asyncio, functools, http.server, json, tempfile, threading, zipfile
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


async def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url, errors, outside = f"http://127.0.0.1:{srv.server_port}/2D-Tool/", [], []
    async with async_playwright() as p:
        b = await p.chromium.launch()

        async def fresh(address=url):
            pg = await (await b.new_context(viewport={"width": 1100, "height": 850}, accept_downloads=True)).new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("request", lambda r: r.url.startswith("http") and "127.0.0.1" not in r.url and outside.append(r.url))
            await pg.goto(address)
            return pg

        count = "c => Object.keys(__local.project().collections[c] || {}).length"
        pg = await fresh()
        await pg.click("#mYes", timeout=10000)                                   # "New project" asks for the world size
        await pg.wait_for_timeout(800)
        # make a tile type
        await pg.click("[data-tab=edit]"); await pg.click("[data-cat=tiletypes]"); await pg.click("[data-act=new]")
        await pg.fill("[data-p=name]", "Grass"); await pg.click("[data-act=save]"); await pg.wait_for_timeout(400)
        assert await pg.evaluate(count, "tiletypes") >= 1, "the tile type wasn't saved"
        # paint a rectangle with it
        await pg.click("[data-tab=paint]"); await pg.wait_for_timeout(400)
        await pg.locator("#pQuick [data-brush]").first.click(); await pg.click("#tab-paint [data-tool=rect]")
        box = await pg.locator("#pcv").bounding_box(); cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        await pg.mouse.move(cx - 40, cy - 40); await pg.mouse.down(); await pg.mouse.move(cx + 40, cy + 40, steps=5); await pg.mouse.up()
        await pg.wait_for_timeout(2500)
        assert await pg.evaluate(count, "tiles") >= 1, "the painting wasn't saved"
        # every tab opens
        for tab in ("play", "edit", "paint", "map", "pixelart"):
            await pg.click(f"[data-tab={tab}]"); await pg.wait_for_timeout(500)
        # it's still there after a reload, and survives a Zip into an empty browser
        await pg.reload(); await pg.wait_for_timeout(1500)
        assert await pg.evaluate(count, "tiles") >= 1, "the project didn't survive a reload"
        async with pg.expect_download() as d: await pg.click("#bExport")
        path = Path(tempfile.mkdtemp()) / "project.zip"; await (await d.value).save_as(path)
        files = zipfile.ZipFile(path).namelist(); assert "game.json" in files and "data/tile-types/grass.json" in files, files
        other = await fresh(); await other.wait_for_selector("#mImp", timeout=10000)
        async with other.expect_file_chooser() as fc: await other.click("#mImp")
        await (await fc.value).set_files(path); await other.wait_for_timeout(500)
        if await other.locator("#mBk").count(): await other.uncheck("#mBk")
        await other.click("#mYes"); await other.wait_for_timeout(2500)
        tiles = "() => JSON.stringify(Object.entries(__local.project().collections.tiles).sort())"
        assert await pg.evaluate(tiles) == await other.evaluate(tiles), "the map changed on its way through the Zip"
        # a private project page asks for its key and shows nothing else
        for folder in [f.parent.name for f in (ROOT / "2D-Tool").glob("*/index.html")]:
            q = await fresh(url + folder + "/"); await q.wait_for_selector("#ghK", timeout=10000)
        await b.close()
    assert not errors, errors
    assert not outside, f"contacted another site: {outside}"
    print("All good:", len(files), "files in the test project's Zip")


asyncio.run(main())
