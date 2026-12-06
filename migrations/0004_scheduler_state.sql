-- SET06-5c.2 candidate. Explicit empty-DB bootstrap, never infer archive history.
-- No default row. An interrupted lock requires offline operator recovery.
CREATE TABLE telemetry_scheduler_state (
 id INTEGER PRIMARY KEY CHECK(id=1),
 revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision BETWEEN 0 AND 9007199254740991),
 running INTEGER NOT NULL CHECK(running IN (0,1)),
 state_json TEXT NOT NULL CHECK(length(state_json)<=4096 AND json_valid(state_json))
);
