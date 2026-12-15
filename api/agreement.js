import { handle, send, readBody, query, getJSON, setJSON, isAuthed, clientIp, log, str, HttpError } from './_lib.js';
import { cleanSlug } from './agreements.js';

const isExpired = (doc) => doc.status === 'pending' && doc.expiresAt && new Date(`${doc.expiresAt}T23:59:59`).getTime() < Date.now();

const publicView = (doc) => ({
  slug: doc.slug,
  client: doc.client,
  title: doc.title,
  intro: doc.intro,
  sections: doc.sections,
  summary: doc.summary,
  expiresAt: doc.expiresAt,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
  status: isExpired(doc) ? 'expired' : doc.status,
  respondedAt: doc.respondedAt,
  response: doc.response ? { name: doc.response.name, note: doc.response.note } : null,
});

export default handle({
  GET: async (req, res) => {
    const slug = cleanSlug(query(req).get('slug'));
    const doc = slug && (await getJSON(`agr:${slug}`));
    if (!doc) throw new HttpError(404, 'This link does not exist.');
    if (!isAuthed(req)) {
      const first = !doc.viewedAt;
      doc.views = (doc.views || 0) + 1;
      doc.viewedAt = doc.viewedAt || Date.now();
      doc.lastViewedAt = Date.now();
      await setJSON(`agr:${slug}`, doc);
      if (first) await log('viewed', `${doc.client} opened their agreement`);
    }
    send(res, 200, { agreement: publicView(doc) });
  },

  POST: async (req, res) => {
    const b = await readBody(req);
    const slug = cleanSlug(b.slug);
    const doc = slug && (await getJSON(`agr:${slug}`));
    if (!doc) throw new HttpError(404, 'This link does not exist.');
    if (isExpired(doc)) throw new HttpError(409, 'This agreement has expired. Ask Ayrix for a new link.');
    if (doc.status !== 'pending') throw new HttpError(409, 'This agreement has already been answered.');
    const action = b.action === 'accept' ? 'accepted' : b.action === 'decline' ? 'declined' : null;
    if (!action) throw new HttpError(400, 'Choose accept or decline.');
    const name = str(b.name, 80).trim();
    if (action === 'accepted' && name.length < 2) throw new HttpError(400, 'Type your name to sign.');
    doc.status = action;
    doc.respondedAt = Date.now();
    doc.response = {
      name: name || doc.client,
      note: str(b.note, 1000).trim(),
      ip: clientIp(req),
      device: str(req.headers['user-agent'], 300),
    };
    await setJSON(`agr:${slug}`, doc);
    await log(action, `${doc.client} ${action} “${doc.title}”`);
    send(res, 200, { agreement: publicView(doc) });
  },
});
