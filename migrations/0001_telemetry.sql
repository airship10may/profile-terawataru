-- SET05-3 / SET06-1a candidate migration. Apply only to explicitly verified empty telemetry DB.
CREATE TABLE visitor_counter (
 id INTEGER PRIMARY KEY CHECK(id=1),
 total_registrations INTEGER NOT NULL CHECK(typeof(total_registrations)='integer' AND total_registrations BETWEEN 0 AND 9007199254740991)
);
INSERT INTO visitor_counter VALUES(1,0);
CREATE TABLE visitors (
 visitor_key TEXT PRIMARY KEY NOT NULL CHECK(length(visitor_key)=64 AND visitor_key NOT GLOB '*[^0-9a-f]*'),
 first_seen_at_ms INTEGER NOT NULL CHECK(typeof(first_seen_at_ms)='integer' AND first_seen_at_ms>=0),
 last_seen_at_ms INTEGER NOT NULL CHECK(typeof(last_seen_at_ms)='integer' AND last_seen_at_ms>=first_seen_at_ms),
 first_session_id TEXT NOT NULL CHECK(length(first_session_id)=36),
 current_session_id TEXT CHECK(current_session_id IS NULL OR length(current_session_id)=36)
);
CREATE INDEX visitors_last_seen ON visitors(last_seen_at_ms);
CREATE UNIQUE INDEX visitors_first_session ON visitors(first_session_id);
CREATE TRIGGER count_new_visitor AFTER INSERT ON visitors BEGIN
 UPDATE visitor_counter SET total_registrations=total_registrations+1 WHERE id=1;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'COUNTER_MISSING') END;
END;
CREATE TABLE sessions (
 session_id TEXT PRIMARY KEY NOT NULL CHECK(length(session_id)=36),
 visitor_key TEXT NOT NULL REFERENCES visitors(visitor_key) ON DELETE CASCADE,
 started_at_ms INTEGER NOT NULL CHECK(typeof(started_at_ms)='integer' AND started_at_ms>=0),
 last_activity_at_ms INTEGER NOT NULL CHECK(typeof(last_activity_at_ms)='integer' AND last_activity_at_ms>=started_at_ms),
 visit_kind TEXT NOT NULL CHECK(visit_kind IN ('first','returning')),
 UNIQUE(visitor_key,session_id)
);
CREATE INDEX sessions_started ON sessions(started_at_ms);
-- Fires even on the existing-visitor INSERT ... ON CONFLICT DO NOTHING path.
-- Exact receipt retries skip this statement. A fresh server-generated candidate
-- must not reuse any live session or first-session ID retained by a visitor.
CREATE TRIGGER registration_candidate_guard BEFORE INSERT ON visitors
WHEN EXISTS(SELECT 1 FROM visitors WHERE first_session_id=NEW.first_session_id)
  OR EXISTS(SELECT 1 FROM sessions WHERE session_id=NEW.first_session_id)
BEGIN
 SELECT RAISE(ABORT,'SESSION_CANDIDATE_COLLISION');
END;
CREATE TRIGGER clear_session_pointer AFTER DELETE ON sessions BEGIN
 UPDATE visitors SET current_session_id=NULL WHERE visitor_key=OLD.visitor_key AND current_session_id=OLD.session_id;
END;
CREATE TABLE session_open_receipts (
 request_id TEXT PRIMARY KEY NOT NULL CHECK(length(request_id)=36),
 visitor_key TEXT NOT NULL,
 session_id TEXT NOT NULL,
 request_digest TEXT NOT NULL CHECK(length(request_digest)=64 AND request_digest NOT GLOB '*[^0-9a-f]*'),
 received_at_ms INTEGER NOT NULL CHECK(typeof(received_at_ms)='integer' AND received_at_ms>=0),
 new_registration INTEGER NOT NULL CHECK(typeof(new_registration)='integer' AND new_registration IN(0,1)),
 total_registrations INTEGER NOT NULL CHECK(typeof(total_registrations)='integer' AND total_registrations BETWEEN 1 AND 9007199254740991),
 FOREIGN KEY(visitor_key,session_id) REFERENCES sessions(visitor_key,session_id) ON DELETE CASCADE
);
CREATE INDEX receipts_session ON session_open_receipts(visitor_key,session_id);
CREATE INDEX receipts_received ON session_open_receipts(received_at_ms);
-- Abort the entire registration batch even for existing visitors and exact retries.
CREATE TRIGGER receipt_counter_guard BEFORE INSERT ON session_open_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM visitor_counter WHERE id=1) THEN RAISE(ABORT,'COUNTER_MISSING') END;
END;
CREATE TRIGGER receipt_conflict BEFORE UPDATE ON session_open_receipts BEGIN
 SELECT RAISE(ABORT,'RECEIPT_CONFLICT');
