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

/** Test-only: places a Sealed Capsule's seal and Unlock Moment relative to now, e.g. ('-2 days', '+23 hours'). */
export async function setSealTimes(capsuleId: string, sealedAgo: string, unlockIn: string) {
  const safe = (s: string) => s.replace(/[^0-9a-z +-]/gi, '');
  await query(
    `begin;
     set local session_replication_role = replica;
     update capsules set sealed_at = now() + interval '${safe(sealedAgo)}', unlock_at = now() + interval '${safe(unlockIn)}'
       where id = '${capsuleId.replace(/[^0-9a-f-]/g, '')}';
     commit;`,
  );
}
