const crypto = require('crypto');

const NOKLER = ['merke','knapp','banner','velkomst','tittel','ingress','om','hverdag','lordag','sondag','adresse','telefon','epost'];

const tekst = v => (typeof v === 'string' ? v.slice(0, 2000) : '');
const bildeId = v => (/^[a-f0-9]{24}$/.test(v) ? v : '');
const liste = v => (Array.isArray(v) ? v.slice(0, 50) : []);

function rens(inn = {}) {
  const ut = { hero: bildeId(inn.hero) };
  for (const k of NOKLER) ut[k] = tekst(inn[k]);
  ut.fliser = liste(inn.fliser).map(f => ({
    merke: tekst(f?.merke), tittel: tekst(f?.tittel), knapp: tekst(f?.knapp),
    lenke: /^(#|https:\/\/)/.test(f?.lenke) ? tekst(f.lenke) : '#utvalg', bilde: bildeId(f?.bilde)
  }));
  ut.kategorier = liste(inn.kategorier).map(c => ({
    navn: tekst(c?.navn),
    bilde: bildeId(c?.bilde),
    produkter: liste(c?.produkter).map(p => ({
      navn: tekst(p?.navn), beskrivelse: tekst(p?.beskrivelse), pris: tekst(p?.pris), bilde: bildeId(p?.bilde)
    }))
  }));
  return ut;
}

const bilderI = d => [d.hero, ...(d.fliser || []).map(f => f.bilde), ...(d.kategorier || []).flatMap(c => [c.bilde, ...c.produkter.map(p => p.bilde)])].filter(Boolean);

// Direkte tilkobling til Redis (REDIS_URL), uten ekstra pakker
function redisTcp(adresse, cmd) {
  const u = new URL(adresse);
  const valg = { host: u.hostname, port: Number(u.port) || 6379 };
  const kommandoer = u.password
    ? [['AUTH', decodeURIComponent(u.username) || 'default', decodeURIComponent(u.password)], cmd]
    : [cmd];
  const kod = c => `*${c.length}\r\n` + c.map(a => `$${Buffer.byteLength(String(a))}\r\n${a}\r\n`).join('');

  // Leser ett svar fra posisjon i. Returnerer undefined hvis svaret ikke er komplett.
  function les(buf, i) {
    const slutt = buf.indexOf('\r\n', i);
    if (slutt < 0) return;
    const type = String.fromCharCode(buf[i]), linje = buf.toString('utf8', i + 1, slutt), neste = slutt + 2;
    if (type === '+') return { verdi: linje, neste };
    if (type === ':') return { verdi: Number(linje), neste };
    if (type === '-') return { feil: linje, neste };
    if (type !== '$') return { feil: 'Ukjent svar', neste };
    const n = Number(linje);
    if (n < 0) return { verdi: null, neste };
    if (buf.length < neste + n + 2) return;
    return { verdi: buf.toString('utf8', neste, neste + n), neste: neste + n + 2 };
  }

  return new Promise((ok, avvis) => {
    const send = () => sokkel.write(kommandoer.map(kod).join(''));
    const sokkel = u.protocol === 'rediss:'
      ? require('tls').connect({ ...valg, servername: u.hostname }, send)
      : require('net').connect(valg, send);
    const deler = [];
    const stopp = melding => { sokkel.destroy(); avvis(new Error(melding)); };
    sokkel.setTimeout(8000, () => stopp('Databasen svarer ikke'));
    sokkel.on('error', () => stopp('Databasefeil'));
    sokkel.on('close', () => avvis(new Error('Databasefeil')));
    sokkel.on('data', d => {
      deler.push(d);
      const buf = Buffer.concat(deler);
      let i = 0, svar;
      for (let n = 0; n < kommandoer.length; n++) {
        svar = les(buf, i);
        if (!svar) return;
        if (svar.feil) return stopp('Databasefeil');
        i = svar.neste;
      }
      ok(svar.verdi);
      sokkel.end();
    });
  });
}

async function redis(...cmd) {
  const navn = Object.keys(process.env).find(k => k.endsWith('REDIS_URL') && /^rediss?:/.test(process.env[k]));
  if (navn) return redisTcp(process.env[navn], cmd);
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Database mangler');
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error('Databasefeil');
  return (await r.json()).result;
}

const hash = s => crypto.createHash('sha256').update(s).digest();

function innlogget(req) {
  const { ADMIN_USER, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_USER || !ADMIN_PASSWORD) return false;
  const gitt = Buffer.from((req.headers.authorization || '').replace(/^Basic /, ''), 'base64').toString();
  return crypto.timingSafeEqual(hash(gitt), hash(ADMIN_USER + ':' + ADMIN_PASSWORD));
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const { bilde } = req.query;
    // Offentlig visning av et bilde
    if (req.method === 'GET' && bilde) {
      const b64 = bildeId(bilde) && await redis('GET', 'bilde:' + bilde);
      if (!b64) return res.status(404).json({ feil: 'Fant ikke bildet' });
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).end(Buffer.from(b64, 'base64'));
    }
    if (req.method === 'POST' || req.query.admin) {
      // Maks 10 feil forsøk per IP i 15 minutter
      const nokkel = 'feil:' + (req.headers['x-forwarded-for'] || 'ukjent').split(',')[0];
      if (Number(await redis('GET', nokkel)) >= 10) return res.status(429).json({ feil: 'For mange forsøk. Vent 15 minutter.' });
      if (!innlogget(req)) {
        await redis('INCR', nokkel);
        await redis('EXPIRE', nokkel, 900);
        return res.status(401).json({ feil: 'Feil brukernavn eller passord' });
      }
    }
    if (req.method === 'POST' && bilde) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(req.body?.data || '');
      if (!m || m[1].length > 700000) return res.status(400).json({ feil: 'Bildet er ugyldig eller for stort' });
      const id = crypto.randomBytes(12).toString('hex');
      await redis('SET', 'bilde:' + id, m[1]);
      return res.status(200).json({ id });
    }
    const lagret = JSON.parse((await redis('GET', 'innhold')) || '{}');
    if (req.method === 'POST') {
      const ny = rens(req.body);
      await redis('SET', 'innhold', JSON.stringify(ny));
      // Slett bilder som ikke lenger brukes
      const brukt = new Set(bilderI(ny));
      for (const id of bilderI(lagret)) if (!brukt.has(id)) await redis('DEL', 'bilde:' + id);
      return res.status(200).json({ ok: true });
    }
    if (req.method !== 'GET') return res.status(405).json({ feil: 'Ikke tillatt' });
    return res.status(200).json(lagret);
  } catch (e) {
    return res.status(500).json({ feil: e.message });
  }
};
