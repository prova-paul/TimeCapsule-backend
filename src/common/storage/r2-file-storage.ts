import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireEnv } from '../config.js';
import { FileStorage } from './file-storage.js';

type Env = Record<string, string | undefined>;
// Values pasted into a dashboard often carry a trailing space or new line, which breaks the S3 signature.
const val = (env: Env, name: string) => env[name]?.trim() || undefined;
const need = (env: Env, name: string) => val(env, name) || requireEnv(name).trim();

/** R2 (ADR-0008), or any S3-compatible store such as Supabase Storage when S3_ENDPOINT is set (ADR-0016). */
export const s3Options = (env: Env = process.env) =>
  val(env, 'S3_ENDPOINT')
    ? {
        region: need(env, 'S3_REGION'),
        endpoint: need(env, 'S3_ENDPOINT'),
        forcePathStyle: true,
        // Supabase Storage rejects the SDK's default CRC32 upload checksums.
        requestChecksumCalculation: 'WHEN_REQUIRED' as const,
        responseChecksumValidation: 'WHEN_REQUIRED' as const,
      }
    : { region: 'auto', endpoint: `https://${need(env, 'R2_ACCOUNT_ID')}.r2.cloudflarestorage.com` };

/** The host signed file URLs point at, for the web app's CSP; empty when files stay on local disk. */
export const filesOrigin = (env: Env = process.env) =>
  !val(env, 'R2_BUCKET') ? '' : val(env, 'S3_ENDPOINT') ? new URL(need(env, 'S3_ENDPOINT')).origin : `https://${val(env, 'R2_BUCKET')}.${val(env, 'R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`;

export const r2Client = () =>
  new S3Client({
    ...s3Options(),
    credentials: { accessKeyId: need(process.env, 'R2_ACCESS_KEY_ID'), secretAccessKey: need(process.env, 'R2_SECRET_ACCESS_KEY') },
  });

export class R2FileStorage extends FileStorage {
  private readonly s3 = r2Client();
  private readonly bucket = need(process.env, 'R2_BUCKET');

  async put(key: string, body: Buffer, contentType: string) {
    await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }

  async delete(key: string) {
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async list(prefix: string) {
    const out: { key: string; lastModified: Date }[] = [];
    let token: string | undefined;
    do {
      const page = await this.s3.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: token }));
      for (const o of page.Contents ?? []) if (o.Key && o.LastModified) out.push({ key: o.Key, lastModified: o.LastModified });
      token = page.NextContinuationToken;
    } while (token);
    return out;
  }

  signedGetUrl(key: string) {
    return getSignedUrl(this.s3, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: 3600 });
  }
}
