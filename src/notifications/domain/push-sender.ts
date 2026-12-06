/** One phone notification: Capsule title and date only, never its content (ADR-0019). */
export type Push = { title: string; body: string; data: { capsuleId: string; type: string } };

/** Port for phone pushes. Returns the tokens the push service no longer knows, so they can be forgotten. */
export abstract class PushSender {
  abstract send(tokens: string[], push: Push): Promise<string[]>;
}
