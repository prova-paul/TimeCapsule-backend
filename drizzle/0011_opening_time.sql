-- Opening Time (ADR-0017): the hour and minute the Capsule opens on its Opening Date; null = midnight, as before.
ALTER TABLE "capsules" ADD COLUMN "opening_time" time;
