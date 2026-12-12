// Emails de adultos que desbloquean gratis las islas de Mati Mates (con su permiso).
// Lo llama la web de las islas (otra dirección), por eso permite CORS. Solo guarda email, fecha, permisos e isla.
const L = require('./_lib');
module.exports = L.wrap(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const b = await L.readBody(req);
  const email = L.normEmail(b.email), year = parseInt(b.year, 10), now = new Date(), y = now.getUTCFullYear();
  if (!L.validEmail(email)) return L.send(res, 400, { ok: false, reason: 'email' });
  if (!(year >= y - 100 && year <= y - 18)) return L.send(res, 400, { ok: false, reason: 'age' });
  const yes = v => v === true || v === 'true' || v === '1';
  if (!yes(b.adult) || !yes(b.news)) return L.send(res, 400, { ok: false, reason: 'consent' });
  if (!(await L.rateOk(req, 'lead', 20, 3600))) return L.send(res, 429, { ok: false, reason: 'slow' });
  const src = L.clean(b.src, 30) || 'isla', k = 'lead:' + email;
  const old = await L.db('GET', k), o = old ? JSON.parse(old) : { email, first: now.toISOString(), srcs: [] };
  o.last = now.toISOString(); if (!o.srcs.includes(src)) o.srcs.push(src);
  // prueba del permiso: qué aceptó y cuándo (no se guarda el año de nacimiento, solo que es mayor de edad)
  o.consent = { adult: true, news: true, at: now.toISOString(), text: L.clean(b.text, 400) };
  await L.db('SET', k, JSON.stringify(o)); await L.db('SADD', 'leads', email);
  L.send(res, 200, { ok: true });
});
