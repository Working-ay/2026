import { handle, send, one, requireAuth } from './_lib.js';

export default handle({
  GET: async (req, res) => {
    requireAuth(req);
    const rows = await one(['LRANGE', 'activity', '0', '99']);
    send(res, 200, { activity: rows.map((r) => JSON.parse(r)) });
  },
});