END;
CREATE TABLE visitor_events (
 event_id TEXT PRIMARY KEY NOT NULL CHECK(length(event_id)=36),
 session_id TEXT NOT NULL REFERENCES sessions(session_id) ON DELETE CASCADE,
 event_type TEXT NOT NULL CHECK(event_type IN ('enter','exhibit_view','detail_open','section_open','link_click','exhibit_duration')),
 received_at_ms INTEGER NOT NULL CHECK(typeof(received_at_ms)='integer' AND received_at_ms>=0),
 release_id TEXT NOT NULL CHECK(length(release_id)=40 AND release_id NOT GLOB '*[^0-9a-f]*'),
 page_id TEXT NOT NULL CHECK(length(page_id)=36),
 exhibit_id TEXT CHECK(exhibit_id IS NULL OR length(exhibit_id) BETWEEN 1 AND 64),
 view_id TEXT CHECK(view_id IS NULL OR length(view_id)=36),
 detail_id TEXT CHECK(detail_id IS NULL OR length(detail_id)=36),
 section_id TEXT CHECK(section_id IS NULL OR length(section_id) BETWEEN 1 AND 64),
 link_id TEXT CHECK(link_id IS NULL OR length(link_id) BETWEEN 1 AND 64),
 link_source TEXT CHECK(link_source IS NULL OR link_source IN ('common','related','inline')),
 display_origin TEXT CHECK(display_origin IS NULL OR display_origin IN ('auto','selected','resume')),
 duration_ms INTEGER CHECK(duration_ms IS NULL OR (typeof(duration_ms)='integer' AND duration_ms BETWEEN 0 AND 1800000)),
 duration_capped INTEGER CHECK(duration_capped IS NULL OR duration_capped IN (0,1)),
 payload_digest TEXT NOT NULL CHECK(length(payload_digest)=64 AND payload_digest NOT GLOB '*[^0-9a-f]*'),
 semantic_key TEXT GENERATED ALWAYS AS (CASE event_type WHEN 'enter' THEN 'enter:'||page_id WHEN 'exhibit_view' THEN 'view:'||view_id WHEN 'exhibit_duration' THEN 'duration:'||view_id WHEN 'detail_open' THEN 'detail:'||detail_id ELSE NULL END) VIRTUAL,
 CHECK(
 (event_type='enter' AND exhibit_id IS NULL AND view_id IS NULL AND detail_id IS NULL AND section_id IS NULL AND link_id IS NULL AND link_source IS NULL AND display_origin IS NULL AND duration_ms IS NULL AND duration_capped IS NULL) OR
 (event_type='exhibit_view' AND exhibit_id IS NOT NULL AND view_id IS NOT NULL AND detail_id IS NULL AND section_id IS NULL AND link_id IS NULL AND link_source IS NULL AND display_origin IS NOT NULL AND duration_ms IS NULL AND duration_capped IS NULL) OR
 (event_type='detail_open' AND exhibit_id IS NOT NULL AND view_id IS NOT NULL AND detail_id IS NOT NULL AND section_id IS NULL AND link_id IS NULL AND link_source IS NULL AND display_origin IS NULL AND duration_ms IS NULL AND duration_capped IS NULL) OR
 (event_type='section_open' AND exhibit_id IS NOT NULL AND view_id IS NOT NULL AND detail_id IS NOT NULL AND section_id IS NOT NULL AND link_id IS NULL AND link_source IS NULL AND display_origin IS NULL AND duration_ms IS NULL AND duration_capped IS NULL) OR
 (event_type='link_click' AND link_id IS NOT NULL AND link_source IS NOT NULL AND display_origin IS NULL AND duration_ms IS NULL AND duration_capped IS NULL AND ((link_source='common' AND view_id IS NULL AND detail_id IS NULL AND section_id IS NULL) OR (link_source IN ('related','inline') AND exhibit_id IS NOT NULL AND view_id IS NOT NULL AND detail_id IS NOT NULL AND (link_source<>'related' OR section_id IS NOT NULL)))) OR
 (event_type='exhibit_duration' AND exhibit_id IS NOT NULL AND view_id IS NOT NULL AND detail_id IS NULL AND section_id IS NULL AND link_id IS NULL AND link_source IS NULL AND display_origin IS NULL AND duration_ms IS NOT NULL AND duration_capped IS NOT NULL AND duration_capped=(duration_ms=1800000))
 )
);
CREATE INDEX events_session ON visitor_events(session_id);
CREATE INDEX events_received ON visitor_events(received_at_ms);
CREATE UNIQUE INDEX events_semantic ON visitor_events(session_id,semantic_key) WHERE semantic_key IS NOT NULL;
-- Store only additional IDs that matched an already accepted semantic event.
CREATE TABLE event_aliases (
 event_id TEXT PRIMARY KEY NOT NULL CHECK(length(event_id)=36),
 canonical_event_id TEXT NOT NULL REFERENCES visitor_events(event_id) ON DELETE CASCADE,
 payload_digest TEXT NOT NULL CHECK(length(payload_digest)=64 AND payload_digest NOT GLOB '*[^0-9a-f]*')
);
CREATE INDEX aliases_parent ON event_aliases(canonical_event_id);
CREATE TRIGGER event_guard BEFORE INSERT ON visitor_events BEGIN
 SELECT CASE WHEN NEW.session_id IS NULL THEN RAISE(ABORT,'SESSION_INVALID') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM visitor_events WHERE event_id=NEW.event_id AND (session_id<>NEW.session_id OR payload_digest<>NEW.payload_digest)) THEN RAISE(ABORT,'EVENT_CONFLICT') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM visitor_events WHERE event_id=NEW.event_id) THEN RAISE(IGNORE) END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM event_aliases a JOIN visitor_events e ON e.event_id=a.canonical_event_id WHERE a.event_id=NEW.event_id AND (e.session_id<>NEW.session_id OR a.payload_digest<>NEW.payload_digest)) THEN RAISE(ABORT,'EVENT_CONFLICT') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM event_aliases WHERE event_id=NEW.event_id) THEN RAISE(IGNORE) END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM visitor_events WHERE session_id=NEW.session_id AND semantic_key=NEW.semantic_key AND payload_digest<>NEW.payload_digest) THEN RAISE(ABORT,'SEMANTIC_CONFLICT') END;
 INSERT INTO event_aliases(event_id,canonical_event_id,payload_digest)
 SELECT NEW.event_id,event_id,NEW.payload_digest FROM visitor_events WHERE session_id=NEW.session_id AND semantic_key=NEW.semantic_key;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM event_aliases WHERE event_id=NEW.event_id) THEN RAISE(IGNORE) END;
 SELECT CASE WHEN NEW.view_id IS NOT NULL AND EXISTS(SELECT 1 FROM visitor_events WHERE session_id=NEW.session_id AND semantic_key='view:'||NEW.view_id AND (page_id<>NEW.page_id OR exhibit_id<>NEW.exhibit_id OR release_id<>NEW.release_id)) THEN RAISE(ABORT,'VIEW_CONTEXT_CONFLICT') END;
 SELECT CASE WHEN NEW.detail_id IS NOT NULL AND EXISTS(SELECT 1 FROM visitor_events WHERE session_id=NEW.session_id AND semantic_key='detail:'||NEW.detail_id AND (page_id<>NEW.page_id OR exhibit_id<>NEW.exhibit_id OR view_id<>NEW.view_id OR release_id<>NEW.release_id)) THEN RAISE(ABORT,'DETAIL_CONTEXT_CONFLICT') END;
END;
CREATE TRIGGER event_activity AFTER INSERT ON visitor_events WHEN NEW.event_type<>'exhibit_duration' BEGIN
 UPDATE sessions SET last_activity_at_ms=NEW.received_at_ms WHERE session_id=NEW.session_id AND last_activity_at_ms<NEW.received_at_ms;
 UPDATE visitors SET last_seen_at_ms=NEW.received_at_ms WHERE visitor_key=(SELECT visitor_key FROM sessions WHERE session_id=NEW.session_id) AND last_seen_at_ms<NEW.received_at_ms;
END;
-- daily_metrics: separate migration after metric/retention contract in 05-4.
