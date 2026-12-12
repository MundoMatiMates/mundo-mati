// Utilidades comunes del servidor de licencias de «Mati salva la Navidad».
// Base de datos: Upstash Redis (gratis) por su API REST. Sin dependencias.

// variables de entorno: en Cloudflare llegan por la petición; en Netlify/Vercel por process.env
const env = () => globalThis.__MATI_ENV || (globalThis['process'] && globalThis['process'].env) || {};
const DB_URL = () => (env().UPSTASH_REDIS_REST_URL || env().KV_REST_API_URL || '').replace(/\/+$/, '');
const DB_TOKEN = () => env().UPSTASH_REDIS_REST_TOKEN || env().KV_REST_API_TOKEN || '';
const LIMITS = { familia: 3, aula: 30 };

async function db(...cmd) {
  const url = DB_URL(), tok = DB_TOKEN();
  if (!url || !tok) throw new Error('NO_DB');
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('DB: ' + (j.error || r.status));
  return j.result;
}
const normEmail = e => String(e || '').trim().toLowerCase().slice(0, 200);
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const clean = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, n || 200);

async function getLic(email) { const v = await db('GET', 'lic:' + email); return v ? JSON.parse(v) : null; }
async function putLic(l) { await db('SET', 'lic:' + l.email, JSON.stringify(l)); await db('SADD', 'lics', l.email); return l; }

async function readBody(req) {
  let b = req.body;
  if (b === undefined) { b = await new Promise(ok => { let s = ''; req.on('data', c => s += c); req.on('end', () => ok(s)); req.on('error', () => ok('')); }); }
  const Bf = globalThis['Buffer']; if (Bf && Bf.isBuffer(b)) b = b.toString('utf8');
  if (typeof b === 'string') {
    const t = b.trim();
    if (t.startsWith('{')) { try { return JSON.parse(t); } catch (e) { return {}; } }
    const o = {}; for (const [k, v] of new URLSearchParams(t)) o[k] = v; return o;
  }
  return b || {};
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
function ip(req) { return String((req.headers && (req.headers['cf-connecting-ip'] || req.headers['x-nf-client-connection-ip'] || req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || 'x').split(',')[0].trim(); }
// límite de intentos por IP (evita que alguien pruebe emails a lo loco)
async function rateOk(req, name, max, secs) {
  const k = 'rl:' + name + ':' + ip(req);
  const n = await db('INCR', k); if (n === 1) await db('EXPIRE', k, secs);
  return n <= max;
}
function same(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0); return d === 0 && a.length === b.length; }
function wrap(fn) {
  return async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'POST' });
    try { await fn(req, res); }
    catch (e) { console.error(e); send(res, 500, { ok: false, error: e.message === 'NO_DB' ? 'nodb' : 'server' }); }
  };
}
module.exports = { env, db, normEmail, validEmail, clean, getLic, putLic, readBody, send, rateOk, same, wrap, LIMITS };
