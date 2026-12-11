#!/usr/bin/env python3
"""
Glava, meni in noga so v vseh straneh enaki. Tukaj jih urediš enkrat,
nato poženeš:   python3 scripts/sestavi_strani.py
in skripta jih prepiše v vse .html strani (med oznake <!-- GLAVA --> in <!-- NOGA -->).

Glava in noga sta v HTML-ju zapisani statično (ne z JavaScriptom),
zato se stran pokaže takoj, brez poskakovanja.
"""
import re
from pathlib import Path

KOREN = Path(__file__).resolve().parent.parent

# (id strani, ime v meniju, povezava)  — ime je HTML, zato kratice zaščitimo pred prevajalnikom
MENI = [
    ("domov",      "Domov",                     "index.html"),
    ("novice",     "Novice",                    "novice.html"),
    ("literatura", "Literatura",                "literatura.html"),
    ("znanost",    "Znanost",                   "znanost.html"),
    ("zgodovina",  "Zgodovina",                 "zgodovina.html"),
    ("para",       '<span translate="no">Para NT</span>', "para-nt.html"),
    ("ndd",        '<span translate="no">NT</span> in <span translate="no">NDD</span>', "nt-ndd.html"),
    ("studenti",   '<span translate="no">NT</span> in študenti', "nt-studenti.html"),
    ("projekti",   "Projekti",                  "projekti.html"),
    ("pravila",    "Pravila",                   "pravila.html"),
    ("povezave",   "Povezave",                  "povezave.html"),
    ("avtor",      "O avtorju",                 "o-avtorju.html"),
]
# strani, ki v meniju označijo drug predal
ENAKO_KOT = {"knjiga": "literatura", "zapis": "novice"}

EMAIL = "miran.kondric@fsp.uni-lj.si"
GESLO = 'Namizni tenis<span aria-hidden="true">·</span>Znanost<span aria-hidden="true">·</span>Zgodovina'


def glava(stran: str) -> str:
    aktivna = ENAKO_KOT.get(stran, stran)
    vrstice = []
    for sid, ime, href in MENI:
        tok = ' aria-current="page"' if sid == aktivna else ""
        vrstice.append(f'      <li><a href="{href}"{tok}>{ime}</a></li>')
    meni = "\n".join(vrstice)
    razred = "glava naslovnica" if stran == "domov" else "glava"
    return f'''<!-- GLAVA -->
<a class="preskoci" href="#vsebina-strani">Preskoči na vsebino</a>
<div class="ozadje-pokrajina" aria-hidden="true"><img src="slike/goricko.png" alt=""></div>
<header class="{razred}" id="glava">
  <div class="wrap">
    <div class="glava-datum"><span class="kraj">Ljubljana · Radenci</span><time class="danes"></time></div>
    <div class="glava-vrh">
      <div>
        <a class="ime" href="index.html">Miran Kondrič</a>
        <p class="geslo">{GESLO}</p>
      </div>
      <img class="glava-risba" src="slike/lopar.svg" alt="" width="280" height="130">
    </div>
  </div>
  <nav class="meni" id="meni" aria-label="Glavna navigacija">
    <ul class="wrap">
{meni}
    </ul>
  </nav>
</header>
<!-- /GLAVA -->'''


NOGA = f'''<!-- NOGA -->
<footer class="noga" id="kontakt">
  <div class="wrap">
    <div class="noga-mreza">
      <div class="noga-ime">
        <img src="slike/lopar.svg" alt="" width="280" height="130" loading="lazy">
        <div><strong>Miran Kondrič</strong><p class="geslo">{GESLO}</p></div>
      </div>
      <div>
        <h3>Pišite mi</h3>
        <p><a class="email" href="mailto:{EMAIL}">{EMAIL}</a></p>
      </div>
      <div>
        <h3>Naslov</h3>
        <p>Univerza v Ljubljani<br>Fakulteta za šport<br>Gortanova 22<br>1000 Ljubljana</p>
      </div>
    </div>
    <div class="spodaj"><span>© <span class="leto-zdaj">2026</span> Miran Kondrič</span><a href="#glava">Na vrh ↑</a></div>
  </div>
  <div class="noga-pas" aria-hidden="true"></div>
</footer>
<!-- /NOGA -->'''

PISAVE = '''<link rel="preload" href="pisave/playfair-display-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="pisave/source-serif-4-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>'''


def obdelaj(pot: Path):
    html = pot.read_text(encoding="utf-8")
    m = re.search(r'<body[^>]*data-stran="([^"]+)"', html)
    if not m:
        return False
    stran = m.group(1)

    # Googlove pisave -> naše
    html = re.sub(r'<link rel="preconnect" href="https://fonts\.(googleapis|gstatic)\.com"[^>]*>\n?', "", html)
    html = re.sub(r'<link href="https://fonts\.googleapis\.com[^>]*>\n?', "", html)
    if "pisave/playfair" not in html:
        html = html.replace('<link rel="stylesheet" href="style.css">', PISAVE + '\n<link rel="stylesheet" href="style.css">', 1)

    # pokrajina v ozadju je del glave (spodaj); stare odstranimo
    html = re.sub(r'<div class="ozadje-pokrajina"[^\n]*?</div>\n?', "", html)

    # glava
    if "<!-- GLAVA -->" in html:
        html = re.sub(r"<!-- GLAVA -->[\s\S]*?<!-- /GLAVA -->", lambda _: glava(stran), html)
    else:
        html = re.sub(r'<header class="masthead[\s\S]*?</header>', lambda _: glava(stran), html, count=1)
    # noga
    if "<!-- NOGA -->" in html:
        html = re.sub(r"<!-- NOGA -->[\s\S]*?<!-- /NOGA -->", lambda _: NOGA, html)
    else:
        html = re.sub(r'<footer class="noga"[\s\S]*?</footer>', lambda _: NOGA, html, count=1)

    # skok na vsebino
    if 'id="vsebina-strani"' not in html:
        html = re.sub(r"<main([^>]*)>", r'<main\1 id="vsebina-strani">', html, count=1)

    pot.write_text(html, encoding="utf-8")
    return True


if __name__ == "__main__":
    for p in sorted(KOREN.glob("*.html")):
        if p.name == "porocilo.html":
            continue  # zasebna stran za poročila ima svojo preprosto obliko
        print(("✓ " if obdelaj(p) else "– ") + p.name)
