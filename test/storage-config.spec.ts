import { describe, expect, it } from 'vitest';
import { filesOrigin, s3Options } from '../src/common/storage/r2-file-storage.js';

/** ADR-0016: photos on R2, or on Supabase Storage (S3-compatible, no card needed) when S3_ENDPOINT is set. */
describe('Where files are stored', () => {
  it('R2 by default: account endpoint, files served from the bucket host', () => {
    const env = { R2_BUCKET: 'tc', R2_ACCOUNT_ID: 'acc' };
    expect(s3Options(env)).toMatchObject({ region: 'auto', endpoint: 'https://acc.r2.cloudflarestorage.com' });
    expect(filesOrigin(env)).toBe('https://tc.acc.r2.cloudflarestorage.com');
  });

  it('Supabase Storage: its S3 endpoint with path-style URLs and the project region', () => {
    const env = { R2_BUCKET: 'tc', S3_ENDPOINT: 'https://ref.storage.supabase.co/storage/v1/s3', S3_REGION: 'ap-southeast-1' };
    expect(s3Options(env)).toMatchObject({ region: 'ap-southeast-1', endpoint: env.S3_ENDPOINT, forcePathStyle: true });
    // Non-AWS stores reject the SDK's default upload checksums; only send them when an operation needs them.
    expect(s3Options(env)).toMatchObject({ requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' });
    expect(filesOrigin(env)).toBe('https://ref.storage.supabase.co');
  });

  it('values pasted with a trailing space or new line still sign correctly', () => {
    const env = { R2_BUCKET: 'tc\n', S3_ENDPOINT: ' https://ref.storage.supabase.co/storage/v1/s3\n', S3_REGION: 'ap-southeast-1 \n' };
    expect(s3Options(env)).toMatchObject({ region: 'ap-southeast-1', endpoint: 'https://ref.storage.supabase.co/storage/v1/s3' });
    expect(filesOrigin(env)).toBe('https://ref.storage.supabase.co');
  });

  it('local disk (no bucket): no outside file host', () => {
    expect(filesOrigin({})).toBe('');
  });
});
