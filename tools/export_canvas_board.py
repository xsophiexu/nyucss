"""Export the homepage as boards for the design canvas.

The canvas shows `.dc.html` boards, each one self-contained. This script takes
the real site (index.html, styles/, scripts/) and writes it out as boards, so
the canvas always shows the code that is in the repo rather than a redrawing.

    python tools/export_canvas_board.py

Output goes to dist/canvas/ (ignored by git). Asset paths are swapped for the
canvas's uploaded copies, listed in tools/canvas-assets.json.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "canvas"

# One board per look and width. Heights are the page's measured height at
# that width, so each board shows the whole page.
BOARDS = [
    {"file": "Site-Desk.dc.html", "look": "desk", "width": 1280, "height": 4334},
    {"file": "Site-Desk-phone.dc.html", "look": "desk", "width": 390, "height": 5258},
    {"file": "Site-Ledger.dc.html", "look": "ledger", "width": 1280, "height": 4690},
    {"file": "Site-Ledger-phone.dc.html", "look": "ledger", "width": 390, "height": 5360},
    {"file": "Site-Red.dc.html", "look": "red", "width": 1280, "height": 4438},
    {"file": "Site-Red-phone.dc.html", "look": "red", "width": 390, "height": 5314},
]

# Local-preview helpers that a board does not need.
SKIP_SCRIPTS = {"scripts/look.js"}

TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{font_link}
<style>
body{{margin:0}}
{css}
</style>
</helmet>
<div class="nyucss look-{look}">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
class Component extends DCLogic {{
componentDidMount() {{
{js}
}}
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
"""


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def bundle_css(entry: Path) -> str:
    """Follow the @import lines of the entry stylesheet, in order."""
    parts = []
    for line in read(entry).splitlines():
        match = re.match(r"\s*@import\s+url\(['\"]?([^'\")]+)['\"]?\)\s*;", line)
        if match:
            parts.append(read(entry.parent / match.group(1)).strip())
    return "\n\n".join(parts)


def strip_comments(css: str) -> str:
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def page_parts(html: str) -> tuple[str, str, list[str]]:
    """Return (font link, body markup, script paths) from index.html."""
    font = re.search(r'<link href="https://fonts\.googleapis\.com/css2[^>]*>', html)
    body = re.search(r"<body[^>]*>(.*)</body>", html, flags=re.S).group(1)
    scripts = re.findall(r'<script src="([^"]+)"[^>]*></script>', body)
    body = re.sub(r"<script\b[^>]*></script>\s*", "", body)
    body = re.sub(r"<!--.*?-->\s*", "", body, flags=re.S)
    return (font.group(0) if font else ""), body.strip(), scripts


def swap_assets(text: str, assets: dict[str, str]) -> str:
    """Point asset paths at the canvas's uploaded copies. Longest path first."""
    for local in sorted(assets, key=len, reverse=True):
        text = text.replace("../" + local, assets[local]).replace(local, assets[local])
    return text


def main() -> int:
    assets = json.loads(read(ROOT / "tools" / "canvas-assets.json"))["assets"]
    font_link, body, scripts = page_parts(read(ROOT / "index.html"))
    css = strip_comments(bundle_css(ROOT / "styles" / "main.css"))
    js = "\n".join(read(ROOT / src).strip() for src in scripts)

    body = swap_assets(body, assets)
    css = swap_assets(css, assets)

    for name, text in (("markup", body), ("styles", css), ("scripts", js)):
        if "{{" in text:
            print(f"error: '{{{{' in the {name} would be read as a board placeholder", file=sys.stderr)
            return 1
        leftover = re.findall(r"assets/[\w./-]+", text)
        if leftover:
            print(f"error: no canvas copy listed for {sorted(set(leftover))}", file=sys.stderr)
            return 1

    OUT.mkdir(parents=True, exist_ok=True)
    for board in BOARDS:
        props = json.dumps({"$preview": {"width": board["width"], "height": board["height"]}})
        html = TEMPLATE.format(
            title=board["file"].split(".")[0], look=board["look"],
            font_link=font_link, css=css, body=body, props=props, js=js,
        )
        (OUT / board["file"]).write_text(html, encoding="utf-8", newline="\n")
        print(f"wrote dist/canvas/{board['file']} ({len(html) // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
