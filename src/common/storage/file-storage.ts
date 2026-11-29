/** Port for the private R2 bucket (ADR-0008). Keys are `<kind>/<id>/<name>`. */
export abstract class FileStorage {
  abstract put(key: string, body: Buffer, contentType: string): Promise<void>;
  abstract delete(key: string): Promise<void>;
  abstract list(prefix: string): Promise<{ key: string; lastModified: Date }[]>;
  /** A 1-hour GET URL; issue only after the access check (ADR-0009). */
  abstract signedGetUrl(key: string): Promise<string>;
}
