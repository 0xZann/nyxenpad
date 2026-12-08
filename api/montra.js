// Nyxen: perantara upload ke Montra (foto token + metadata).
// Browser tidak boleh POST langsung ke api.montramarkets.xyz dari domain lain (CORS),
// jadi web memanggil /api/montra?kind=image atau ?kind=meta, lalu fungsi ini meneruskannya.
// POST /api/montra?kind=image   body: bytes foto (image/png, jpeg, webp, gif), maks 2 MB
// POST /api/montra?kind=meta    body: JSON { name, symbol, description, image, website?, twitter?, telegram? }

const MONTRA = 'https://api.montramarkets.xyz/api';
const IMG_TYPES = /^image\/(png|jpe?g|webp|gif)$/i;
const MAX_IMG = 2 * 1024 * 1024;
const MAX_META = 16 * 1024;

function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('too_large')); req.destroy(); return } chunks.push(c) });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function bodyOf(req, limit) {
  let b;
  try { b = req.body } catch (e) { b = undefined }
  if (Buffer.isBuffer(b)) return b;
  if (typeof b === 'string') return Buffer.from(b);
  if (b && typeof b === 'object') return Buffer.from(JSON.stringify(b));
  return readRaw(req, limit);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const kind = String((req.query && req.query.kind) || '');
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  try {
    let url, ctype, body;
    if (kind === 'image') {
      if (!IMG_TYPES.test(type)) return res.status(415).json({ error: 'Use a PNG, JPG, WebP or GIF photo.' });
      body = await bodyOf(req, MAX_IMG + 1);
      if (!body.length) return res.status(400).json({ error: 'The photo is empty.' });
      if (body.length > MAX_IMG) return res.status(413).json({ error: 'The photo must be under 2 MB.' });
      url = MONTRA + '/metadata/image'; ctype = type;
    } else if (kind === 'meta') {
      if (type !== 'application/json') return res.status(415).json({ error: 'Send JSON.' });
      body = await bodyOf(req, MAX_META + 1);
      if (body.length > MAX_META) return res.status(413).json({ error: 'Token details are too long.' });
      let j; try { j = JSON.parse(body.toString('utf8')) } catch (e) { return res.status(400).json({ error: 'Bad JSON.' }) }
      const keep = {};
      ['name', 'symbol', 'description', 'image', 'website', 'twitter', 'telegram', 'discord'].forEach((k) => { if (typeof j[k] === 'string' && j[k]) keep[k] = j[k].slice(0, k === 'description' ? 1000 : 300) });
      if (!keep.name || !keep.symbol) return res.status(400).json({ error: 'Name and ticker are required.' });
      body = Buffer.from(JSON.stringify(keep)); url = MONTRA + '/metadata'; ctype = 'application/json';
    } else {
      return res.status(400).json({ error: 'Unknown upload kind.' });
    }
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 20000);
    let r;
    try {
      r = await fetch(url, { method: 'POST', headers: Object.assign({ 'content-type': ctype, accept: 'application/json', 'user-agent': 'Nyxen/1.0 (+https://nyxenpad.xyz)' }, ip ? { 'x-forwarded-for': ip } : {}), body, signal: ctl.signal });
    } finally { clearTimeout(timer) }
    const text = await r.text();
    let out; try { out = JSON.parse(text) } catch (e) { out = { error: 'Montra answered ' + r.status + '.' } }
    return res.status(r.status).json(out);
  } catch (e) {
    if (e && e.message === 'too_large') return res.status(413).json({ error: 'Upload is too large.' });
    if (e && e.name === 'AbortError') return res.status(504).json({ error: 'Montra took too long. Try again.' });
    return res.status(502).json({ error: 'Could not reach Montra. Try again in a moment.' });
  }
};
