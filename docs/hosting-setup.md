# Hosting setup, step by step (ADR-0016)

For the owner. You create the accounts and type the secrets; nothing secret goes into the repository. Everything here is free and needs no payment card. Keep every value from steps 1–3 in a password manager until step 4 asks for it.

## 1. Supabase (database)

1. Sign in at supabase.com → **New project**. Name `timecapsule`, region close to your users (e.g. Singapore), set a strong **database password** and save it.
2. **Project Settings → Data API**: turn the Data API **off** (the app talks to the database only through its own API, ADR-0012).
3. **Connect** (top bar) → **Session pooler** → copy the URI. It looks like
   `postgresql://postgres.<ref>:[YOUR-PASSWORD]@aws-0-<region>.pooler.supabase.com:5432/postgres`
   Put your password in place of `[YOUR-PASSWORD]` and add this to the end:
   `?sslmode=verify-full&sslrootcert=/etc/secrets/supabase-ca.crt`
   That whole line is **DATABASE_URL**. Use port 5432 (session), never 6543.
4. **Project Settings → Database → SSL Configuration** → **Download certificate**. Keep the file; it becomes `supabase-ca.crt` in step 4.

## 2. Supabase Storage (photos, free, no card)

In the same Supabase project:
1. **Storage → New bucket** → name `timecapsule`, **Public bucket: off** → that is **R2_BUCKET** (the name is historical; it means "the bucket").
2. **Project Settings → Storage → S3 Connection**: make sure the S3 protocol is enabled. Copy the **Endpoint** (like `https://<ref>.storage.supabase.co/storage/v1/s3`) → **S3_ENDPOINT**, and the **Region** (like `ap-southeast-1`) → **S3_REGION**.
3. Same page → **New access key** → copy **Access key ID** → **R2_ACCESS_KEY_ID** and **Secret access key** → **R2_SECRET_ACCESS_KEY**. The secret is shown once.
4. Leave **R2_ACCOUNT_ID** empty.

(Cloudflare R2 instead, 10 GB free but it asks for a card: create a bucket and an Object Read & Write token, set R2_BUCKET, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and leave S3_ENDPOINT / S3_REGION empty.)

## 3. Gmail (verify and reset emails)

1. myaccount.google.com → **Security** → turn on **2-Step Verification**.
2. Search **App passwords** → create one named `TimeCapsule` → copy the 16 letters (remove the spaces).
3. Build **SMTP_URL** (the `@` in your address becomes `%40`):
   `smtps://you%40gmail.com:abcdabcdabcdabcd@smtp.gmail.com:465`
4. **MAIL_FROM**: `TimeCapsule <you@gmail.com>`

## 4. Render (runs the app)

The code must be on GitHub first (the branch Render deploys from).

1. Sign up at render.com **with GitHub** and allow it to see `TimeCapsule-backend` (`render.yaml` and the `Dockerfile` live there; the Dockerfile clones `TimeCapsule-frontend`, which must stay public).
2. **New → Blueprint** → pick the repository and branch. Render reads `render.yaml` and shows one service, `timecapsule`.
3. Fill in the empty values: DATABASE_URL, SMTP_URL, MAIL_FROM, R2_BUCKET, S3_ENDPOINT, S3_REGION, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY (leave R2_ACCOUNT_ID empty). Leave OPENAI_API_KEY empty unless you have one. For **APP_URL** use the service address Render shows, e.g. `https://timecapsule.onrender.com` (you can set it after the first deploy).
4. Service → **Environment → Secret Files → Add**: name `supabase-ca.crt`, paste the certificate file's content.
5. **Phone push (Android, ADR-0019)**: Firebase console → project `timecapsule-dc9e1` → **Project settings → Service accounts → Generate new private key**. Add it as another secret file named `firebase-admin.json` (paste the whole file), then add the environment value `GOOGLE_APPLICATION_CREDENTIALS` = `/etc/secrets/firebase-admin.json`. Without it everything works except phone pushes.
6. **Deploy**. The first build takes 10–20 minutes (it builds the Flutter web app). The log ends with the API starting.
7. A push to `TimeCapsule-backend` deploys on its own. A push to `TimeCapsule-frontend` needs a hook: service → **Settings → Deploy Hook** → copy the URL, then in `TimeCapsule-frontend` on GitHub: **Settings → Secrets and variables → Actions → New repository secret**, name `RENDER_DEPLOY_HOOK_URL`, paste the URL. After that, every green CI run on its `main` redeploys.

Moving an existing service from the old `TimeCapsule` repo: service → **Settings → Build & Deploy → Repository** → pick `TimeCapsule-backend`, branch `main`, Dockerfile path `./Dockerfile`. Environment values and the secret file stay. Then do step 7.

## 5. Check it

- Open `https://<service>.onrender.com`: the landing page. Sign up with a real email; the verify email arrives from your Gmail; open the link, log in, **reload**: you stay signed in.
- Create a capsule with a cover photo: the photo appears in Supabase **Storage → timecapsule**.
- Phones: if the service address is not `timecapsule-zctu.onrender.com`, change `frontend/config/prod.json`, then
  `flutter build apk --release --dart-define-from-file=config/prod.json`.

## Good to know (free plans)

- After 15 minutes without visitors the service sleeps; the next visit waits 30–60 s. Scheduled jobs (unlock notifications, reminders, phone pushes) run late while it sleeps, not lost. The paid Starter plan ($7/month) keeps it awake.
- A free Supabase project pauses after about a week without use: open the Supabase dashboard and **Resume** it.
- Gmail sends about 500 emails a day, from your own address.
