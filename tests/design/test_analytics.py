"""SET05-4 design fixtures; no cloud resources or real data."""
import json,sqlite3,unittest
from test_physical_model import ROOT,create,session,event,ingest,uid,hash_id
DDL=(ROOT/"migrations/0002_daily_metrics.sql").read_text()
SQL=(ROOT/"docs/design/analytics.sql").read_text()
REG=(ROOT/"docs/design/telemetry-registry.json").read_text()
OPS=json.loads((ROOT/"docs/design/retention-batch.json").read_text())
DAY=86400000
START=DAY*1000-32400000
END=START+DAY
CUTOFF=END+2*DAY
class Analytics(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:");self.addCleanup(self.db.close);create(self.db);self.db.executescript(DDL)
    def register(self,key=None,t=START+10):
        key=key or hash_id(uid());sid,_=session(self.db,key,uid(),t);return key,sid,uid()
    def put(self,reg,t,kind,**kw):
        k,s,p=reg;return ingest(self.db,event(k,s,t,kind,p,**kw))
    def report(self,start=START,end=END,cutoff=CUTOFF):
        return {(m,d,s):(v,n) for _,m,d,s,v,n in self.db.execute(SQL,(start,end,cutoff,REG))}
    def archive(self,day=START,now=None):
        cutoff=day+3*DAY
        with self.db:
            self.db.execute(OPS["finalizeMarker"],(day,cutoff,now if now is not None else cutoff,"a"*64))
            self.db.execute(OPS["archiveInsertPrefix"]+SQL,(day,day+DAY,cutoff,REG))
    def sweep(self,cutoff,limit=100):
        for step in OPS["steps"]:
            with self.db:self.db.execute(step["sql"],(cutoff,limit))
    def test_empty_zero_denominator(self):
        r=self.report();self.assertEqual(r["entry_rate","",""],(0,0));self.assertEqual(r["detail_rate","exhibit-01",""],(0,0));self.assertNotIn(("duration_median_twice_ms","exhibit-01",""),r)
    def test_cohort_context_and_duration(self):
        a=self.register();b=self.register();x="exhibit-01";view=uid();detail=uid()
        self.put(a,START+11,"enter")
        # out of order, valid once the exact parent arrives
        self.put(a,START+12,"section_open",exhibit_id=x,view_id=view,detail_id=detail,section_id="exhibit-01-profile")
        self.put(a,START+13,"detail_open",exhibit_id=x,view_id=view,detail_id=detail)
        self.put(a,START+14,"exhibit_view",exhibit_id=x,view_id=view,origin="auto")
        self.put(a,START+15,"exhibit_duration",exhibit_id=x,view_id=view,duration=0,capped=0)
        v2=uid();self.put(b,START+11,"exhibit_view",exhibit_id=x,view_id=v2,origin="resume")
        self.put(b,START+12,"exhibit_duration",exhibit_id=x,view_id=v2,duration=1001,capped=0)
        self.put(b,START+13,"section_open",exhibit_id=x,view_id=v2,detail_id=uid(),section_id="exhibit-01-profile")
        self.put(b,START+14,"exhibit_view",exhibit_id=x,view_id=uid(),origin="selected")
        self.put(a,START+16,"link_click",link_id="common-note",source="common")
        r=self.report()
        for k,want in {
          ("sessions","",""):(2,None),("entry_rate","",""):(1,2),
          ("exhibit_reach",x,""):(1,1),("detail_rate",x,""):(1,2),
          ("section_rate",x,"exhibit-01-profile"):(1,1),
          ("duration_samples",x,""):(2,None),("duration_missing",x,""):(1,3),
          ("duration_median_twice_ms",x,""):(1001,None),
          ("link_clicks","common-note","common"):(1,None),
          ("orphan_events","section_open",""):(1,None)
        }.items():self.assertEqual(r[k],want,k)
        self.archive();self.assertEqual(self.db.execute("SELECT count(*) FROM daily_metrics").fetchone()[0],len(r))
        with self.assertRaises(sqlite3.IntegrityError):self.archive()
    def test_cross_day_and_unique(self):
        k,s,p=self.register(t=END-1000);self.put((k,s,p),END+1,"enter")
        self.register(k,t=END+1800001)
        r=self.report();self.assertEqual(r["entry_rate","",""],(1,1))
        self.assertNotIn(("activity_events","enter",""),r)
        r2=self.report(END,END+DAY,END+3*DAY);self.assertEqual(r2["activity_events","enter",""],(1,None))
        self.assertEqual(r2["entry_rate","",""],(0,1))
        period=self.report(START,END+DAY,END+3*DAY)
        self.assertEqual(period["unique_browsers","",""],(1,None))
        self.assertEqual(period["returning_sessions","",""],(1,2))
    def test_late_parent_mismatch_excluded(self):
        a=self.register();v=uid();self.put(a,START+11,"exhibit_duration",exhibit_id="exhibit-01",view_id=v,duration=4,capped=0)
        self.put(a,START+12,"exhibit_view",exhibit_id="exhibit-02",view_id=v,origin="auto")
        r=self.report();self.assertEqual(r["orphan_events","exhibit_duration",""],(1,None))
        self.assertEqual(r["duration_samples","exhibit-01",""],(0,None))
    def test_exhibit_unique_browsers_not_sessions(self):
        a=self.register();k,s,p=a
        self.put(a,START+11,"exhibit_view",exhibit_id="exhibit-01",view_id=uid(),origin="auto")
        b=self.register(k,t=START+1800011)
        self.put(b,START+1800012,"exhibit_view",exhibit_id="exhibit-01",view_id=uid(),origin="resume")
        r=self.report()
        self.assertEqual(r["exhibit_unique_browsers","exhibit-01",""],(1,None))
        self.assertEqual(r["exhibit_views","exhibit-01",""],(2,None))
        self.assertEqual(r["detail_rate","exhibit-01",""],(0,2))
    def test_late_cross_release_parent_is_orphan(self):
        a=self.register();v=uid()
        self.put(a,START+11,"exhibit_duration",exhibit_id="exhibit-01",view_id=v,duration=20,capped=0,release_id="b"*40)
        self.put(a,START+12,"exhibit_view",exhibit_id="exhibit-01",view_id=v,origin="auto")
        r=self.report()
        self.assertEqual(r["duration_missing","exhibit-01",""],(1,1))
        self.assertEqual(r["orphan_events","exhibit_duration",""],(1,None))
    def test_retention_requires_both_day_markers(self):
        a=self.register(t=END-1000)
        self.put(a,END+1,"enter")
        self.archive(START);self.sweep(END+DAY)
        self.assertEqual(self.db.execute("SELECT count(*) FROM visitor_events").fetchone()[0],1)
        self.archive(END);self.sweep(END+DAY)
        self.assertEqual(self.db.execute("SELECT count(*) FROM visitor_events").fetchone()[0],0)
    def test_all_link_sources_and_duplicate(self):
        a=self.register();k,s,p=a;x="exhibit-04";v=uid();d=uid()
        self.put(a,START+11,"exhibit_view",exhibit_id=x,view_id=v,origin="selected")
        self.put(a,START+12,"detail_open",exhibit_id=x,view_id=v,detail_id=d)
        click=event(k,s,START+13,"link_click",p,exhibit_id=x,view_id=v,detail_id=d,section_id="exhibit-04-recommended-articles",link_id="shumai-bento",source="inline")
        ingest(self.db,click,click)
        self.put(a,START+14,"link_click",link_id="common-note",source="common",exhibit_id=x)
        y="exhibit-03";v2=uid();d2=uid()
        self.put(a,START+15,"exhibit_view",exhibit_id=y,view_id=v2,origin="selected")
        self.put(a,START+16,"detail_open",exhibit_id=y,view_id=v2,detail_id=d2)
        self.put(a,START+17,"link_click",exhibit_id=y,view_id=v2,detail_id=d2,section_id="exhibit-03-related-links",link_id="marathon-8byte",source="related")
        r=self.report()
        for link,source in (("shumai-bento","inline"),("common-note","common"),("marathon-8byte","related")):
            self.assertEqual(r["link_clicks",link,source],(1,None))
            self.assertEqual(r["link_sessions",link,source],(1,None))
    def test_retention_archive_guard_and_counter(self):
        a=self.register();self.put(a,START+11,"enter")
        self.sweep(END);self.assertEqual(self.db.execute("SELECT count(*) FROM visitor_events").fetchone()[0],1)
        self.assertEqual(self.db.execute("SELECT count(*) FROM visitors").fetchone()[0],1)
        with self.assertRaises(sqlite3.IntegrityError):self.archive(now=CUTOFF-1)
        self.archive();self.sweep(END)
        for table in ("visitor_events","sessions","visitors","session_open_receipts"):
            self.assertEqual(self.db.execute("SELECT count(*) FROM "+table).fetchone()[0],0,table)
        self.assertEqual(self.db.execute("SELECT total_registrations FROM visitor_counter").fetchone()[0],1)
        self.assertEqual(self.db.execute("SELECT value FROM daily_metrics WHERE metric='sessions'").fetchone()[0],1)
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(),[])
        self.sweep(END)
    def test_archive_failure_rolls_back_marker(self):
        with self.assertRaises(sqlite3.Error):
            with self.db:
                self.db.execute(OPS["finalizeMarker"],(START,CUTOFF,CUTOFF,"a"*64))
                self.db.execute(OPS["archiveInsertPrefix"]+SQL,(START,END,CUTOFF,"{invalid"))
        self.assertEqual(self.db.execute("SELECT count(*) FROM daily_metric_days").fetchone()[0],0)
    def test_explicit_deletion_preserves_counter_and_archive(self):
        a=self.register();self.put(a,START+11,"enter");self.archive()
        with self.db:self.db.execute("DELETE FROM visitors WHERE visitor_key=?",(a[0],))
        self.assertEqual(self.db.execute("SELECT count(*) FROM visitor_events").fetchone()[0],0)
        self.assertEqual(self.db.execute("SELECT total_registrations FROM visitor_counter").fetchone()[0],1)
        self.assertEqual(self.db.execute("SELECT value FROM daily_metrics WHERE metric='sessions'").fetchone()[0],1)
if __name__=="__main__":unittest.main()
