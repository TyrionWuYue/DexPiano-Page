"""Serve a fresh, self-contained Pages preview with HTTP Range support for video."""
from pathlib import Path
import subprocess

from aiohttp import web

ROOT = Path(__file__).resolve().parents[1]


async def page(request):
    # Render on each visit so a tab cannot pair new markup with cached player scripts.
    html = subprocess.check_output(["node", "scripts/render-page.mjs"], cwd=ROOT)
    return web.Response(body=html, content_type="text/html", charset="utf-8",
                        headers={"Cache-Control": "no-store"})


if __name__ == "__main__":
    app = web.Application()
    app.router.add_get("/", page)
    app.router.add_get("/index.html", page)
    app.router.add_static("/", ROOT / "dist")
    web.run_app(app, host="127.0.0.1", port=8080, access_log=None)
