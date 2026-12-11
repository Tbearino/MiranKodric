#!/usr/bin/env python3
"""Pripravi knjige za spletni bralnik.

Za vsako datoteko v knjige/izvirniki/ (PDF, Word, ODT) ustvari mapo knjiga/<ime>/:
  strani/001.webp …     strani za listanje
  strani-hd/001.webp …  ostrejše strani za lupo
  naslovnica.webp       prva stran kot naslovnica
  podatki.json          število strani, velikost, kontrolna vsota izvirnika

Knjige, ki se niso spremenile (enaka kontrolna vsota), preskoči.
Mape knjig, katerih izvirnik je bil izbrisan, odstrani.
Zažene ga GitHub Action (.github/workflows/knjige.yml).
"""
import glob
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata

from PIL import Image

IZVIRNIKI = 'knjige/izvirniki'
CILJ = 'knjiga'
KONCNICE = {'.pdf', '.docx', '.doc', '.odt'}
DPI, DPI_HD = 105, 190
KAKOVOST, KAKOVOST_HD = 68, 60


def ime_knjige(pot):
    s = os.path.splitext(os.path.basename(pot))[0]
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return s[:60] or 'knjiga'


def kontrolna_vsota(pot):
    h = hashlib.sha256()
    with open(pot, 'rb') as f:
        for kos in iter(lambda: f.read(1 << 20), b''):
            h.update(kos)
    return h.hexdigest()


def v_pdf(pot, zacasno):
    if pot.lower().endswith('.pdf'):
        return pot
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', zacasno, pot],
                   check=True, stdout=subprocess.DEVNULL, timeout=600)
    pdf = os.path.join(zacasno, os.path.splitext(os.path.basename(pot))[0] + '.pdf')
    if not os.path.exists(pdf):
        raise RuntimeError(f'Pretvorba v PDF ni uspela: {pot}')
    return pdf


def izrisi(pdf, dpi, mapa, kakovost, zacasno, predpona):
    os.makedirs(mapa, exist_ok=True)
    osnova = os.path.join(zacasno, predpona)
    subprocess.run(['pdftoppm', '-r', str(dpi), '-png', pdf, osnova], check=True, timeout=1800)
    png = sorted(glob.glob(osnova + '-*.png'), key=lambda p: int(re.search(r'-(\d+)\.png$', p).group(1)))
    cifre = max(3, len(str(len(png))))
    velikost = None
    for i, p in enumerate(png, 1):
        with Image.open(p) as im:
            im = im.convert('RGB')
            velikost = velikost or im.size
            im.save(os.path.join(mapa, f'{i:0{cifre}d}.webp'), 'WEBP', quality=kakovost, method=4)
        os.remove(p)
    return len(png), cifre, velikost


def pripravi(pot):
    ime = ime_knjige(pot)
    mapa = os.path.join(CILJ, ime)
    datoteka_podatkov = os.path.join(mapa, 'podatki.json')
    vsota = kontrolna_vsota(pot)
    if os.path.exists(datoteka_podatkov):
        with open(datoteka_podatkov, encoding='utf-8') as f:
            if json.load(f).get('izvor_sha') == vsota:
                print(f'{ime}: brez sprememb')
                return False
    print(f'{ime}: pripravljam iz {pot}')
    for podmapa in ('strani', 'strani-hd'):
        shutil.rmtree(os.path.join(mapa, podmapa), ignore_errors=True)
    os.makedirs(mapa, exist_ok=True)
    with tempfile.TemporaryDirectory() as zacasno:
        pdf = v_pdf(pot, zacasno)
        n, cifre, (sirina, visina) = izrisi(pdf, DPI, os.path.join(mapa, 'strani'), KAKOVOST, zacasno, 's')
        izrisi(pdf, DPI_HD, os.path.join(mapa, 'strani-hd'), KAKOVOST_HD, zacasno, 'h')
    with Image.open(os.path.join(mapa, 'strani', f'{1:0{cifre}d}.webp')) as prva:
        prva = prva.copy()
        prva.thumbnail((900, 1400))
        prva.save(os.path.join(mapa, 'naslovnica.webp'), 'WEBP', quality=78)
    with open(datoteka_podatkov, 'w', encoding='utf-8') as f:
        json.dump({'strani': n, 'cifre': cifre, 'sirina': sirina, 'visina': visina,
                   'izvor': os.path.basename(pot), 'izvor_sha': vsota}, f, ensure_ascii=False, indent=2)
    print(f'{ime}: {n} strani')
    return True


def pocisti():
    """Odstrani knjige, katerih izvirnik ne obstaja več (samo tiste, ki jih je ustvaril ta program)."""
    for podatki in glob.glob(os.path.join(CILJ, '*', 'podatki.json')):
        with open(podatki, encoding='utf-8') as f:
            izvor = json.load(f).get('izvor')
        if izvor and not os.path.exists(os.path.join(IZVIRNIKI, izvor)):
            mapa = os.path.dirname(podatki)
            print(f'{os.path.basename(mapa)}: izvirnik izbrisan, odstranjujem')
            shutil.rmtree(mapa)


def main():
    izvirniki = [p for p in sorted(glob.glob(os.path.join(IZVIRNIKI, '*')))
                 if os.path.splitext(p)[1].lower() in KONCNICE]
    napake = 0
    for pot in izvirniki:
        try:
            pripravi(pot)
        except Exception as e:  # ena pokvarjena datoteka ne ustavi ostalih
            napake += 1
            print(f'NAPAKA pri {pot}: {e}', file=sys.stderr)
    pocisti()
    sys.exit(1 if napake else 0)


if __name__ == '__main__':
    main()
