import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { CONTENT_TYPES, type ImageExt } from './image-type.js';
import { FileStorage } from './file-storage.js';

const SAFE_KEY = /^[\w-]+(\/[\w.-]+)+$/;
const TTL_SECONDS = 3600;

/** Localhost stand-in for R2 (ADR-0013): files on disk, read back through HMAC-signed 1-hour URLs. */
export class LocalFileStorage extends FileStorage {
  private readonly root: string;

  constructor(dir: string, private readonly baseUrl: string, private readonly secret: string) {
    super();
    this.root = resolve(dir);
  }

  private path(key: string) {
    if (!SAFE_KEY.test(key) || key.split('/').some((s) => s === '..' || s === '.')) throw new Error(`Bad storage key ${key}`);
    return join(this.root, key);
  }

  async put(key: string, body: Buffer, _contentType?: string) {
    const file = this.path(key);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, body);
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }

  async list(prefix: string) {
    const entries = await readdir(this.root, { recursive: true, withFileTypes: true }).catch(() => []);
    const out: { key: string; lastModified: Date }[] = [];
    for (const e of entries) {
      if (!e.isFile()) continue;
      const file = join(e.parentPath, e.name);
      const key = relative(this.root, file).split(sep).join('/');
      if (key.startsWith(prefix)) out.push({ key, lastModified: (await stat(file)).mtime });
    }
    return out.sort((a, b) => a.key.localeCompare(b.key));
  }

  sign(key: string, exp: string) {
    return createHmac('sha256', this.secret).update(`${key}\n${exp}`).digest('base64url');
  }

  async signedGetUrl(key: string) {
    const exp = String(Math.floor(Date.now() / 1000) + TTL_SECONDS);
    return `${this.baseUrl}/local-files/${encodeURIComponent(key)}?exp=${exp}&sig=${this.sign(key, exp)}`;
  }

  /** The file behind a signed URL, or undefined when the link is forged, expired or points nowhere. */
  async read(key: string, exp: string | undefined, sig: string | undefined) {
    if (!exp || !sig || Number(exp) * 1000 < Date.now()) return undefined;
    const expected = Buffer.from(this.sign(key, exp));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return undefined;
    const ext = key.split('.').pop() as ImageExt;
    const body = await readFile(this.path(key)).catch(() => undefined);
    return body && { body, contentType: CONTENT_TYPES[ext] ?? 'application/octet-stream' };
  }
}
