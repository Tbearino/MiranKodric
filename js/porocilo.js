/* Poročilo o obiskih: izbira obdobja, klic /api/porocilo, izris in tisk */
(() => {
  const $ = (id) => document.getElementById(id);
  const iso = (d) => d.toISOString().slice(0, 10);
  const danes = new Date();
  const vceraj = new Date(Date.now() - 86400000);

  const nastavi = (od, doDan) => { $('od').value = iso(od); $('do').value = iso(doDan); };
  const OBDOBJA = {
    mesec: () => { const z = new Date(Date.UTC(danes.getUTCFullYear(), danes.getUTCMonth() - 1, 1)); const k = new Date(Date.UTC(danes.getUTCFullYear(), danes.getUTCMonth(), 0)); nastavi(z, k); },
    30: () => nastavi(new Date(Date.now() - 30 * 86400000), vceraj),
    '6m': () => { const z = new Date(vceraj); z.setUTCMonth(z.getUTCMonth() - 6); nastavi(z, vceraj); },
    leto: () => { const z = new Date(vceraj); z.setUTCFullYear(z.getUTCFullYear() - 1); nastavi(z, vceraj); },
    letos: () => nastavi(new Date(Date.UTC(danes.getUTCFullYear(), 0, 1)), vceraj)
  };
  document.querySelectorAll('[data-obdobje]').forEach(b => b.addEventListener('click', () => OBDOBJA[b.dataset.obdobje]()));
  OBDOBJA.mesec();

  const drzava = (() => {
    let imena; try { imena = new Intl.DisplayNames(['sl'], { type: 'region' }); } catch (e) {}
    return (k) => { try { return k && k.length === 2 ? imena.of(k) : (k || 'Neznano'); } catch (e) { return k || 'Neznano'; } };
  })();
  const STRANI = { '/': 'Domov', '/index.html': 'Domov', '/literatura.html': 'Literatura', '/znanost.html': 'Znanost', '/zgodovina.html': 'Zgodovina',
    '/para-nt.html': 'Para namizni tenis', '/nt-ndd.html': 'Namizni tenis in NDD', '/nt-studenti.html': 'Namizni tenis in študenti',
    '/projekti.html': 'Projekti', '/pravila.html': 'Pravila', '/povezave.html': 'Povezave', '/knjiga.html': 'Knjiga (bralnik)' };
  const NAPRAVE = { desktop: 'Računalnik', mobile: 'Telefon', tablet: 'Tablica' };
  const mesecIme = (m) => new Date(m + '-01T00:00:00Z').toLocaleDateString('sl-SI', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const datum = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('sl-SI', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const st = (n) => Number(n || 0).toLocaleString('sl-SI');

  const el = (tag, razred, besedilo) => { const e = document.createElement(tag); if (razred) e.className = razred; if (besedilo != null) e.textContent = besedilo; return e; };
  const razdelek = (naslov, vrstice, preimenuj = (x) => x) => {
    const s = el('section', 'razdelek');
    s.append(el('h2', null, naslov));
    if (!vrstice.length) { s.append(el('p', 'opomba', 'Ni podatkov za to obdobje.')); return s; }
    const max = Math.max(...vrstice.map(v => v.ogledi), 1);
    const ul = el('ul', 'vrstice');
    vrstice.forEach(v => {
      const li = el('li');
      const ime = el('span', 'ime', preimenuj(v.ime)); ime.title = preimenuj(v.ime);
      const trak = el('span', 'trak'); const i = document.createElement('i'); i.style.width = `${(v.ogledi / max) * 100}%`; trak.append(i);
      li.append(ime, trak, el('span', 'st', st(v.ogledi)));
      ul.append(li);
    });
    s.append(ul);
    return s;
  };

  $('obrazec').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sporocilo = $('sporocilo');
    sporocilo.textContent = 'Pripravljam poročilo …';
    try {
      const r = await fetch('/api/porocilo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geslo: $('geslo').value, od: $('od').value, do: $('do').value })
      });
      const p = await r.json();
      if (!r.ok) { sporocilo.textContent = p.napaka || 'Poročila ni bilo mogoče pripraviti.'; return; }
      sporocilo.textContent = '';
      const cilj = $('porocilo');
      const glava = el('p', 'pod', `Obdobje: ${datum(p.od)} – ${datum(p.do)}`);
      const stevilke = el('div', 'stevilke');
      const kos = (vrednost, opis) => { const d = el('div'); d.append(el('strong', null, vrednost), el('span', null, opis)); return d; };
      stevilke.append(kos(st(p.ogledi), 'ogledov strani'));
      if (p.obiskovalci) stevilke.append(kos(st(p.obiskovalci), 'obiskovalcev (vsota po dnevih)'));
      stevilke.append(kos(st(p.drzave.length), 'držav'));
      const opomba = p.dniZPodatki < p.dni
        ? el('p', 'opomba', `Arhiv ima podatke za ${p.dniZPodatki} od ${p.dni} dni v obdobju. Statistika se zbira od vklopa.`) : null;
      const gumbi = el('div', 'gumbi gumbi-tisk');
      const tisk = el('button', 'gumb polno', 'Natisni ali shrani kot PDF'); tisk.type = 'button'; tisk.addEventListener('click', () => window.print());
      gumbi.append(tisk);
      cilj.replaceChildren(glava, stevilke, ...(opomba ? [opomba] : []),
        razdelek('Ogledi po mesecih', p.poMesecih, mesecIme),
        razdelek('Države obiskovalcev', p.drzave, drzava),
        razdelek('Najbolj brane strani', p.strani, (x) => STRANI[x] || x),
        razdelek('Od kod pridejo', p.viri, (x) => x === '(neposredno)' ? 'Neposredno ali zaznamek' : x),
        razdelek('Naprave', p.naprave, (x) => NAPRAVE[x] || x),
        gumbi);
      cilj.hidden = false;
      cilj.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      sporocilo.textContent = 'Povezava ni uspela. Poskusite znova.';
    }
  });
})();
