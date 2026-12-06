-- Bind ?1 period start UTC ms (JST day boundary for archive), ?2 exclusive end,
-- ?3 exclusive observation cutoff >= ?2, ?4 approved registry JSON (union of stable IDs).
-- Output is raw report; for daily archive prepend INSERT INTO daily_metrics
-- (day_start_ms,metric,dimension_id,subdimension_id,value,denominator).
WITH
cohort_sessions AS MATERIALIZED (
 SELECT session_id,visitor_key,visit_kind FROM sessions WHERE started_at_ms>=?1 AND started_at_ms<?2
),
scope_ids AS MATERIALIZED (
 SELECT e.event_id FROM cohort_sessions s JOIN visitor_events e ON e.session_id=s.session_id WHERE e.received_at_ms<?3
 UNION
 SELECT event_id FROM visitor_events WHERE received_at_ms>=?1 AND received_at_ms<?2
),
context AS MATERIALIZED (
 SELECT e.*,
 CASE
 WHEN e.event_type IN ('enter','exhibit_view') OR (e.event_type='link_click' AND e.link_source='common') THEN 1
 WHEN v.event_id IS NULL THEN 0
 WHEN e.event_type IN ('detail_open','exhibit_duration') THEN 1
 WHEN d.event_id IS NOT NULL THEN 1 ELSE 0 END AS valid
 FROM scope_ids i JOIN visitor_events e ON e.event_id=i.event_id
 LEFT JOIN visitor_events v ON v.session_id=e.session_id AND v.semantic_key='view:'||e.view_id
 AND v.release_id=e.release_id AND v.page_id=e.page_id AND v.exhibit_id=e.exhibit_id AND v.received_at_ms<?3
 LEFT JOIN visitor_events d ON d.session_id=e.session_id AND d.semantic_key='detail:'||e.detail_id
 AND d.release_id=e.release_id AND d.page_id=e.page_id AND d.exhibit_id=e.exhibit_id AND d.view_id=e.view_id AND d.received_at_ms<?3
),
cohort AS MATERIALIZED (SELECT c.* FROM context c JOIN cohort_sessions s USING(session_id)),
valid AS MATERIALIZED (SELECT * FROM cohort WHERE valid=1),
entered AS MATERIALIZED (SELECT DISTINCT session_id FROM valid WHERE event_type='enter'),
exhibits AS MATERIALIZED (SELECT json_extract(value,'$.id') id,value spec FROM json_each(?4,'$.exhibits')),
sections AS (SELECT x.id exhibit_id,json_extract(j.value,'$.id') id FROM exhibits x,json_each(x.spec,'$.sections') j),
links AS (
 SELECT json_extract(j.value,'$.id') id,json_extract(j.value,'$.source') source FROM exhibits x,json_each(x.spec,'$.links') j
 UNION SELECT json_extract(value,'$.id'),json_extract(value,'$.source') FROM json_each(?4,'$.common')
),
exhibit_stats AS MATERIALIZED (
 SELECT x.id,
 COUNT(DISTINCT CASE WHEN v.event_type='exhibit_view' AND en.session_id IS NOT NULL THEN v.session_id END) reach,
 COUNT(DISTINCT CASE WHEN v.event_type='exhibit_view' THEN v.session_id END) viewers,
 COUNT(CASE WHEN v.event_type='exhibit_view' THEN 1 END) views,
 COUNT(DISTINCT CASE WHEN v.event_type='exhibit_view' THEN cs.visitor_key END) unique_browsers,
 COUNT(DISTINCT CASE WHEN v.event_type='detail_open' THEN v.session_id END) details
 FROM exhibits x LEFT JOIN valid v ON v.exhibit_id=x.id LEFT JOIN entered en ON en.session_id=v.session_id LEFT JOIN cohort_sessions cs ON cs.session_id=v.session_id GROUP BY x.id
),
duration_rank AS (
 SELECT exhibit_id,duration_ms,duration_capped,
 ROW_NUMBER() OVER(PARTITION BY exhibit_id ORDER BY duration_ms,event_id) rn,
 COUNT(*) OVER(PARTITION BY exhibit_id) n
 FROM valid WHERE event_type='exhibit_duration'
),
duration_stats AS MATERIALIZED (
 SELECT exhibit_id,COUNT(*) n,SUM(duration_ms) sum_ms,SUM(duration_capped) capped,
 SUM(CASE WHEN rn IN ((n+1)/2,(n+2)/2) THEN duration_ms * CASE WHEN n%2=1 THEN 2 ELSE 1 END ELSE 0 END) median_twice
 FROM duration_rank GROUP BY exhibit_id
),
origins AS (SELECT 'auto' id UNION ALL SELECT 'selected' UNION ALL SELECT 'resume'),
metric_0(metric,dim,sub,val,den) AS MATERIALIZED (
 SELECT 'sessions','','',COUNT(*),NULL FROM cohort_sessions
 UNION ALL SELECT 'unique_browsers','','',COUNT(DISTINCT visitor_key),NULL FROM cohort_sessions
 UNION ALL SELECT 'returning_sessions','','',COUNT(CASE WHEN visit_kind='returning' THEN 1 END),COUNT(*) FROM cohort_sessions
),
metric_1(metric,dim,sub,val,den) AS MATERIALIZED (
 SELECT 'returning_browsers','','',COUNT(DISTINCT CASE WHEN visit_kind='returning' THEN visitor_key END),COUNT(DISTINCT visitor_key) FROM cohort_sessions
 UNION ALL SELECT 'entry_rate','','',(SELECT COUNT(*) FROM entered),COUNT(*) FROM cohort_sessions
 UNION ALL SELECT 'exhibit_reach',id,'',reach,(SELECT COUNT(*) FROM entered) FROM exhibit_stats
),
metric_2(metric,dim,sub,val,den) AS MATERIALIZED (
 SELECT 'exhibit_views',id,'',views,NULL FROM exhibit_stats
 UNION ALL SELECT 'detail_rate',id,'',details,viewers FROM exhibit_stats
 UNION ALL SELECT 'section_rate',s.exhibit_id,s.id,
 (SELECT COUNT(DISTINCT session_id) FROM valid WHERE event_type='section_open' AND exhibit_id=s.exhibit_id AND section_id=s.id),
 (SELECT details FROM exhibit_stats WHERE id=s.exhibit_id) FROM sections s
),
metric_3(metric,dim,sub,val,den) AS MATERIALIZED (
 SELECT 'link_clicks',l.id,l.source,COUNT(v.event_id),NULL FROM links l LEFT JOIN valid v ON v.event_type='link_click' AND v.link_id=l.id AND v.link_source=l.source GROUP BY l.id,l.source
 UNION ALL SELECT 'link_sessions',l.id,l.source,COUNT(DISTINCT v.session_id),NULL FROM links l LEFT JOIN valid v ON v.event_type='link_click' AND v.link_id=l.id AND v.link_source=l.source GROUP BY l.id,l.source
 UNION ALL SELECT 'duration_ms_sum',x.id,'',COALESCE(d.sum_ms,0),NULL FROM exhibit_stats x LEFT JOIN duration_stats d ON d.exhibit_id=x.id
),
metric_4(metric,dim,sub,val,den) AS MATERIALIZED (
 SELECT 'duration_samples',x.id,'',COALESCE(d.n,0),NULL FROM exhibit_stats x LEFT JOIN duration_stats d ON d.exhibit_id=x.id
 UNION ALL SELECT 'duration_capped',x.id,'',COALESCE(d.capped,0),COALESCE(d.n,0) FROM exhibit_stats x LEFT JOIN duration_stats d ON d.exhibit_id=x.id
 UNION ALL SELECT 'duration_missing',x.id,'',x.views-COALESCE(d.n,0),x.views FROM exhibit_stats x LEFT JOIN duration_stats d ON d.exhibit_id=x.id
),
metric_5(metric,dim,sub,val,den) AS MATERIALIZED (
 SELECT 'duration_median_twice_ms',exhibit_id,'',median_twice,NULL FROM duration_stats
 UNION ALL SELECT 'view_origin',x.id,o.id,COUNT(v.event_id),NULL FROM exhibits x CROSS JOIN origins o LEFT JOIN valid v ON v.event_type='exhibit_view' AND v.exhibit_id=x.id AND v.display_origin=o.id GROUP BY x.id,o.id
 UNION ALL SELECT 'orphan_events',event_type,'',COUNT(*),NULL FROM cohort WHERE valid=0 GROUP BY event_type
),
metric_6(metric,dim,sub,val,den) AS MATERIALIZED (
 SELECT 'activity_events',event_type,'',COUNT(*),NULL FROM context WHERE received_at_ms>=?1 AND received_at_ms<?2 AND valid=1 GROUP BY event_type
 UNION ALL SELECT 'exhibit_unique_browsers',id,'',unique_browsers,NULL FROM exhibit_stats
),
combined_0 AS MATERIALIZED (
 SELECT * FROM metric_0
 UNION ALL SELECT * FROM metric_1
 UNION ALL SELECT * FROM metric_2
),
combined_1 AS MATERIALIZED (
 SELECT * FROM metric_3
 UNION ALL SELECT * FROM metric_4
 UNION ALL SELECT * FROM metric_5
),
combined_2 AS MATERIALIZED (
 SELECT * FROM metric_6
)
SELECT ?1,metric,dim,sub,val,den FROM combined_0
UNION ALL SELECT ?1,metric,dim,sub,val,den FROM combined_1
UNION ALL SELECT ?1,metric,dim,sub,val,den FROM combined_2;
