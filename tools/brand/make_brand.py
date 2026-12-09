"""Génère le logo KrikStream (SVG puis PNG) à partir de la police Big Shoulders Display."""
import subprocess
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FONT, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

AMBRE = "#e3a548"
CLAIR = "#efe8dc"
SOMBRE = "#15120f"

# Triangle de lecture entaillé à gauche : l'entaille dessine un K.
SYMBOLE = "M0 0 L100 57.7 L0 115.4 L0 75 L32 57.7 L0 40.4 Z"
SYM_W, SYM_H = 100, 115.4


def mot(texte, taille):
    font = TTFont(FONT)
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upm = font["head"].unitsPerEm
    asc = font["OS/2"].sCapHeight or font["hhea"].ascent
    k = taille / upm
    pen = SVGPathPen(gs)
    x = 0
    for ch in texte:
        name = cmap[ord(ch)]
        gs[name].draw(TransformPen(pen, (k, 0, 0, -k, x, asc * k)))
        x += gs[name].width * k + taille * 0.02
    return pen.getCommands(), x - taille * 0.02, asc * k


def ecrire(nom, svg):
    (OUT / f"{nom}.svg").write_text(svg)


def png(nom, largeur, hauteur=None, fichier=None):
    cible = OUT / (fichier or f"{nom}.png")
    args = ["rsvg-convert", "-w", str(largeur)]
    if hauteur:
        args += ["-h", str(hauteur)]
    subprocess.run(args + ["-o", str(cible), str(OUT / f"{nom}.svg")], check=True)


# Symbole seul, transparent, centré dans un carré.
pad = 18
cote = SYM_H + 2 * pad
ecrire("icon", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {cote} {cote}">'
       f'<path transform="translate({(cote - SYM_W) / 2 + 6} {pad})" d="{SYMBOLE}" fill="{AMBRE}"/></svg>')

# Icône d'appli : symbole sur fond sombre (favicon, écran d'accueil du téléphone).
ecrire("app-icon", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">'
       f'<rect width="160" height="160" rx="32" fill="{SOMBRE}"/>'
       f'<path transform="translate(36 22.3)" d="{SYMBOLE}" fill="{AMBRE}"/></svg>')

# Bannières : symbole + KRIKSTREAM.
d, larg, haut = mot("KRIKSTREAM", 150)
echelle = haut / SYM_H
ecart = 34
W = SYM_W * echelle + ecart + larg
marge = 24
for nom, couleur in (("banner-light", CLAIR), ("banner-dark", SOMBRE)):
    ecrire(nom, f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-marge} {-marge} {W + 2 * marge} {haut + 2 * marge}">'
           f'<path transform="scale({echelle})" d="{SYMBOLE}" fill="{AMBRE}"/>'
           f'<path transform="translate({SYM_W * echelle + ecart} 0)" d="{d}" fill="{couleur}"/></svg>')
    png(nom, 1302)

png("icon", 536)
for taille, fichier in ((180, "touchicon.png"), (72, "touchicon72.png"), (114, "touchicon114.png"),
                        (144, "touchicon144.png"), (512, "touchicon512.png"), (64, "favicon.png")):
    png("app-icon", taille, fichier=fichier)
subprocess.run(["convert", str(OUT / "favicon.png"), "-define", "icon:auto-resize=64,48,32,16",
                str(OUT / "favicon.ico")], check=True)
print("ok", sorted(p.name for p in OUT.iterdir()))
