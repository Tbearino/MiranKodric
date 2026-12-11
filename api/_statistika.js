/* Skupno za statistiko obiskov (ni javna pot: ime se začne s _).
   Podatki: Vercel Web Analytics prek REST API, arhiv v Upstash Redis. */

const redisNastavitve = () => ({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
});

/* En ukaz Redis kot seznam, npr. ['SET', 'kljuc', 'vrednost'] */
const redis = async (ukaz) => {
  const { url, token } = redisNastavitve();
  if (!url || !token) throw new Error('Baza ni nastavljena.');
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(ukaz)
  });
  if (!r.ok) throw new Error('Napaka baze.');
  return (await r.json()).result;
};

const RAZSEZNOSTI = {
  skupaj: { by: ['day'], limit: 1 },
  drzave: { by: ['country'], limit: 100 },
  strani: { by: ['requestPath'], limit: 100 },
  viri: { by: ['referrerHostname'], limit: 50 },
  naprave: { by: ['deviceType'], limit: 10 }
};

/* Statistika enega dneva (UTC) iz Vercel Web Analytics */
const preberiDan = async (dan) => {
  const token = process.env.VERCEL_TOKEN;
  const projekt = process.env.VERCEL_PROJECT_ID || process.env.VERCEL_PROJECT_ID_ANALYTICS;
  if (!token || !projekt) throw new Error('Manjka VERCEL_TOKEN ali VERCEL_PROJECT_ID.');
  const since = `${dan}T00:00:00.000Z`, until = `${dan}T23:59:59.999Z`;
  const izid = { dan };
  for (const [ime, { by, limit }] of Object.entries(RAZSEZNOSTI)) {
    const q = new URLSearchParams({ projectId: projekt, since, until, limit: String(limit) });
    by.forEach(b => q.append('by', b));
    if (process.env.VERCEL_TEAM_ID) q.set('teamId', process.env.VERCEL_TEAM_ID);
    const r = await fetch(`https://api.vercel.com/v1/query/web-analytics/visits/aggregate?${q}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!r.ok) throw new Error(`Vercel ${ime}: ${r.status}`);
    izid[ime] = (await r.json()).data || [];   // shranimo neobdelano, da se nič ne izgubi
  }
  return izid;
};

/* Število ogledov iz ene vrstice odgovora (ime polja je lahko različno) */
const stevilo = (v) => Number(v?.count ?? v?.total ?? v?.pageviews ?? v?.pageViews ?? v?.views ?? v?.value ?? 0) || 0;
const obiskovalci = (v) => Number(v?.visitors ?? v?.uniqueVisitors ?? v?.devices ?? 0) || 0;

const veljavenDan = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !isNaN(Date.parse(s + 'T00:00:00Z'));

module.exports = { redis, preberiDan, stevilo, obiskovalci, veljavenDan, RAZSEZNOSTI };
