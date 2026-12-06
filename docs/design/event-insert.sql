-- Bind event/session attributes; API validates schema, release, UUIDv4 and registry before batch.
-- ?1 event id; ?2 visitor hash; ?3 session id; ?4 type; ?5 server now; ?6 release;
-- ?7 page; ?8 exhibit; ?9 view; ?10 detail; ?11 section; ?12 link;
-- ?13 source; ?14 display origin; ?15 duration ms; ?16 capped; ?17 payload digest.
INSERT INTO visitor_events(event_id,session_id,event_type,received_at_ms,release_id,page_id,exhibit_id,view_id,detail_id,section_id,link_id,link_source,display_origin,duration_ms,duration_capped,payload_digest)
VALUES(?1,(SELECT session_id FROM sessions WHERE session_id=?3 AND visitor_key=?2 AND ?5-last_activity_at_ms < CASE WHEN ?4='exhibit_duration' THEN 1920001 ELSE 1800000 END),?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17)
RETURNING event_id;
