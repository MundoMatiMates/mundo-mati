// Página privada de Laura (admin.html). Todo pasa por aquí con la contraseña ADMIN_PASSWORD.
const L = require('./_lib');

async function all() {
  const emails = (await L.db('SMEMBERS', 'lics')) || [];
  const lics = emails.length ? (await L.db('MGET', ...emails.map(e => 'lic:' + e))).filter(Boolean).map(s => JSON.parse(s)) : [];
  const re = (await L.db('SMEMBERS', 'reqs')) || [];
  const reqs = re.length ? (await L.db('MGET', ...re.map(e => 'req:' + e))).filter(Boolean).map(s => JSON.parse(s)) : [];
  const le = (await L.db('SMEMBERS', 'leads')) || [];
  const leads = le.length ? (await L.db('MGET', ...le.map(e => 'lead:' + e))).filter(Boolean).map(s => JSON.parse(s)) : [];
  leads.sort((a, b) => String(b.last).localeCompare(String(a.last)));
  lics.sort((a, b) => String(b.created).localeCompare(String(a.created)));
  reqs.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { lics, reqs, leads };
}
async function dropReq(email) { await L.db('DEL', 'req:' + email); await L.db('SREM', 'reqs', email); }

module.exports = L.wrap(async (req, res) => {
  const b = await L.readBody(req);
  if (!L.env().ADMIN_PASSWORD) return L.send(res, 500, { ok: false, error: 'nopass' });
  if (!(await L.rateOk(req, 'adm', 200, 600))) return L.send(res, 429, { ok: false, error: 'slow' });
  if (!L.same(b.pw || '', L.env().ADMIN_PASSWORD)) { await new Promise(r => setTimeout(r, 800)); return L.send(res, 401, { ok: false, error: 'pw' }); }
  const a = b.action, email = L.normEmail(b.email);
  if (a === 'list') return L.send(res, 200, Object.assign({ ok: true }, await all()));
  if (a === 'create') {
    if (!L.validEmail(email)) return L.send(res, 400, { ok: false, error: 'email' });
    const type = b.type === 'aula' ? 'aula' : 'familia';
    const now = new Date().toISOString(), old = await L.getLic(email);
    const l = old || { email, name: '', type, limit: 0, devices: [], active: true, created: now, buys: [] };
    l.name = L.clean(b.name || l.name, 80); l.type = old && old.type === 'aula' ? 'aula' : type;
    l.limit += Math.max(1, Math.min(200, parseInt(b.limit, 10) || L.LIMITS[type])); l.active = true; l.manual = true;
    l.buys = (l.buys || []).concat([{ at: now, manual: true, type }]).slice(-20);
    await L.putLic(l); return L.send(res, 200, { ok: true, lic: l });
  }
  if (a === 'leaddel') { await L.db('DEL', 'lead:' + email); await L.db('SREM', 'leads', email); return L.send(res, 200, { ok: true }); }
  const l = await L.getLic(email);
  if (a === 'deny') { await dropReq(email); return L.send(res, 200, { ok: true }); }
  if (!l) return L.send(res, 404, { ok: false, error: 'notfound' });
  if (a === 'revoke') l.active = false;
  else if (a === 'activate') l.active = true;
  else if (a === 'add' || a === 'approve') { l.limit = Math.max(0, Math.min(500, l.limit + (parseInt(b.n, 10) || 0))); if (a === 'approve') await dropReq(email); }
  else if (a === 'resetdev') l.devices = [];
  else if (a === 'removedev') l.devices = l.devices.filter(d => d.id !== b.dev);
  else if (a === 'delete') { await L.db('DEL', 'lic:' + email); await L.db('SREM', 'lics', email); await dropReq(email); return L.send(res, 200, { ok: true }); }
  else return L.send(res, 400, { ok: false, error: 'action' });
  await L.putLic(l);
  L.send(res, 200, { ok: true, lic: l });
});
