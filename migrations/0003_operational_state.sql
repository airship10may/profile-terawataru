-- SET06-5b candidate; apply only after environment/approval checks.
-- No visitor IDs, request IDs, IPs or free-text diagnostics.
CREATE TABLE telemetry_operational_state (
 id INTEGER PRIMARY KEY CHECK(id=1),
 revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision BETWEEN 0 AND 9007199254740991),
 state_json TEXT NOT NULL CHECK(length(state_json)<=16384 AND json_valid(state_json))
);
INSERT INTO telemetry_operational_state VALUES(1,0,'{"version":1,"decisionAtMs":0,"sample":null,"history":[],"projectedBytes":null,"rawSince":null,"receiptSince":null,"warnings":[],"currentStops":["NOT_APPROVED"],"latchedReasons":["NOT_APPROVED"]}');
