import { query } from './db.js';

/**
 * Test-only fixture: moves a Sealed Capsule's Unlock Moment, bypassing the immutability
 * triggers for this one statement. Lives in test/ and is never shipped.
 */
export async function moveUnlockAt(capsuleId: string, to: 'past' | 'future') {
  await query(
    `begin;
     set local session_replication_role = replica;
     update capsules set unlock_at = now() ${to === 'past' ? "- interval '1 minute'" : "+ interval '1 day'"} where id = '${capsuleId.replace(/[^0-9a-f-]/g, '')}';
     commit;`,
  );
}
