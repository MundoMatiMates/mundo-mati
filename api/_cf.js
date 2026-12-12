// Cloudflare Pages: convierte la petición de Cloudflare al formato del código del servidor
module.exports = function cf(handler) {
  return async function onRequest(context) {
    globalThis.__MATI_ENV = context.env;
    const rq = context.request;
    const headers = {};
    rq.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
    const body = rq.method === 'GET' || rq.method === 'HEAD' ? '' : await rq.text();
    return new Promise((resolve) => {
      const out = {};
      const res = { statusCode: 200, setHeader: (k, v) => { out[k] = v; }, end: (b) => resolve(new Response(b || '', { status: res.statusCode, headers: out })) };
      handler({ method: rq.method, headers, body }, res);
    });
  };
};
