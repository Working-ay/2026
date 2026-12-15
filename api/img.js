import { handle, query, one, HttpError } from './_lib.js';

const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };

export default handle({
  GET: async (req, res) => {
    const id = String(query(req).get('id') || '');
    const m = id.match(/^[A-Za-z0-9]+\.(png|jpg|webp|gif)$/);
    if (!m) throw new HttpError(404, 'Image not found');
    const data = await one(['GET', `img:${id}`]);
    if (!data) throw new HttpError(404, 'Image not found');
    res.statusCode = 200;
    res.setHeader('Content-Type', TYPES[m[1]]);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(Buffer.from(data, 'base64'));
  },
});
