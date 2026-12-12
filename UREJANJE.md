# Urejanje strani

## Kje je kaj

| Mapa / datoteka | Kaj vsebuje |
|---|---|
| `index.html`, `literatura.html`, `znanost.html` … | Strani. Vsebina pride iz mape `vsebina/`. |
| `knjiga.html`, `js/knjiga.js`, `knjiga/` | Bralnik knjige o Janezu Nemcu. |
| `vsebina/*.json` | Vsa besedila in seznami. To ureja urejevalnik. |
| `slike/vsebina/` | Slike, naložene prek urejevalnika (samodejno stisnjene v webp). |
| `js/skupno.js` | Meni, noga, prehodi. Meni spreminjaš v seznamu `PREDALI`. |
| `js/vsebina.js` | Kako se vsebina iz `vsebina/` izriše na strani. |
| `admin/` | Urejevalnik (Sveltia CMS 0.261.0). Nastavitve v `admin/config.yml`. |
| `api/auth.js`, `api/callback.js` | Varna prijava v urejevalnik prek GitHuba. |
| `api/ogledi.js` | Števec ogledov knjige. |
| `vercel.json` | Varnostne glave strani. |

## Nova knjiga z bralnikom

1. V urejevalniku: Literatura → dodaj knjigo → polje **Knjiga za branje na spletu** → naloži PDF (ali Word).
2. Ime datoteke naj bo kratko, brez šumnikov, npr. `nova-knjiga.pdf`. Velikost do 25 MB.
3. GitHub Action (`.github/workflows/knjige.yml`) v nekaj minutah pripravi strani v `knjiga/<ime>/`.
4. Knjiga se odpre na `knjiga.html?k=<ime>`, povezava v Literaturi se nastavi sama.
5. Kazalo: v urejevalniku dodaj poglavja s številko strani v PDF-ju.

Če se strani ne pripravijo: GitHub → repozitorij → Actions → Priprava knjig za bralnik.

## Statistika obiskov

Vercel → projekt → **Analytics**. Brez piškotkov, zato ni potrebna pasica za piškotke.
Vercel (Hobby) hrani podatke le en mesec, zato jih `api/statistika.js` vsako noč shrani v arhiv (Redis).

**Poročilo za poljubno obdobje:** `/porocilo.html` → geslo → obdobje → *Natisni ali shrani kot PDF*.

Potrebne spremenljivke v Vercelu: `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID`, `CRON_SECRET`, `POROCILO_GESLO`.

## Strojno prevajanje

Kratice (NT, NDD, Para NT) so v meniju označene, da jih brskalnik ne prevaja. V besedilih je bolje pisati polno: »namizni tenis«.

## Spremenljivke v Vercelu (Settings → Environment Variables)

| Ime | Vrednost |
|---|---|
| `GITHUB_CLIENT_ID` | iz GitHub OAuth aplikacije |
| `GITHUB_CLIENT_SECRET` | iz GitHub OAuth aplikacije (nikoli v kodo!) |
| `SITE_ORIGINS` | `https://miran-kodric.vercel.app` (ob lastni domeni dodaj še njo, z vejico) |
| `ALLOWED_GITHUB_USERS` | GitHub uporabniška imena z dostopom, npr. `Tbearino,mirankondric` |

## Nova lastna domena

1. Domeno dodaj v Vercelu.
2. V `admin/config.yml` zamenjaj `base_url`, `site_url` in `display_url`.
3. V GitHub OAuth aplikaciji popravi Homepage in Callback URL (`https://domena/api/callback`).
4. V Vercelu posodobi `SITE_ORIGINS` (nova domena naj bo prva).

## Varnost na kratko

- Glavna koda urejevalnika in knjižnice so gostovane na strani, ne na tujih strežnikih.
- Stran ne izvaja nobene vrinjene kode (`Content-Security-Policy` brez `unsafe-inline` za skripte).
- Vsebina iz urejevalnika se prikaže kot besedilo; markdown gre skozi DOMPurify.
- Povezave `javascript:` in slike s tujih strani se ne prikažejo.
- Prijava: CSRF zaščita, žeton gre samo oknu urejevalnika, dostop samo dovoljenim uporabnikom.
- Oba GitHub računa naj imata vklopljeno dvostopenjsko preverjanje (2FA).


## Glava, meni in noga (dizajn 2026)

Glava, meni in noga so v vseh straneh enaki. Urejaš jih na enem mestu:
`scripts/sestavi_strani.py` (seznam MENI, e-naslov, naslov), nato poženeš

    python3 scripts/sestavi_strani.py

in skripta jih prepiše v vse strani.

- Barve in pisave: na vrhu `style.css`. Pisave so na našem strežniku (mapa `pisave/`), brez Googla.
- Nove strani: `o-avtorju.html` (vsebina/avtor.json), `novice.html` (vsebina/novice.json + samodejno NT in NDD, študenti, projekti), `zapis.html?z=…` (zapis z lastnim besedilom).
- Fotografije ostanejo v naravnih barvah; pri tujih fotografijah vedno izpolni polje »Vir« (avtor in licenca).
