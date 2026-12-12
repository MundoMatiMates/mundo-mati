// Cloudflare Pages: /api/admin
import cf from '../../api/_cf.js';
import handler from '../../api/admin.js';
export const onRequest = cf(handler);
