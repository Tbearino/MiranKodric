/* Poročilo o obiskih za izbrano obdobje (iz nočnega arhiva).
   POST { geslo, od: 'YYYY-MM-DD', do: 'YYYY-MM-DD' }
   Zaščiteno z geslom POROCILO_GESLO in omejitvijo poskusov. */
const crypto = require('crypto');
const { redis, stevilo, obiskovalci, veljavenDan } = require('./_statistika');
const { enako } = require('./_prijava');

const sestej = (zemljevid, kljuc, v) => { if (!kljuc) kljuc = '(neznano)'; zemljevid[kljuc] = (zemljevid[kljuc] || 0) + v; };
const razvrsti = (z, n) => Object.entries(z).sort((a, b) => b[1] - a[1]).slice(0, n).map(([ime, ogledi]) => ({ ime, ogledi }));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ napaka: 'Metoda ni dovoljena.' }); }

  const geslo = process.env.POROCILO_GESLO;
  if (!geslo) return res.status(503).json({ napaka: 'Poročila še niso nastavljena (POROCILO_GESLO).' });

  // največ 8 poskusov na 15 minut z istega naslova
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const kljucPoskusov = 'porocilo:poskusi:' + crypto.createHash('sha256').update(ip).digest('hex').slice(0, 24);
  try {
    const poskusi = await redis(['INCR', kljucPoskusov]);
    if (poskusi === 1) await redis(['EXPIRE', kljucPoskusov, '900']);
    if (poskusi > 8) return res.status(429).json({ napaka: 'Preveč poskusov. Poskusite čez 15 minut.' });
  } catch (e) { return res.status(503).json({ napaka: 'Baza trenutno ni dosegljiva.' }); }

  const telo = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
  if (!enako(String(telo.geslo || ''), geslo)) return res.status(401).json({ napaka: 'Napačno geslo.' });
  await redis(['DEL', kljucPoskusov]).catch(() => {});

  const { od, do: doDan } = telo;
  if (!veljavenDan(od) || !veljavenDan(doDan) || od > doDan) return res.status(400).json({ napaka: 'Neveljavno obdobje.' });
  const dnevi = [];
  for (let d = new Date(od + 'T00:00:00Z'); d <= new Date(doDan + 'T00:00:00Z') && dnevi.length < 800; d = new Date(+d + 86400000)) {
    dnevi.push(d.toISOString().slice(0, 10));
  }

  const vrednosti = await redis(['MGET', ...dnevi.map(d => `stat:dan:${d}`)]);
  const mesec = {}, drzave = {}, strani = {}, viri = {}, naprave = {};
  let skupaj = 0, obisk = 0, dniZPodatki = 0;
  vrednosti.forEach((v, i) => {
    if (!v) return;
    let p; try { p = JSON.parse(v); } catch { return; }
    dniZPodatki++;
    const dan = dnevi[i];
    const ogledi = (p.skupaj || []).reduce((s, x) => s + stevilo(x), 0);
    skupaj += ogledi;
    obisk += (p.skupaj || []).reduce((s, x) => s + obiskovalci(x), 0);
    sestej(mesec, dan.slice(0, 7), ogledi);
    (p.drzave || []).forEach(x => sestej(drzave, x.country, stevilo(x)));
    (p.strani || []).forEach(x => sestej(strani, x.requestPath, stevilo(x)));
    (p.viri || []).forEach(x => sestej(viri, x.referrerHostname || '(neposredno)', stevilo(x)));
    (p.naprave || []).forEach(x => sestej(naprave, x.deviceType, stevilo(x)));
  });

  return res.status(200).json({
    od, do: doDan, dni: dnevi.length, dniZPodatki,
    ogledi: skupaj, obiskovalci: obisk || null,
    poMesecih: Object.entries(mesec).sort().map(([ime, ogledi]) => ({ ime, ogledi })),
    drzave: razvrsti(drzave, 25), strani: razvrsti(strani, 25),
    viri: razvrsti(viri, 15), naprave: razvrsti(naprave, 6)
  });
};
