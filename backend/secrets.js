import crypto from 'node:crypto';
import { HttpError } from '../api/_lib.js';

const key = () => {
  const source = process.env.ENCRYPTION_KEY || process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!source) throw new HttpError(500, 'ADMIN_PASSWORD is not set yet.');
  return crypto.scryptSync(source, 'ayrix-workspaces', 32);
};

export function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(value, what) {
  try {
    const [iv, tag, data] = String(value).split('.').map((p) => Buffer.from(p, 'base64url'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(409, `Your saved ${what} can't be unlocked, usually because the panel password changed. Add it again.`);
  }
}
