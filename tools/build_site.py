"""Build the site's pages from src/.

Each page in src/pages/ is the content of <main>. It is placed into
src/layout.html, which holds everything the pages share (head, icons, header,
footer, scripts). The finished pages are written to the repo root and
committed, so the site still serves as plain static files.

    python tools/build_site.py

A page starts with two comment lines:
    <!-- title: ... -->
    <!-- description: ... -->
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"


def build_page(layout: str, source: Path) -> str:
    text = source.read_text(encoding="utf-8")
    meta = dict(re.findall(r"<!--\s*(title|description):\s*(.*?)\s*-->\n?", text))
    content = re.sub(r"<!--\s*(title|description):.*?-->\n?", "", text).strip("\n")
    page = source.stem
    html = (
        layout.replace("%TITLE%", meta["title"])
        .replace("%DESCRIPTION%", meta["description"])
        .replace("%PAGE%", page)
        .replace("%CONTENT%", content)
    )
    # Mark this page's link in the header.
    link = f'<a class="site-nav__link" href="{source.name}">'
    return html.replace(link, link[:-1] + ' aria-current="page">')


def main() -> int:
    layout = (SRC / "layout.html").read_text(encoding="utf-8")
    for source in sorted((SRC / "pages").glob("*.html")):
        (ROOT / source.name).write_text(build_page(layout, source), encoding="utf-8", newline="\n")
        print(f"built {source.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
