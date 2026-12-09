"""Export the site's pages as boards for the design canvas.

The canvas shows `.dc.html` boards, each one self-contained. This script takes
the built pages (run tools/build_site.py first), styles/ and scripts/ and writes it out as boards, so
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

# One board per page, look and width. Heights are the page's measured height
# at that width, so each board shows the whole page.
BOARDS = [
    {"file": "Site-Desk.dc.html", "page": "index.html", "look": "desk", "width": 1280, "height": 3996},
    {"file": "Site-Desk-phone.dc.html", "page": "index.html", "look": "desk", "width": 390, "height": 4621},
    {"file": "Site-Scrapbook.dc.html", "page": "index.html", "look": "headline", "width": 1280, "height": 3850},
    {"file": "Site-Scrapbook-phone.dc.html", "page": "index.html", "look": "headline", "width": 390, "height": 4562},
    {"file": "Site-Stamps.dc.html", "page": "index.html", "look": "stamps", "width": 1280, "height": 3465},
    {"file": "Site-Stamps-phone.dc.html", "page": "index.html", "look": "stamps", "width": 390, "height": 4460},
    {"file": "Site-Letter.dc.html", "page": "index.html", "look": "letter", "width": 1280, "height": 2934},
    {"file": "Site-Letter-phone.dc.html", "page": "index.html", "look": "letter", "width": 390, "height": 3850},
    {"file": "Site-Events.dc.html", "page": "events.html", "look": "desk", "width": 1280, "height": 3339},
    {"file": "Site-Events-phone.dc.html", "page": "events.html", "look": "desk", "width": 390, "height": 3723},
    {"file": "Site-Eboard.dc.html", "page": "eboard.html", "look": "desk", "width": 1280, "height": 2361},
    {"file": "Site-Eboard-phone.dc.html", "page": "eboard.html", "look": "desk", "width": 390, "height": 2923},
    {"file": "Site-About.dc.html", "page": "about.html", "look": "desk", "width": 1280, "height": 3235},
    {"file": "Site-About-phone.dc.html", "page": "about.html", "look": "desk", "width": 390, "height": 3334},
]

# On the canvas, links between pages open the matching board.
PAGE_BOARDS = {
    "index.html": "Site-Desk.dc.html",
    "events.html": "Site-Events.dc.html",
    "eboard.html": "Site-Eboard.dc.html",
    "about.html": "Site-About.dc.html",
}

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
html,body{{margin:0;background:#EFE6D8}}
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
    css = swap_assets(strip_comments(bundle_css(ROOT / "styles" / "main.css")), assets)

    OUT.mkdir(parents=True, exist_ok=True)
    for board in BOARDS:
        font_link, body, scripts = page_parts(read(ROOT / board["page"]))
        js = "\n".join(read(ROOT / src).strip() for src in scripts if src not in SKIP_SCRIPTS)
        body = swap_assets(body, assets)
        for page, target in PAGE_BOARDS.items():
            body = body.replace(f'href="{page}', f'href="{target}')

        for name, text in (("markup", body), ("styles", css), ("scripts", js)):
            if "{{" in text:
                print(f"error: '{{{{' in the {name} would be read as a board placeholder", file=sys.stderr)
                return 1
            leftover = re.findall(r"assets/[\w./-]+", text)
            if leftover:
                print(f"error: no canvas copy listed for {sorted(set(leftover))}", file=sys.stderr)
                return 1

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
