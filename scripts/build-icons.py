"""Génère les icônes PNG de la PWA depuis le dessin du favicon (cocotte fumante).

Usage : python scripts/build-icons.py   (nécessite `pip install playwright` et `python -m playwright install chromium`)
Sortie : public/icons/icon-192.png, icon-512.png, maskable-512.png, apple-touch-icon.png
"""

from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"

# Dessin dans un carré 64×64 : cocotte pistache, vapeur bordeaux clair.
GLYPH = (
    '<path d="M14 30h36v6a14 14 0 0 1-14 14h-8a14 14 0 0 1-14-14z" fill="#E4E9D8"/>'
    '<path d="M10 30h44" stroke="#E4E9D8" stroke-width="4" stroke-linecap="round"/>'
    '<path d="M26 22c0-4 4-4 4-8M36 22c0-4 4-4 4-8" stroke="#C9536A" stroke-width="3.5" '
    'stroke-linecap="round" fill="none"/>'
)

# « any » : carré arrondi, coins transparents.
ROUNDED = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1D4733"/>{GLYPH}</svg>'

# « maskable » : fond plein, dessin réduit dans la zone sûre (cercle de 80 % du côté).
MASKABLE = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#1D4733"/>'
    f'<g transform="translate(32 33) scale(0.68) translate(-32 -32)">{GLYPH}</g></svg>'
)

ICONS = [
    ("icon-192.png", ROUNDED, 192),
    ("icon-512.png", ROUNDED, 512),
    ("maskable-512.png", MASKABLE, 512),
    # iOS arrondit lui-même les coins : fond plein.
    ("apple-touch-icon.png", MASKABLE, 180),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for name, svg, size in ICONS:
            page = browser.new_page(viewport={"width": size, "height": size})
            page.set_content(
                f'<html><body style="margin:0;background:transparent">'
                f'<div style="width:{size}px;height:{size}px">{svg.replace("<svg ", f"<svg width=\"{size}\" height=\"{size}\" ")}</div>'
                f"</body></html>"
            )
            page.screenshot(path=str(OUT / name), omit_background=True)
            page.close()
            print(f"{name} ({size}px)")
        browser.close()


if __name__ == "__main__":
    main()
