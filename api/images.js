import crypto from 'node:crypto';
import { handle, send, readBody, query, one, db, mgetJSON, requireAuth, log, str, HttpError } from './_lib.js';

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

export default handle({
  GET: async (req, res) => {
    requireAuth(req);
    const ids = await one(['SMEMBERS', 'img:ids']);
    const metas = await mgetJSON(ids.map((id) => `imgmeta:${id}`));
    metas.sort((a, b) => b.createdAt - a.createdAt);
    send(res, 200, { images: metas });
  },

  POST: async (req, res) => {
    requireAuth(req);
    const { name, type, data } = await readBody(req);
    const ext = EXT[type];
    if (!ext) throw new HttpError(400, 'Only PNG, JPG, WEBP and GIF images work.');
    if (typeof data !== 'string' || !data) throw new HttpError(400, 'The image was empty.');
    if (data.length > 950_000) throw new HttpError(413, 'That image is too big, even after shrinking it. Try a smaller one.');
    const id = `${crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x')}.${ext}`;
    const meta = { id, url: `/i/${id}`, name: str(name, 120) || id, type, size: Math.round(data.length * 0.75), createdAt: Date.now() };
    await db(['SET', `img:${id}`, data], ['SET', `imgmeta:${id}`, JSON.stringify(meta)], ['SADD', 'img:ids', id]);
    await log('image', `Uploaded ${meta.name}`);
    send(res, 200, { image: meta });
  },

  DELETE: async (req, res) => {
    requireAuth(req);
    const id = str(query(req).get('id'), 40);
    await db(['DEL', `img:${id}`, `imgmeta:${id}`], ['SREM', 'img:ids', id]);
    send(res, 200, { ok: true });
  },
});
