/* Nočno shranjevanje statistike v arhiv.
   Vercel Cron jo pokliče vsak dan (vercel.json) in shrani včerajšnji dan,
   poleg tega pa sproti zapolni manjkajoče dni iz zadnjih 4 tednov.
   Ročno (npr. za zapolnitev zadnjih 30 dni):
     /api/statistika?dan=2026-12-01   z glavo Authorization: Bearer <CRON_SECRET> */
const { redis, preberiDan, veljavenDan } = require('./_statistika');
const { enako } = require('./_prijava');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const skrivnost = process.env.CRON_SECRET;
  const glava = String(req.headers.authorization || '');
  if (!skrivnost || !enako(glava, `Bearer ${skrivnost}`)) return res.status(401).json({ ok: false });

  const vceraj = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const dnevi = [];
  if (req.query.od && req.query.do && veljavenDan(req.query.od) && veljavenDan(req.query.do)) {
    for (let d = new Date(req.query.od + 'T00:00:00Z'); d <= new Date(req.query.do + 'T00:00:00Z') && dnevi.length < 40; d = new Date(+d + 86400000)) {
      dnevi.push(d.toISOString().slice(0, 10));
    }
  } else if (veljavenDan(req.query.dan)) {
    dnevi.push(req.query.dan);
  } else {
    // vsako noč: včerajšnji dan + do 6 manjkajočih dni iz zadnjih 28 (Vercel jih hrani en mesec)
    dnevi.push(vceraj);
    for (let i = 2; i <= 28 && dnevi.length < 7; i++) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      if (!(await redis(['EXISTS', `stat:dan:${d}`]))) dnevi.push(d);
    }
  }

  const shranjeno = [], napake = [];
  for (const dan of dnevi) {
    try {
      const podatki = await preberiDan(dan);
      await redis(['SET', `stat:dan:${dan}`, JSON.stringify(podatki)]);
      shranjeno.push(dan);
    } catch (e) {
      napake.push(`${dan}: ${e.message}`);
    }
  }
  if (napake.length) console.error('Statistika:', napake.join('; '));
  return res.status(napake.length && !shranjeno.length ? 500 : 200).json({ ok: !napake.length, shranjeno, napake });
};
