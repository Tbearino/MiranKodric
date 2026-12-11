/* =========================================================
   SKUPNO ZA VSE STRANI
   Datum v glavi, meni na telefonu, prehodi med stranmi
   in pomožne funkcije za varen prikaz vsebin.
   Glavo in nogo urejaš v scripts/sestavi_strani.py.
   ========================================================= */
(() => {
  /* ---------- Pomožne funkcije (uporablja jih tudi vsebina.js) ---------- */
  const el = (tag, lastnosti = {}, ...otroci) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(lastnosti)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const o of otroci.flat()) if (o != null && o !== false) e.append(o);
    return e;
  };

  /* Dovoli samo varne povezave: https, http, mailto in poti znotraj strani */
  const varnaPovezava = (url) => {
    if (typeof url !== 'string') return '';
    const u = url.trim();
    if (!u) return '';
    if (/^(https?:|mailto:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//')) return ''; // javascript:, data: …
    return u;
  };
  /* Slike samo z naše strani (naložene prek urejevalnika ali v mapi slike/) */
  const varnaSlika = (pot) => {
    if (typeof pot !== 'string') return '';
    const p = pot.trim().replace(/^\//, '');
    if (/^https:\/\/(upload|thumb)\.wikimedia\.org\/[\w\-./%(),~]+\.(jpe?g|png|webp)$/i.test(pot.trim())) return pot.trim(); // fotografije z Wikimedie
    const ok = /^slike\/[\w\-./% ]+\.(jpe?g|png|webp|gif|avif)$/i.test(p) || /^knjiga\/[a-z0-9-]+\/naslovnica\.webp$/.test(p);
    return ok && !p.includes('..') ? p : '';
  };
  const zunanja = (url) => /^https?:/i.test(url) && !url.startsWith(location.origin);
  const povezava = (url, vsebina, razred) => {
    const href = varnaPovezava(url);
    if (!href) return el('span', { class: razred }, vsebina);
    const a = el('a', { class: razred, href }, vsebina);
    if (zunanja(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  };
  const brezSumnikov = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const datumSl = (d) => {
    if (!d) return '';
    const x = new Date(d);
    return isNaN(x) ? String(d) : x.toLocaleDateString('sl-SI', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  /* Markdown -> varen HTML (marked + DOMPurify, naložena samo na straneh, ki ju rabijo) */
  const md = (besedilo, vrstica = false) => {
    const t = String(besedilo || '');
    if (!window.marked || !window.DOMPurify) {
      return t.split(/\n{2,}/).map(o => el('p', { text: o })); // varen nadomestek
    }
    const html = vrstica ? marked.parseInline(t) : marked.parse(t);
    const cisto = DOMPurify.sanitize(html, { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'input', 'button'], FORBID_ATTR: ['style'] });
    const ovoj = document.createElement('template');
    ovoj.innerHTML = cisto;
    ovoj.content.querySelectorAll('a[href]').forEach(a => {
      const href = varnaPovezava(a.getAttribute('href'));
      if (!href) { a.replaceWith(...a.childNodes); return; }
      if (zunanja(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    });
    ovoj.content.querySelectorAll('img').forEach(i => {
      const src = varnaSlika(i.getAttribute('src'));
      if (!src) i.remove(); else { i.src = src; i.loading = 'lazy'; }
    });
    ovoj.content.querySelectorAll('table').forEach(t => {
      const o = el('div', { class: 'tabela-ovoj' }); t.replaceWith(o); o.append(t);
    });
    return [...ovoj.content.childNodes];
  };

  const naloziJSON = async (ime) => {
    const r = await fetch(`vsebina/${ime}.json`); // strežnik vedno preveri svežino (vercel.json)
    if (!r.ok) throw new Error(`Vsebine ${ime} ni bilo mogoče naložiti.`);
    return r.json();
  };

  /* Pokaži stran, ko je vsebina izrisana */
  const pokazi = () => requestAnimationFrame(() => document.body.classList.remove('cakam'));

  window.MK = { pokazi, el, varnaPovezava, varnaSlika, povezava, brezSumnikov, datumSl, md, naloziJSON };

  /* ---------- Datum v glavi (kot na časopisu) ---------- */
  const danes = new Date();
  document.querySelectorAll('time.danes').forEach(t => {
    const besedilo = danes.toLocaleDateString('sl-SI', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    t.textContent = besedilo.charAt(0).toUpperCase() + besedilo.slice(1);
    t.dateTime = danes.toISOString().slice(0, 10);
  });
  document.querySelectorAll('.leto-zdaj').forEach(e => { e.textContent = danes.getFullYear(); });

  /* ---------- Meni na telefonu in tablici ---------- */
  const gumb = document.querySelector('.meni-gumb');
  const meni = document.getElementById('meni');
  if (gumb && meni) {
    const nastavi = (odprt) => { meni.classList.toggle('odprt', odprt); gumb.setAttribute('aria-expanded', String(odprt)); };
    gumb.addEventListener('click', () => nastavi(gumb.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && meni.classList.contains('odprt')) { nastavi(false); gumb.focus(); } });
  }

  /* Na telefonu je meni ena drsna vrstica: trenutni predal naj bo viden */
  const trenutni = document.querySelector('.meni a[aria-current]');
  if (trenutni && meni && meni.scrollWidth > meni.clientWidth) {
    meni.scrollLeft = trenutni.offsetLeft - (meni.clientWidth - trenutni.offsetWidth) / 2;
  }

  /* ---------- Gričevje v ozadju (nežen parallax) ---------- */
  const pokrajina = document.querySelector('.ozadje-pokrajina img');
  if (pokrajina) {
    pokrajina.addEventListener('error', () => pokrajina.parentElement.remove(), { once: true });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let caka = false;
      addEventListener('scroll', () => {
        if (caka) return; caka = true;
        requestAnimationFrame(() => {
          const y = Math.min(scrollY * 0.1, innerHeight * 0.5);
          pokrajina.style.transform = `translate3d(-50%, ${-y}px, 0)`;
          caka = false;
        });
      }, { passive: true });
    }
  }

  /* Strani brez vsebin iz urejevalnika (npr. knjiga) se pokažejo takoj */
  if (!document.querySelector('script[src$="vsebina.js"], script[src$="knjiga.js"]')) pokazi();

  /* ---------- Prehodi med stranmi ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || a.target || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname || url.pathname.startsWith('/admin')) return;
    e.preventDefault();
    document.body.classList.add('odhajam');
    setTimeout(() => { location.href = url.href; }, 180);
  });
  addEventListener('pageshow', e => { if (e.persisted) document.body.classList.remove('odhajam'); });
})();
