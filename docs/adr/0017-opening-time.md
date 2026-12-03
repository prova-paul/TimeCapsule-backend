# A Capsule can open at a chosen time, not only at midnight

The owner asked to pick the exact moment a Capsule opens (2 Dec 2026). Until now FR-05 fixed it at midnight on the Opening Date in the owner's Home Time Zone, and the date had to be tomorrow or later.

Decided:
- **Opening Time**: an optional hour and minute (any minute, 24-hour `HH:MM`) next to the Opening Date. Empty means midnight, so every existing Capsule keeps its moment. Stored in `capsules.opening_time` (`time`, nullable).
- **Unlock Moment** = (Opening Date + Opening Time) in the Home Time Zone at sealing, frozen in `capsule_time_zone` as before: `unlock_at = (opening_date + coalesce(opening_time, '00:00'))::timestamp at time zone home_time_zone`.
- **Allowed range**: any moment after now, up to 10 years ahead (the 10-year limit is on the date). A moment already passed is `INVALID_OPENING_DATE` ("Choose a future date and time, up to 10 years ahead."). The date picker now starts today.
- Like the date, the time cannot change after sealing (the immutability trigger already freezes the whole row).

Unchanged: Unlocked and Upcoming are still worked out from `unlock_at` and server time (ADR-0002); the unlock-notification job already runs every minute and reminders already count back from `unlock_at` (7 days, 1 day). On the free Render plan a sleeping service delays the notification, never the opening itself.

Rejected: 15-minute or hourly steps (the owner chose any minute); keeping "tomorrow at the earliest" (the owner chose any future moment, which also makes demos possible the same day).
