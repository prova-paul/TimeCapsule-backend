export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

/** '/api' when this service also serves the web app (ADR-0016), so app routes and API routes never clash. */
export const apiPrefix = () => (process.env.WEB_DIR ? '/api' : '');
