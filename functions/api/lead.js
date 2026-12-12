import cf from '../../api/_cf.js';
import handler from '../../api/lead.js';
export const onRequest = cf(handler);
