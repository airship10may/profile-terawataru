-- SET05-4 candidate. Apply only after 0001 and environment verification.
CREATE TABLE daily_metric_days (
 day_start_ms INTEGER PRIMARY KEY CHECK(typeof(day_start_ms)='integer' AND (day_start_ms+32400000)%86400000=0),
 observation_end_ms INTEGER NOT NULL CHECK(observation_end_ms=day_start_ms+259200000),
 finalized_at_ms INTEGER NOT NULL CHECK(finalized_at_ms>=observation_end_ms),
 registry_sha256 TEXT NOT NULL CHECK(length(registry_sha256)=64 AND registry_sha256 NOT GLOB '*[^0-9a-f]*')
);
CREATE TABLE daily_metrics (
 day_start_ms INTEGER NOT NULL REFERENCES daily_metric_days(day_start_ms) ON DELETE RESTRICT,
 metric TEXT NOT NULL CHECK(metric IN ('sessions','unique_browsers','returning_sessions','returning_browsers','entry_rate','exhibit_reach','exhibit_views','exhibit_unique_browsers','detail_rate','section_rate','link_clicks','link_sessions','duration_ms_sum','duration_samples','duration_capped','duration_missing','duration_median_twice_ms','orphan_events','activity_events','view_origin')),
 dimension_id TEXT NOT NULL DEFAULT '',
 subdimension_id TEXT NOT NULL DEFAULT '',
 value INTEGER NOT NULL CHECK(typeof(value)='integer' AND value>=0),
 denominator INTEGER CHECK(denominator IS NULL OR (typeof(denominator)='integer' AND denominator>=0 AND value<=denominator)),
 PRIMARY KEY(day_start_ms,metric,dimension_id,subdimension_id)
) WITHOUT ROWID;
-- Snapshot writes: marker + INSERT SELECT in one D1 atomic batch, no UPDATE/REPLACE.
