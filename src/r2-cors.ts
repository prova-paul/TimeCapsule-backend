import { PutBucketCorsCommand } from '@aws-sdk/client-s3';
import { requireEnv } from './common/config.js';
import { r2Client } from './common/storage/r2-file-storage.js';

/** Lets only the app's origins GET pre-signed images from the bucket. Run once per environment. */
const origins = requireEnv('CORS_ORIGINS').split(',').filter(Boolean);
await r2Client().send(
  new PutBucketCorsCommand({
    Bucket: requireEnv('R2_BUCKET'),
    CORSConfiguration: { CORSRules: [{ AllowedOrigins: origins, AllowedMethods: ['GET', 'HEAD'], AllowedHeaders: ['*'], MaxAgeSeconds: 3600 }] },
  }),
);
console.log(`R2 CORS set for ${origins.join(', ')}`);
