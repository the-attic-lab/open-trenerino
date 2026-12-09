-- The earlier Assistant's training and health data as one JSON object a line, for scripts/import-assistant.mjs.
-- Run in the earlier Assistant's folder:
--   docker compose exec -T db psql -U assistant -d assistant -qtA -v ON_ERROR_STOP=0 < export-assistant.sql > assistant-export.ndjson
-- A table that is not there (an extension that was never installed) prints an error and is skipped.
-- Sign-ins (secret_*) are left out: they are encrypted with the earlier install's key; sign in again instead.
SELECT json_build_object('_table', 'core.profiles');
SELECT row_to_json(t) FROM core.profiles t;
SELECT json_build_object('_table', 'core.extension_kv');
SELECT row_to_json(t) FROM core.extension_kv t WHERE extension_id = 'training' AND profile_id IS NOT NULL;
SELECT json_build_object('_table', 'training.plans');
SELECT row_to_json(t) FROM training.plans t;
SELECT json_build_object('_table', 'training.templates');
SELECT row_to_json(t) FROM training.templates t;
SELECT json_build_object('_table', 'training.library');
SELECT row_to_json(t) FROM training.library t;
SELECT json_build_object('_table', 'training.photos');
SELECT json_build_object('user_id', profile_id, 'source_id', source_id, 'frame', frame, 'mime', mime, 'bytes', encode(bytes, 'base64'), 'fetched_at', fetched_at) FROM training.photos;
SELECT json_build_object('_table', 'training.sessions');
SELECT row_to_json(t) FROM training.sessions t;
SELECT json_build_object('_table', 'health.synced_metric_days');
SELECT row_to_json(t) FROM health.synced_metric_days t;
SELECT json_build_object('_table', 'health.synced_activities');
SELECT row_to_json(t) FROM health.synced_activities t;
SELECT json_build_object('_table', 'health.synced_activity_streams');
SELECT row_to_json(t) FROM health.synced_activity_streams t;
SELECT json_build_object('_table', 'health.synced_weight');
SELECT row_to_json(t) FROM health.synced_weight t;
SELECT json_build_object('_table', 'health.synced_planned_events');
SELECT row_to_json(t) FROM health.synced_planned_events t;
SELECT json_build_object('_table', 'health.synced_strava_activities');
SELECT row_to_json(t) FROM health.synced_strava_activities t;
SELECT json_build_object('_table', 'health.journal_entries');
SELECT row_to_json(t) FROM health.journal_entries t;
SELECT json_build_object('_table', 'health.sync_state');
SELECT row_to_json(t) FROM health.sync_state t;
SELECT json_build_object('_table', 'health.sync_runs');
SELECT row_to_json(t) FROM health.sync_runs t WHERE status IN ('ok', 'partial');
SELECT json_build_object('_table', 'health.pushed_workouts');
SELECT row_to_json(t) FROM health.pushed_workouts t;
SELECT json_build_object('_table', 'health.connector_options');
SELECT row_to_json(t) FROM health.connector_options t;
SELECT json_build_object('_table', 'health.garmin_profile');
SELECT row_to_json(t) FROM health.garmin_profile t;
SELECT json_build_object('_table', 'end');
