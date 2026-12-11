/* =========================================================
   BRALNIK KNJIGE
   Ena stran za vse knjige: knjiga.html?k=ime-knjige
   - podatki o knjigi (naslov, avtorji, opis, kazalo) pridejo iz vsebina/literatura.json
   - strani pripravi GitHub Action iz naloženega PDF-ja ali Worda v knjiga/<ime>/
   Brez ?k se odpre knjiga o Janezu Nemcu (stare povezave delujejo naprej).
   ========================================================= */
(async () => {
  const { md, varnaSlika, naloziJSON, pokazi } = window.MK;
  const $ = (id) => document.getElementById(id);

  /* ---------- Katera knjiga ---------- */
  const PRVA = 'janez-nemec';
  const zahtevano = new URLSearchParams(location.search).get('k') || PRVA;
  const ime = /^[a-z0-9-]{1,60}$/.test(zahtevano) ? zahtevano : PRVA;
  const imeIzDatoteke = (pot) => String(pot || '').split('/').pop().replace(/\.[^.]+$/, '')
    .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

  let knjiga = null, podatki = null;
  try {
    const [lit, pod] = await Promise.all([
      naloziJSON('literatura').catch(() => ({ knjige: [] })),
      fetch(`knjiga/${ime}/podatki.json`).then(r => r.ok ? r.json() : null).catch(() => null)
    ]);
    podatki = pod;
    const knjige = lit.knjige || [];
    knjiga = knjige.find(k => k.datoteka && imeIzDatoteke(k.datoteka) === ime)
      || (ime === PRVA ? knjige.find(k => k.povezava === 'knjiga.html') : null);
  } catch (e) { /* spodaj pokažemo napako */ }

  const oder = $('knjiga-oder');
  if (!podatki || !podatki.strani) {
    $('k-naslov').textContent = knjiga?.naslov || 'Knjiga se pripravlja';
    $('k-opis').replaceChildren(Object.assign(document.createElement('p'), {
      textContent: 'Strani te knjige se še pripravljajo. Po nalaganju PDF-ja to traja nekaj minut. Osvežite stran malo pozneje.' }));
    oder.closest('section').hidden = true;
    pokazi();
    return;
  }

  /* ---------- Glava knjige ---------- */
  if (knjiga) {
    document.title = `${knjiga.naslov} — Miran Kondrič`;
    $('k-naslov').textContent = knjiga.naslov;
    $('k-vrsta').textContent = knjiga.vrsta || 'Knjiga';
    $('k-avtorji').textContent = knjiga.avtorji || '';
    $('k-izid').textContent = [knjiga.kraj, knjiga.leto].filter(Boolean).join(', ') || '—';
    const vrstica = document.querySelectorAll('#glava .vrstica span');
    if (vrstica[1]) vrstica[1].textContent = knjiga.vrsta || 'Knjiga';
    if (vrstica[2]) vrstica[2].textContent = [knjiga.kraj, knjiga.leto].filter(Boolean).join(', ');
    const opis = knjiga.opis_dolg || knjiga.opis;
    if (opis) $('k-opis').replaceChildren(...md(opis));
    const s = varnaSlika(knjiga.naslovnica) || varnaSlika(`knjiga/${ime}/naslovnica.webp`);
    if (s) { $('k-naslovnica').src = s; $('k-naslovnica').removeAttribute('width'); $('k-naslovnica').removeAttribute('height'); }
    $('k-naslovnica').alt = `Naslovnica: ${knjiga.naslov}`;
  }
  $('k-obseg').textContent = `${podatki.strani} strani`;

  /* ---------- Strani ---------- */
  const N = podatki.strani;
  const cifre = podatki.cifre || 3;
  const POT = podatki.pot || `knjiga/${ime}/strani/`;
  const POT_HD = podatki.pot_hd || `knjiga/${ime}/strani-hd/`;
  const datoteka = (i) => String(i + 1).padStart(cifre, '0') + '.webp';
  const vnos = $('st-strani');
  $('skupaj').textContent = N;
  vnos.max = N;

  const ovoj = document.createElement('div');
  for (let i = 0; i < N; i++) {
    const s = document.createElement('div');
    s.className = 'stran';
    if (i === 0 || i === N - 1) s.dataset.density = 'hard';
    const img = document.createElement('img');
    img.alt = 'Stran ' + (i + 1);
    img.decoding = 'async';
    img.onload = () => img.classList.add('nalozena');
    s.appendChild(img);
    ovoj.appendChild(s);
  }
  oder.appendChild(ovoj);
  const slike = [...ovoj.querySelectorAll('img')];

  const naloziOkoli = (idx) => {
    for (let i = idx - 2; i <= idx + 6; i++) {
      if (i < 0 || i >= N) continue;
      if (!slike[i].getAttribute('src')) slike[i].src = POT + datoteka(i);
    }
  };

  let flip = null;
  if (window.St) {
    flip = new St.PageFlip(ovoj, {
      width: 500, height: Math.round(500 * (podatki.visina || 1228) / (podatki.sirina || 869)),
      size: 'stretch', minWidth: 240, maxWidth: 1000, minHeight: 340, maxHeight: 1450,
      showCover: true, maxShadowOpacity: .35, mobileScrollSupport: false, flippingTime: 700
    });
    flip.loadFromHTML(ovoj.querySelectorAll('.stran'));
    const osvezi = () => { const i = flip.getCurrentPageIndex(); vnos.value = i + 1; naloziOkoli(i); };
    flip.on('flip', osvezi);
    flip.on('changeOrientation', osvezi);
    osvezi();
  } else {
    oder.textContent = 'Bralnika ni bilo mogoče naložiti. Osvežite stran.';
  }

  const pojdiNa = (stran) => {
    if (!flip) return;
    const i = Math.min(Math.max(stran, 1), N) - 1;
    naloziOkoli(i);
    flip.turnToPage(i);
    vnos.value = i + 1;
  };

  $('nazaj').onclick = () => flip && flip.flipPrev();
  $('naprej').onclick = () => flip && flip.flipNext();
  vnos.addEventListener('change', () => pojdiNa(parseInt(vnos.value, 10) || 1));
  $('celo').onclick = () => {
    const b = $('beri');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (b.requestFullscreen) b.requestFullscreen();
  };
  document.addEventListener('keydown', e => {
    if (!flip || e.target === vnos) return;
    const r = $('beri').getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) return;
    if (e.key === 'ArrowLeft') flip.flipPrev();
    if (e.key === 'ArrowRight') flip.flipNext();
  });
  document.addEventListener('fullscreenchange', () => setTimeout(() => flip && flip.update(), 60));
  oder.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- Kazalo ---------- */
  const poglavja = (knjiga?.kazalo || []).filter(p => p.naslov && Number(p.stran) > 0);
  if (poglavja.length) {
    $('k-kazalo-sekcija').hidden = false;
    const kazalo = $('kazalo');
    poglavja.forEach(({ naslov, stran }) => {
      const st = Number(stran);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span class="n"></span><span class="pike"></span><span class="s"></span>';
      b.querySelector('.n').textContent = naslov;
      b.querySelector('.s').textContent = st;
      b.onclick = () => { $('beri').scrollIntoView(); if (st <= N) pojdiNa(st); };
      li.appendChild(b); kazalo.appendChild(li);
    });
  }

  pokazi();

  /* ---------- Števec ogledov (vsaka knjiga posebej) ---------- */
  (async () => {
    const kljuc = ime === PRVA ? 'videl-knjigo' : `videl-${ime}`;
    let stej = false;
    try { stej = !localStorage.getItem(kljuc); } catch (e) {}
    try {
      const q = new URLSearchParams({ k: ime });
      if (stej) q.set('stej', '1');
      const r = await fetch('/api/ogledi?' + q);
      const { ogledi } = await r.json();
      if (ogledi) { $('ogledi').textContent = ogledi.toLocaleString('sl-SI'); $('ogledi').parentElement.hidden = false; }
      if (stej) localStorage.setItem(kljuc, '1');
    } catch (e) {}
  })();

  /* ---------- Lupa ---------- */
  (() => {
    const POVECAVA = 2.2;
    const lupa = $('lupa');
    const gumb = $('lupa-gumb');
    const bralnik = $('beri');
    let vklop = false;
    bralnik.appendChild(lupa);
    const nastavi = (v) => {
      vklop = v;
      gumb.setAttribute('aria-pressed', vklop);
      gumb.textContent = vklop ? 'Izklopi lupo' : 'Lupa';
      bralnik.classList.toggle('z-lupo', vklop);
      if (!vklop) lupa.classList.remove('vidna');
    };
    gumb.onclick = () => nastavi(!vklop);
    /* Klik z miško kjerkoli izklopi lupo. Na dotik prst po knjigi premika lupo,
       dotik izven knjige pa jo izklopi. */
    document.addEventListener('pointerdown', e => {
      if (!vklop || gumb.contains(e.target)) return;
      if (e.pointerType === 'mouse' || !oder.contains(e.target)) nastavi(false);
    }, true);
    const premik = e => {
      if (!vklop) return;
      const img = [...oder.querySelectorAll('.stran img.nalozena')].find(i => {
        const r = i.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && r.width > 50;
      });
      if (!img) { lupa.classList.remove('vidna'); return; }
      const r = img.getBoundingClientRect();
      const hd = POT_HD + datoteka(slike.indexOf(img));
      if (lupa.dataset.src !== hd) { lupa.style.backgroundImage = `url("${hd}")`; lupa.dataset.src = hd; }
      const L = lupa.offsetWidth || 260;
      lupa.style.backgroundSize = `${r.width * POVECAVA}px ${r.height * POVECAVA}px`;
      lupa.style.backgroundPosition = `${L / 2 - (e.clientX - r.left) * POVECAVA}px ${L / 2 - (e.clientY - r.top) * POVECAVA}px`;
      lupa.style.left = (e.clientX - L / 2) + 'px';
      lupa.style.top = (e.clientY - L / 2) + 'px';
      lupa.classList.add('vidna');
    };
    oder.addEventListener('pointermove', premik);
    oder.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') premik(e); });
    oder.addEventListener('pointerleave', () => lupa.classList.remove('vidna'));
    oder.addEventListener('pointercancel', () => lupa.classList.remove('vidna'));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && vklop) nastavi(false); });
  })();
})();
