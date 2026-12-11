/* =========================================================
   PRIKAZ VSEBIN IZ UREJEVALNIKA
   Vsak predal prebere svojo datoteko iz mape vsebina/ in jo izriše.
   Vse besedilo gre na stran kot besedilo (textContent), markdown pa
   skozi DOMPurify, zato vsebina ne more vstaviti škodljive kode.
   ========================================================= */
(() => {
  const { el, povezava, varnaSlika, varnaPovezava, brezSumnikov, datumSl, md, naloziJSON } = window.MK;
  const stran = document.body.dataset.stran;
  const cilj = document.getElementById('vsebina');

  const prazno = (besedilo) => el('p', { class: 'prazno', text: besedilo });
  const napaka = () => prazno('Vsebine trenutno ni bilo mogoče naložiti. Osvežite stran čez nekaj trenutkov.');
  const uvod = (t) => { const u = document.getElementById('uvod'); if (u && t) u.replaceChildren(...md(t)); };
  const poDatumu = (a, b) => String(b.datum || b.leto || '').localeCompare(String(a.datum || a.leto || ''));
  const slika = (pot, alt = '', razred) => { const s = varnaSlika(pot); return s ? el('img', { src: s, alt, loading: 'lazy', class: razred }) : null; };

  /* Iskalnik: vpisano besedilo poišče po vseh poljih, brez šumnikov */
  const iskalnik = (oznaka, naIskanje) => {
    const id = `isci-${stran}`;
    const vnos = el('input', { type: 'search', id, placeholder: 'Vpišite besedo, avtorja, leto …', autocomplete: 'off' });
    let t;
    vnos.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => naIskanje(brezSumnikov(vnos.value).trim()), 120); });
    return el('div', { class: 'iskalnik' }, el('label', { for: id, text: oznaka }), vnos);
  };
  const ujema = (iskano, ...polja) => !iskano || iskano.split(/\s+/).every(b => brezSumnikov(polja.join(' ')).includes(b));

  /* Fotografija v enotnem okviru, s podnapisom in virom */
  const figura = (pot, podnapis, vir, razred = 'okvir') => {
    const img = slika(pot, podnapis || '');
    if (!img) return null;
    return el('figure', { class: razred }, img,
      podnapis || vir ? el('figcaption', {}, podnapis || '', vir ? el('span', { class: 'vir-slike', text: vir }) : null) : null);
  };

  /* Kartica — majhen časopisni članek (Novice, Projekti, Pravila, NDD, študenti) */
  const kartica = (k, { datum = true } = {}) => {
    const href = varnaPovezava(k.povezava);
    const img = slika(k.slika, '', 'foto');
    const foto = el('div', { class: 'foto-ovoj' }, img || el('div', { class: 'brez-foto', 'aria-hidden': 'true' }, el('img', { src: 'slike/lopar.svg', alt: '' })));
    const vsebina = el('div', { class: 'k-vsebina' },
      k.kategorija ? el('span', { class: 'kategorija', text: k.kategorija }) : null,
      el('h3', { text: k.naslov }),
      datum && k.datum ? el('time', { datetime: k.datum, text: datumSl(k.datum) }) : null,
      k.opis ? el('p', { text: k.opis }) : null,
      href ? el('span', { class: 'preberi vec', text: 'Preberi več' }) : null);
    if (!href) return el('article', { class: 'kartica' }, foto, vsebina);
    return povezava(href, [foto, vsebina], 'kartica');
  };

  /* Novičke: naslov, datum, nekaj vrstic, povezava Več, po želji slika */
  const novice = async (ime, praznoBesedilo) => {
    const d = await naloziJSON(ime); uvod(d.uvod);
    const vse = (d.novice || []).filter(n => n.objavljeno !== false && n.naslov).sort(poDatumu);
    cilj.replaceChildren(vse.length ? el('div', { class: 'kartice' }, vse.map(k => kartica(k))) : prazno(praznoBesedilo));
  };

  /* Vse novice na enem mestu: lastni zapisi + NT in NDD + študenti + projekti */
  const kratko = (s) => brezSumnikov(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  const vseNovice = async () => {
    const prazen = { novice: [], projekti: [], zapisi: [] };
    const [lastni, ndd, stu, proj] = await Promise.all(['novice', 'ndd', 'studenti', 'projekti'].map(i => naloziJSON(i).catch(() => prazen)));
    const vidno = (x) => x && x.naslov && x.objavljeno !== false;
    const zapisi = (lastni.zapisi || []).filter(vidno).map(z => ({ ...z,
      povezava: z.povezava || (z.besedilo ? `zapis.html?z=${kratko(z.naslov)}` : '') }));
    const vse = [
      ...zapisi,
      ...(ndd.novice || []).filter(vidno).map(n => ({ ...n, kategorija: 'NT in NDD' })),
      ...(stu.novice || []).filter(vidno).map(n => ({ ...n, kategorija: 'Študenti' })),
      ...(proj.projekti || []).filter(vidno).map(n => ({ ...n, kategorija: 'Projekti' }))
    ].sort(poDatumu);
    return { uvod: lastni.uvod, vse };
  };

  const RISALCI = {
    /* ---------------- DOMOV ---------------- */
    async domov() {
      const [d, nov, zn, avtor] = await Promise.all([
        naloziJSON('domov'),
        vseNovice().catch(() => ({ vse: [] })),
        naloziJSON('znanost').catch(() => ({ objave: [] })),
        naloziJSON('avtor').catch(() => ({}))]);
      const $ = (id) => document.getElementById(id);
      if (d.uvod_oznaka) $('d-oznaka').textContent = d.uvod_oznaka;
      if (d.uvod_naslov) $('d-naslov').textContent = d.uvod_naslov;
      if (d.uvod_besedilo) $('d-besedilo').replaceChildren(...md(d.uvod_besedilo));
      const s = varnaSlika(d.uvod_slika);
      if (s) { $('d-slika').src = s; $('d-slika').alt = d.uvod_podnapis || ''; $('d-podnapis').textContent = d.uvod_podnapis || ''; }
      else $('d-slika').closest('figure').remove();
      const as = varnaSlika(avtor.slika);
      if (as) $('d-avtor-slika').src = as;
      const prviOdstavek = String(avtor.besedilo || '').split(/\n{2,}/)[0];
      if (prviOdstavek) $('d-avtor-kratko').replaceChildren(...md(prviOdstavek, true));

      const kratke = nov.vse.slice(0, 6);
      if (kratke.length) {
        $('d-novo').hidden = false;
        $('d-novo-seznam').replaceChildren(...kratke.map(n => {
          const vsebina = [n.kategorija ? el('span', { class: 'kategorija', text: n.kategorija }) : null,
            el('strong', { text: n.naslov }), n.datum ? el('time', { datetime: n.datum, text: datumSl(n.datum) }) : null];
          return el('li', {}, varnaPovezava(n.povezava) ? povezava(n.povezava, vsebina) : el('span', {}, vsebina));
        }));
      }
      const zSliko = nov.vse.filter(n => varnaSlika(n.slika)).slice(0, 3);
      if (zSliko.length) { $('d-rubrike').hidden = false; $('d-novo-mreza').replaceChildren(...zSliko.map(k => kartica(k))); }
      const clanki = (zn.objave || []).filter(o => o.citat).sort(poDatumu).slice(0, 3);
      if (clanki.length) {
        $('d-znanost').hidden = false;
        $('d-znanost-seznam').replaceChildren(...clanki.map(o => el('li', {},
          el('span', { class: 'leto', text: o.leto || '' }), el('p', { class: 'citat' }, ...md(o.citat, true)))));
      }
    },

    /* ---------------- LITERATURA ---------------- */
    async literatura() {
      const d = await naloziJSON('literatura'); uvod(d.uvod);
      const knjige = (d.knjige || []).filter(k => k.naslov).sort(poDatumu);
      if (!knjige.length) return cilj.replaceChildren(prazno('Knjige bodo kmalu dodane.'));
      const imeKnjige = (pot) => String(pot || '').split('/').pop().replace(/\.[^.]+$/, '').toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
      cilj.replaceChildren(el('ol', { class: 'knjige' }, knjige.map(k => {
        const id = k.datoteka ? imeKnjige(k.datoteka) : '';
        if (id) k.bralnik = true;
        const href = id ? `knjiga.html?k=${id}` : varnaPovezava(k.povezava);
        const naslovnica = slika(k.naslovnica, `Naslovnica: ${k.naslov}`) || (id ? slika(`knjiga/${id}/naslovnica.webp`, `Naslovnica: ${k.naslov}`) : null) ||
          el('div', { class: 'brez-naslovnice', 'aria-hidden': 'true' }, el('span', { text: k.naslov }));
        return el('li', { class: 'knjiga' },
          href ? povezava(href, naslovnica, 'knjiga-naslovnica') : el('div', { class: 'knjiga-naslovnica' }, naslovnica),
          el('div', { class: 'knjiga-podatki' },
            el('p', { class: 'knjiga-oznaka', text: [k.leto, k.vrsta].filter(Boolean).join(' · ') }),
            el('h2', {}, href ? povezava(href, k.naslov) : k.naslov),
            k.avtorji ? el('p', { class: 'knjiga-avtorji', text: k.avtorji }) : null,
            k.opis ? el('p', { text: k.opis }) : null,
            href ? el('div', { class: 'gumbi' }, povezava(href, k.bralnik ? 'Preberi na spletu' : 'Več o knjigi', 'gumb polno')) : null));
      })));
    },

    /* ---------------- ZNANOST ---------------- */
    async znanost() {
      const d = await naloziJSON('znanost'); uvod(d.uvod);
      const vse = (d.objave || []).filter(o => o.citat).sort(poDatumu);
      if (!vse.length) return cilj.replaceChildren(prazno('Objave bodo kmalu dodane.'));
      const seznam = el('ol', { class: 'objave' });
      const stevec = el('p', { class: 'stevec-zadetkov', 'aria-live': 'polite' });
      const samoMoji = el('input', { type: 'checkbox', id: 'samo-avtorski' });
      let iskano = '';
      const izris = () => {
        const zadetki = vse.filter(o => (!samoMoji.checked || o.avtorski) && ujema(iskano, o.citat, o.leto, o.kljucne_besede, o.abstrakt));
        stevec.textContent = `Prikazanih ${zadetki.length} od ${vse.length} objav`;
        seznam.replaceChildren(...(zadetki.length ? zadetki.map(o => el('li', { class: 'objava' },
          el('span', { class: 'leto', text: o.leto || '' }),
          el('div', {},
            el('p', { class: 'citat' }, ...md(o.citat, true)),
            el('div', { class: 'objava-dodatki' },
              o.avtorski ? el('span', { class: 'znacka', text: 'Avtorski članek' }) : null,
              varnaPovezava(o.povezava) ? povezava(o.povezava, 'Odpri članek', 'odpri') : null),
            o.kljucne_besede ? el('p', { class: 'kljucne', text: o.kljucne_besede }) : null,
            o.abstrakt ? el('details', { class: 'abstrakt' }, el('summary', { text: 'Povzetek' }), el('div', {}, ...md(o.abstrakt))) : null))) :
          [el('li', { class: 'prazno', text: 'Ni zadetkov. Poskusite z drugo besedo.' })]));
      };
      samoMoji.addEventListener('change', izris);
      cilj.replaceChildren(
        el('div', { class: 'orodja' },
          iskalnik('Iskanje po objavah', v => { iskano = v; izris(); }),
          el('label', { class: 'stikalo', for: 'samo-avtorski' }, samoMoji, 'Samo avtorski članki')),
        stevec, seznam);
      izris();
    },

    /* ---------------- ZGODOVINA ---------------- */
    async zgodovina() {
      const d = await naloziJSON('zgodovina');
      const $ = (id) => document.getElementById(id);
      if (d.oznaka) $('z-oznaka').textContent = d.oznaka;
      if (d.naslov) $('z-naslov').textContent = d.naslov;
      if (d.podnaslov) $('z-podnaslov').textContent = d.podnaslov; else $('z-podnaslov').remove();
      uvod(d.uvod);

      const gs = varnaSlika(d.glavna_slika);
      if (gs) {
        $('z-glavna-slika').src = gs; $('z-glavna-slika').alt = d.glavna_podnapis || '';
        $('z-glavna-podnapis').replaceChildren(d.glavna_podnapis || '', d.glavna_vir ? el('span', { class: 'vir-slike', text: d.glavna_vir }) : '');
        $('z-glavna').hidden = false;
      }

      const cas = (d.casovnica || []).filter(c => c.leto || c.naslov);
      const fotke = (d.fotografije || []).map(f => figura(f.slika, f.podnapis, f.vir)).filter(Boolean);
      const mej = (d.mejniki || []).filter(m => m.leto);
      $('z-casovnica').replaceChildren(...cas.map(c => el('li', {},
        el('span', { class: 'l', text: c.leto || '' }),
        c.naslov ? el('strong', { text: c.naslov }) : null,
        c.opis ? el('p', { text: c.opis }) : null)));
      const srednji = [...fotke];
      if (d.citat) srednji.splice(Math.min(1, srednji.length), 0, el('blockquote', { class: 'citat-blok' },
        el('p', { text: d.citat }), d.citat_avtor ? el('footer', { text: d.citat_avtor }) : null));
      $('z-srednji').replaceChildren(...srednji);
      $('z-mejniki').replaceChildren(...mej.map(m => el('li', {}, el('span', { class: 'l', text: m.leto }), el('span', { text: m.opis || '' }))));
      if (!mej.length) $('z-mejniki-ovoj').remove();
      if (!cas.length) $('casovnica-naslov').parentElement.remove();
      if (!srednji.length) $('z-srednji').remove();
      if (cas.length || srednji.length || mej.length) $('z-mreza').hidden = false;

      const arhiv = (d.arhiv || []).map(f => figura(f.slika, f.podnapis, f.vir)).filter(Boolean);
      if (arhiv.length) { $('z-arhiv').replaceChildren(...arhiv); $('z-arhiv-ovoj').hidden = false; }

      /* Poglavja (daljši zapisi) */
      const poglavja = (d.poglavja || []).filter(p => p.naslov);
      if (!poglavja.length) return cilj.remove();
      const id = (i) => `poglavje-${i + 1}`;
      const tabela = (besedilo) => {
        const vrstice = String(besedilo || '').split(/\r?\n/).map(v => v.trimEnd()).filter(Boolean);
        if (vrstice.length < 2) return null;
        const loci = vrstice[0].includes('\t') ? '\t' : vrstice[0].includes(';') ? ';' : '|';
        const celice = vrstice.map(v => v.split(loci).map(c => c.trim()));
        return el('div', { class: 'tabela-ovoj' }, el('table', {},
          el('thead', {}, el('tr', {}, celice[0].map(c => el('th', { scope: 'col', text: c })))),
          el('tbody', {}, celice.slice(1).map(v => el('tr', {}, v.map(c => el('td', { text: c })))))));
      };
      cilj.replaceChildren(
        el('div', { class: 'rubrika' }, el('h2', { text: 'Zapisi' })),
        poglavja.length > 1 ? el('nav', { class: 'poglavja-kazalo', 'aria-label': 'Poglavja' },
          poglavja.map((p, i) => el('a', { href: `#${id(i)}`, text: p.naslov }))) : '',
        ...poglavja.map((p, i) => el('section', { class: 'poglavje', id: id(i) },
          el('h2', { text: p.naslov }),
          el('div', { class: 'clanek' }, ...md(p.besedilo)),
          figura(p.slika, p.podnapis, p.vir),
          tabela(p.tabela))));
    },

    /* ---------------- O AVTORJU ---------------- */
    async avtor() {
      const d = await naloziJSON('avtor');
      const $ = (id) => document.getElementById(id);
      if (d.oznaka) $('a-oznaka').textContent = d.oznaka;
      if (d.naslov) $('a-naslov').textContent = d.naslov;
      $('a-besedilo').replaceChildren(...md(d.besedilo));
      const s = varnaSlika(d.slika);
      if (s) { $('a-slika').src = s; $('a-podnapis').textContent = d.podnapis || ''; if (!d.podnapis) $('a-podnapis').remove(); }
      const cas = (d.casovnica || []).filter(c => c.leto);
      if (cas.length) {
        $('a-casovnica').replaceChildren(...cas.map(c => el('li', {}, el('span', { class: 'l', text: c.leto }), el('p', { text: c.dogodek || '' }))));
        $('a-casovnica-ovoj').hidden = false;
      }
      const pov = (d.povezave || []).filter(p => p.naslov);
      if (pov.length) {
        $('a-povezave').replaceChildren(...pov.map(p => {
          const vsebina = [el('span', {}, el('strong', { text: p.naslov }), p.opis ? el('small', { text: p.opis }) : null),
            el('span', { class: 'puscica', 'aria-hidden': 'true', text: '→' })];
          return el('li', {}, varnaPovezava(p.povezava) ? povezava(p.povezava, vsebina) : el('span', { class: 'brez' }, vsebina));
        }));
        $('a-povezave-ovoj').hidden = false;
      }
    },

    /* ---------------- NOVICE IN ZAPISI ---------------- */
    async novice() {
      const izdaja = document.getElementById('izdaja');
      const danes = new Date();
      izdaja.replaceChildren(`Letnik ${danes.getFullYear() - 2024}`, el('br'),
        danes.toLocaleDateString('sl-SI', { day: 'numeric', month: 'long', year: 'numeric' }));
      const { uvod: u, vse } = await vseNovice();
      uvod(u);
      if (!vse.length) return cilj.replaceChildren(prazno('Novice bodo objavljene tukaj.'));

      const glavna = vse.find(n => n.izpostavljeno && varnaSlika(n.slika)) || vse.find(n => varnaSlika(n.slika)) || vse[0];
      const ostale = vse.filter(n => n !== glavna);
      const href = varnaPovezava(glavna.povezava);
      const glavnaVsebina = [
        el('div', { class: 'foto-ovoj' }, slika(glavna.slika, '', 'foto') || el('div', { class: 'brez-foto' })),
        el('div', {},
          glavna.kategorija ? el('span', { class: 'kategorija', text: glavna.kategorija }) : null,
          el('h2', { text: glavna.naslov }),
          glavna.datum ? el('p', { class: 'k-datum', text: datumSl(glavna.datum) }) : null,
          glavna.opis ? el('p', { text: glavna.opis }) : null,
          href ? el('span', { class: 'preberi', text: 'Preberi več' }) : null)];
      const izp = href ? povezava(href, glavnaVsebina, 'izpostavljeno') : el('article', { class: 'izpostavljeno' }, glavnaVsebina);

      const mreza = el('div', { class: 'novice-mreza' });
      const kategorije = [...new Set(ostale.map(n => n.kategorija).filter(Boolean))];
      let izbrana = '';
      const izris = () => {
        const z = ostale.filter(n => !izbrana || n.kategorija === izbrana);
        mreza.replaceChildren(...z.map(n => kartica(n)));
      };
      const filtri = kategorije.length > 1 ? el('div', { class: 'filtri', role: 'group', 'aria-label': 'Prikaži kategorijo' },
        ['', ...kategorije].map(k => {
          const b = el('button', { type: 'button', 'aria-pressed': String(k === ''), text: k || 'Vse' });
          b.addEventListener('click', () => {
            izbrana = k; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); izris();
          });
          return b;
        })) : null;
      cilj.replaceChildren(izp, ostale.length ? el('div', { class: 'rubrika' }, el('h2', { text: 'Iz drugih rubrik' })) : '', filtri || '', mreza);
      izris();
    },

    /* ---------------- POSAMEZEN ZAPIS ---------------- */
    async zapis() {
      const d = await naloziJSON('novice');
      const iskan = new URLSearchParams(location.search).get('z') || '';
      const z = (d.zapisi || []).find(x => x.naslov && x.objavljeno !== false && kratko(x.naslov) === iskan);
      if (!z) return cilj.replaceChildren(prazno('Zapisa ni bilo mogoče najti.'), el('p', { class: 'zapis-nazaj' }, el('a', { class: 'preberi', href: 'novice.html', text: 'Vse novice in zapisi' })));
      document.title = `${z.naslov} — Miran Kondrič`;
      cilj.replaceChildren(
        el('header', { class: 'naslovje' },
          el('p', { class: 'oznaka', text: z.kategorija || 'Zapis' }),
          el('h1', { class: 'zapis-naslov', text: z.naslov }),
          z.opis ? el('p', { class: 'podnaslov', text: z.opis }) : null,
          z.datum ? el('p', { class: 'k-datum', text: datumSl(z.datum) }) : null),
        figura(z.slika, z.podnapis, z.vir),
        el('div', { class: 'clanek' }, ...md(z.besedilo)),
        el('p', { class: 'zapis-nazaj' }, el('a', { class: 'preberi', href: 'novice.html', text: 'Vse novice in zapisi' })));
    },

    /* ---------------- PARA NT ---------------- */
    async para() {
      const d = await naloziJSON('para'); uvod(d.uvod);
      const vse = (d.clanki || []).filter(c => c.naslov).sort(poDatumu);
      if (!vse.length) return cilj.replaceChildren(prazno('Članki bodo kmalu dodani.'));
      const mreza = el('div', { class: 'izrezki-mreza' });
      const stevec = el('p', { class: 'stevec-zadetkov', 'aria-live': 'polite' });
      const izris = (iskano = '') => {
        const z = vse.filter(c => ujema(iskano, c.naslov, c.vir, c.opis, c.datum));
        stevec.textContent = `Prikazanih ${z.length} od ${vse.length} člankov`;
        mreza.replaceChildren(...(z.length ? z.map(c => el('article', { class: 'izrezek' },
          slika(c.izrezek, `Časopisni izrezek: ${c.naslov}`, 'izrezek-slika'),
          el('div', { class: 'izrezek-besedilo' },
            el('p', { class: 'izrezek-vir', text: [c.vir, datumSl(c.datum)].filter(Boolean).join(' · ') }),
            el('h3', {}, varnaPovezava(c.povezava) ? povezava(c.povezava, c.naslov) : c.naslov),
            c.opis ? el('p', { text: c.opis }) : null))) : [prazno('Ni zadetkov. Poskusite z drugo besedo.')]));
      };
      cilj.replaceChildren(el('div', { class: 'orodja' }, iskalnik('Iskanje po člankih', izris)), stevec, mreza);
      izris();
    },

    /* ---------------- PROJEKTI ---------------- */
    async projekti() {
      const d = await naloziJSON('projekti'); uvod(d.uvod);
      const vidni = (d.projekti || []).filter(p => p.objavljeno !== false && p.naslov).sort(poDatumu);
      cilj.replaceChildren(vidni.length ? el('div', { class: 'kartice' }, vidni.map(k => kartica(k))) : prazno('Novice o projektih bodo objavljene tukaj.'));
    },

    /* ---------------- NT IN NDD, NT IN ŠTUDENTI (novičke) ---------------- */
    async ndd() { await novice('ndd', 'Novice bodo objavljene tukaj.'); },
    async studenti() { await novice('studenti', 'Novice o dosežkih študentov bodo objavljene tukaj.'); },

    /* ---------------- PRAVILA ---------------- */
    async pravila() {
      const d = await naloziJSON('pravila'); uvod(d.uvod);
      const vsa = (d.pravila || []).filter(p => p.naslov);
      cilj.replaceChildren(vsa.length ? el('div', { class: 'kartice' }, vsa.map(k => kartica(k, { datum: false }))) : prazno('Pravila bodo kmalu dodana.'));
    },

    /* ---------------- POVEZAVE ---------------- */
    async povezave() {
      const d = await naloziJSON('povezave'); uvod(d.uvod);
      const vse = (d.povezave || []).filter(p => p.ime && varnaPovezava(p.povezava));
      if (!vse.length) return cilj.replaceChildren(prazno('Povezave bodo kmalu dodane.'));
      const skupine = new Map();
      vse.forEach(p => { const s = p.skupina || 'Ostalo'; if (!skupine.has(s)) skupine.set(s, []); skupine.get(s).push(p); });
      const zacetnice = (ime) => ime.replace(/\(.*?\)/g, '').split(/\s+/).filter(b => /^[A-ZČŠŽ]/.test(b)).slice(0, 2).map(b => b[0]).join('') || ime[0];
      cilj.replaceChildren(...[...skupine].map(([ime, seznam]) => el('section', { class: 'povezave-skupina' },
        skupine.size > 1 ? el('h2', { text: ime }) : null,
        el('ul', { class: 'povezave' }, seznam.map(p => el('li', {},
          povezava(p.povezava, [
            slika(p.logo, '', 'logo') || el('span', { class: 'monogram', 'aria-hidden': 'true', text: zacetnice(p.ime) }),
            el('span', { class: 'p-besedilo' },
              el('strong', { text: p.ime }),
              p.opis ? el('span', { text: p.opis }) : null,
              el('span', { class: 'p-naslov', text: varnaPovezava(p.povezava).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') }))
          ], 'povezava')))))));
    }
  };

  const risar = RISALCI[stran];
  if (risar) risar().catch(() => { if (cilj) cilj.replaceChildren(napaka()); }).finally(window.MK.pokazi);
  else window.MK.pokazi();
})();
