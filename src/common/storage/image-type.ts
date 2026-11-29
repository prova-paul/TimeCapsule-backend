import { ApiError } from '../api-error.js';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
export type ImageExt = keyof typeof CONTENT_TYPES;

/** The real type from the first bytes; the file name and declared type are never trusted. */
export function detectImageType(b: Buffer): ImageExt | undefined {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
}

export function requireImage(file: Express.Multer.File | undefined) {
  if (!file) throw new ApiError(400, 'VALIDATION', 'Choose a file', { fields: ['file'] });
  const ext = detectImageType(file.buffer);
  if (!ext) throw new ApiError(415, 'FILE_TYPE_NOT_ALLOWED', 'Not JPG, PNG or WebP');
  return { ext, contentType: CONTENT_TYPES[ext], body: file.buffer };
}
