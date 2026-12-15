import { handle, send, readBody, db, isAuthed, isConfigured, passwordMatches, newSession, sessionCookie, clientIp, log, HttpError } from './_lib.js';

export default handle({
  GET: (req, res) => send(res, 200, { authed: isAuthed(req), configured: isConfigured() }),

  POST: async (req, res) => {
    if (!isConfigured()) throw new HttpError(500, 'ADMIN_PASSWORD is not set yet.');
    const { password } = await readBody(req);
    const key = `rl:${clientIp(req)}`;
    const [tries] = await db(['INCR', key], ['EXPIRE', key, '900']);
    if (tries > 8) throw new HttpError(429, 'Too many tries. Take a breather and try again in 15 minutes.');
    if (!passwordMatches(password || '')) throw new HttpError(401, "That password isn't right.");
    await db(['DEL', key]);
    await log('login', 'Signed in to the panel');
    send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, newSession(), 7 * 86400) });
  },

  DELETE: (req, res) => send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) }),
});
