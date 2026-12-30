-- 004: the fastest 5 km, 10 km and half marathon inside each run, computed from its streams by the app
-- (lib/health/years.ts) and kept here; efforts_v says which computation made them (the sync clears it).
ALTER TABLE health.synced_activity_streams ADD COLUMN efforts jsonb;
