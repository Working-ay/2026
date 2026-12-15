import { handle, send, readBody, query, one, db, getJSON, setJSON, mgetJSON, requireAuth, log, str, HttpError } from './_lib.js';

export const RESERVED = new Set([
  'login', 'panel', 'admin', 'projects', 'skills', 'gallery', 'reviews', 'imp', 'tos', 'privacy',
  'api', 'i', 'assets', 'public', 'index', 'upload', 'showcase', 'favicon', 'robots', 'sitemap',
]);

export const cleanSlug = (s) => str(s, 60).toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');

function fields(b) {
  const s = b.summary || {};
  return {
    client: str(b.client, 80).trim(),
    title: str(b.title, 140).trim() || 'Service Agreement',
    intro: str(b.intro, 6000),
    sections: (Array.isArray(b.sections) ? b.sections : []).slice(0, 80).map((x) => ({
      title: str(x?.title, 200),
      body: str(x?.body, 10000),
    })),
    summary: {
      price: str(s.price, 120),
      deadline: str(s.deadline, 120),
      payment: str(s.payment, 160),
      scope: str(s.scope, 300),
    },
    expiresAt: str(b.expiresAt, 30),
    notes: str(b.notes, 3000),
  };
}

export default handle({
  GET: async (req, res) => {
    requireAuth(req);
    const slugs = await one(['SMEMBERS', 'agr:slugs']);
    const docs = await mgetJSON(slugs.map((s) => `agr:${s}`));
    docs.sort((a, b) => b.createdAt - a.createdAt);
    send(res, 200, { agreements: docs });
  },

  POST: async (req, res) => {
    requireAuth(req);
    const b = await readBody(req);
    const slug = cleanSlug(b.slug);
    if (slug.length < 2) throw new HttpError(400, 'Pick a link that is at least 2 characters.');
    if (RESERVED.has(slug)) throw new HttpError(400, `"${slug}" is already used by a page on your site. Try another link.`);
    if (await getJSON(`agr:${slug}`)) throw new HttpError(409, `ayrixmc.cc/${slug} is already taken.`);
    const f = fields(b);
    if (!f.client) throw new HttpError(400, "Add the client's name.");
    const now = Date.now();
    const doc = { slug, ...f, status: 'pending', createdAt: now, updatedAt: now, views: 0, viewedAt: null, respondedAt: null, response: null };
    await db(['SET', `agr:${slug}`, JSON.stringify(doc)], ['SADD', 'agr:slugs', slug]);
    await log('agreement', `Created an agreement for ${doc.client} at /${slug}`);
    send(res, 200, { agreement: doc });
  },

  PUT: async (req, res) => {
    requireAuth(req);
    const b = await readBody(req);
    const slug = cleanSlug(b.slug);
    const doc = await getJSON(`agr:${slug}`);
    if (!doc) throw new HttpError(404, 'That agreement no longer exists.');
    const next = { ...doc, ...fields(b), updatedAt: Date.now() };
    if (!next.client) throw new HttpError(400, "Add the client's name.");
    if (b.reset) {
      Object.assign(next, { status: 'pending', respondedAt: null, response: null });
      await log('agreement', `Reopened ${next.client}'s agreement for a new response`);
    } else {
      await log('agreement', `Edited ${next.client}'s agreement`);
    }
    await setJSON(`agr:${slug}`, next);
    send(res, 200, { agreement: next });
  },

  DELETE: async (req, res) => {
    requireAuth(req);
    const slug = cleanSlug(query(req).get('slug'));
    const doc = await getJSON(`agr:${slug}`);
    await db(['DEL', `agr:${slug}`], ['SREM', 'agr:slugs', slug]);
    if (doc) await log('agreement', `Deleted ${doc.client}'s agreement`);
    send(res, 200, { ok: true });
  },
});
