import { handle, send, readBody, getJSON, setJSON, requireAuth, log, str, HttpError } from './_lib.js';

export default handle({
  GET: async (req, res) => {
    const content = await getJSON('site:content');
    send(res, 200, { content }, { 'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=60' });
  },

  PUT: async (req, res) => {
    requireAuth(req);
    const { content, note } = await readBody(req);
    if (!content || typeof content !== 'object' || Array.isArray(content)) throw new HttpError(400, 'Nothing to save.');
    content.updatedAt = Date.now();
    if (JSON.stringify(content).length > 900_000) throw new HttpError(413, 'Your site content is too large to save.');
    await setJSON('site:content', content);
    await log('content', str(note, 200) || 'Updated the site');
    send(res, 200, { ok: true, updatedAt: content.updatedAt });
  },
});
