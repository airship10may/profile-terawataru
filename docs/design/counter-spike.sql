-- SET05-1 local SQLite design spike. NOT a production migration.
CREATE TABLE visitor_counter (
  id INTEGER PRIMARY KEY CHECK(id=1),
  total_registrations INTEGER NOT NULL CHECK(typeof(total_registrations)='integer' AND total_registrations>=0)
);
INSERT INTO visitor_counter(id,total_registrations) VALUES(1,0);
CREATE TABLE visitors (
  visitor_key TEXT NOT NULL PRIMARY KEY CHECK(length(visitor_key)=64 AND visitor_key NOT GLOB '*[^0-9a-f]*'),
  first_seen_at_ms INTEGER NOT NULL CHECK(typeof(first_seen_at_ms)='integer' AND first_seen_at_ms>=0),
  last_seen_at_ms INTEGER NOT NULL CHECK(typeof(last_seen_at_ms)='integer' AND last_seen_at_ms>=first_seen_at_ms)
);
CREATE TRIGGER count_new_visitor AFTER INSERT ON visitors
BEGIN
  UPDATE visitor_counter SET total_registrations=total_registrations+1 WHERE id=1;
  SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'counter singleton missing') END;
END;
-- Repository candidate: bind visitor_key and server time, then SELECT in same D1 batch.
-- INSERT INTO visitors(visitor_key,first_seen_at_ms,last_seen_at_ms) VALUES(?,?,?)
-- ON CONFLICT(visitor_key) DO NOTHING;
-- SELECT total_registrations FROM visitor_counter WHERE id=1;
