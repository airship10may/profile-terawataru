"""Test the candidate DDL and exact prepared SQL on local SQLite."""
import hashlib,json,re,sqlite3,tempfile,unittest,uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
DDL=(ROOT/"migrations/0001_telemetry.sql").read_text()
SESSION=json.loads((ROOT/"docs/design/session-batch.json").read_text())
EVENT=(ROOT/"docs/design/event-insert.sql").read_text()
def uid():return str(uuid.uuid4())
def hash_id(v):return hashlib.sha256(v.encode()).hexdigest()
def bind(sql,args):return args[:max(map(int,re.findall(r"\?(\d+)",sql)),default=0)]
def create(db):db.execute("PRAGMA foreign_keys=ON");db.executescript(DDL)
def session_response(db,key,rid,now,candidate=None,dg=None):
    args=[key,rid,now,candidate or uid(),dg or hash_id(key+rid)]
    with db:
        for s in SESSION:cur=db.execute(s,bind(s,args))
        return cur.fetchone()
def session(db,key,rid,now,candidate=None,dg=None):
    # Historical analytics/capacity tests consume only the first two fields.
    return session_response(db,key,rid,now,candidate,dg)[:2]
def event(key,sid,now,kind="enter",page=None,**kw):
    d={"event_id":uid(),"page_id":page or uid(),"release_id":"a"*40,"exhibit_id":None,"view_id":None,"detail_id":None,"section_id":None,"link_id":None,"source":None,"origin":None,"duration":None,"capped":None,**kw}
    dg=hash_id(json.dumps([sid,kind]+[v for k,v in d.items() if k!="event_id"],sort_keys=True))
    return [d["event_id"],key,sid,kind,now,d["release_id"],d["page_id"],d["exhibit_id"],d["view_id"],d["detail_id"],d["section_id"],d["link_id"],d["source"],d["origin"],d["duration"],d["capped"],dg]
def ingest(db,*events):
    with db:return [db.execute(EVENT,e).fetchall() for e in events]

class Physical(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:");self.addCleanup(self.db.close);create(self.db)
        self.key=hash_id(uid());self.now=10000000
        self.rid=uid();self.sid,self.total=session(self.db,self.key,self.rid,self.now)
    def rows(self,table):return self.db.execute("SELECT count(*) FROM "+table).fetchone()[0]
    def test_session_replay_and_boundary(self):
        self.assertEqual(session(self.db,self.key,self.rid,self.now+1),(self.sid,1))
        self.assertEqual(self.db.execute("SELECT last_activity_at_ms FROM sessions").fetchone()[0],self.now)
        self.assertEqual(session(self.db,self.key,uid(),self.now+1799999),(self.sid,1))
        self.assertNotEqual(session(self.db,self.key,uid(),self.now+3599999)[0],self.sid)
        self.assertEqual(self.rows("sessions"),2)
        self.assertEqual(self.db.execute("SELECT visit_kind FROM sessions ORDER BY started_at_ms").fetchall(),[("first",),("returning",)])
    def test_candidate_collision_cannot_switch_active_pointer(self):
        old=self.sid
        active=session(self.db,self.key,uid(),self.now+1800000)[0]
        self.assertNotEqual(old,active)
        with self.assertRaisesRegex(sqlite3.IntegrityError,"SESSION_CANDIDATE_COLLISION"):
            session(self.db,self.key,uid(),self.now+1800001,candidate=old)
        self.assertEqual(self.db.execute("SELECT current_session_id FROM visitors").fetchone()[0],active)
    def test_receipt_stable_response(self):
        self.assertEqual(session_response(self.db,self.key,self.rid,self.now+1),(self.sid,1,1))
        self.assertEqual(session_response(self.db,self.key,uid(),self.now+2),(self.sid,1,0))
        other=hash_id(uid());other_rid=uid()
        other_sid,total,new=session_response(self.db,other,other_rid,self.now+3)
        self.assertEqual((total,new),(2,1))
        self.assertEqual(session_response(self.db,self.key,self.rid,self.now+4),(self.sid,1,1))
        self.assertEqual(session_response(self.db,other,other_rid,self.now+5),(other_sid,2,1))
        self.assertEqual(session_response(self.db,self.key,uid(),self.now+6),(self.sid,2,0))
        sid,total,new=session_response(self.db,self.key,uid(),self.now+1800006)
        self.assertNotEqual(sid,self.sid);self.assertEqual((total,new),(2,0))
    def test_retained_first_id_collision_after_session_delete(self):
        with self.db:self.db.execute("DELETE FROM sessions WHERE session_id=?",(self.sid,))
        for key in (self.key,hash_id(uid())):
            with self.assertRaisesRegex(sqlite3.IntegrityError,"SESSION_CANDIDATE_COLLISION"):
                session_response(self.db,key,uid(),self.now+1,candidate=self.sid)
        self.assertEqual(self.rows("sessions"),0)
        self.assertEqual(self.rows("visitors"),1)
        self.assertEqual(self.db.execute("SELECT total_registrations FROM visitor_counter").fetchone()[0],1)
    def test_counter_overflow_rolls_back(self):
        with self.db:self.db.execute("UPDATE visitor_counter SET total_registrations=9007199254740991")
        with self.assertRaises(sqlite3.IntegrityError):
            session_response(self.db,hash_id(uid()),uid(),self.now+1)
        self.assertEqual(self.rows("visitors"),1);self.assertEqual(self.rows("sessions"),1)
        self.assertEqual(self.rows("session_open_receipts"),1)
        self.assertEqual(self.db.execute("SELECT total_registrations FROM visitor_counter").fetchone()[0],9007199254740991)
    def test_live_session_candidate_collision_other_visitor(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError,"SESSION_CANDIDATE_COLLISION"):
            session_response(self.db,hash_id(uid()),uid(),self.now+1,candidate=self.sid)
        self.assertEqual(self.rows("visitors"),1)
    def test_receipt_conflict(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError,"RECEIPT_CONFLICT"):session(self.db,hash_id(uid()),self.rid,self.now)
        self.assertEqual(self.rows("visitors"),1)
        with self.assertRaisesRegex(sqlite3.IntegrityError,"RECEIPT_CONFLICT"):session(self.db,self.key,self.rid,self.now,dg="b"*64)
    def test_counter_missing_existing_and_retry_is_atomic(self):
        with self.db:self.db.execute("DELETE FROM visitor_counter")
        for r in (self.rid,uid()):
            with self.assertRaisesRegex(sqlite3.IntegrityError,"COUNTER_MISSING"):session(self.db,self.key,r,self.now+100)
        self.assertEqual(self.rows("session_open_receipts"),1)
        self.assertEqual(self.rows("sessions"),1)
        self.assertEqual(self.db.execute("SELECT last_activity_at_ms FROM sessions").fetchone()[0],self.now)
        self.assertEqual(self.db.execute("SELECT last_seen_at_ms FROM visitors").fetchone()[0],self.now)
    def test_parent_release_mismatch(self):
        v,p,d=uid(),uid(),uid()
        ctx=dict(exhibit_id="exhibit-01",view_id=v)
        ingest(self.db,event(self.key,self.sid,self.now,"exhibit_view",p,**ctx,origin="auto"))
        with self.assertRaisesRegex(sqlite3.IntegrityError,"VIEW_CONTEXT_CONFLICT"):
            ingest(self.db,event(self.key,self.sid,self.now,"detail_open",p,**ctx,detail_id=d,release_id="b"*40))
        ingest(self.db,event(self.key,self.sid,self.now,"detail_open",p,**ctx,detail_id=d))
        self.assertEqual(self.rows("visitor_events"),2)
    def test_event_exact_semantic_alias(self):
        a=event(self.key,self.sid,self.now+1);b=a.copy();b[0]=uid()
        self.assertEqual(ingest(self.db,a,a,b,b),[[(a[0],)],[],[],[]])
        self.assertEqual((self.rows("visitor_events"),self.rows("event_aliases")),(1,1))
        b[16]="f"*64
        with self.assertRaisesRegex(sqlite3.IntegrityError,"EVENT_CONFLICT"):ingest(self.db,b)
    def test_atomic_conflict(self):
        a=event(self.key,self.sid,self.now+1);b=a.copy();b[16]="b"*64
        with self.assertRaisesRegex(sqlite3.IntegrityError,"EVENT_CONFLICT"):ingest(self.db,a,b)
        self.assertEqual(self.rows("visitor_events"),0)
        self.assertEqual(self.db.execute("SELECT last_activity_at_ms FROM sessions").fetchone()[0],self.now)
    def test_semantic_conflict(self):
        a=event(self.key,self.sid,self.now+1);b=a.copy();b[0]=uid();b[16]="b"*64
        ingest(self.db,a)
        with self.assertRaisesRegex(sqlite3.IntegrityError,"SEMANTIC_CONFLICT"):ingest(self.db,b)
    def test_wrong_owner_and_expired(self):
        for a in [event(hash_id(uid()),self.sid,self.now+1),event(self.key,self.sid,self.now+1800000)]:
            with self.assertRaisesRegex(sqlite3.IntegrityError,"SESSION_INVALID"):ingest(self.db,a)
    def test_duration_grace_and_no_activity(self):
        a=event(self.key,self.sid,self.now+1920000,"exhibit_duration",exhibit_id="exhibit-01",view_id=uid(),duration=0,capped=0)
        self.assertEqual(len(ingest(self.db,a)[0]),1)
        self.assertEqual(self.db.execute("SELECT last_activity_at_ms FROM sessions").fetchone()[0],self.now)
        a[0]=uid();a[4]+=1
        with self.assertRaisesRegex(sqlite3.IntegrityError,"SESSION_INVALID"):ingest(self.db,a)
    def test_shape_check(self):
        with self.assertRaises(sqlite3.IntegrityError):ingest(self.db,event(self.key,self.sid,self.now,"enter",exhibit_id="exhibit-01"))
    def test_context(self):
        view=uid();page=uid()
        ingest(self.db,event(self.key,self.sid,self.now,"exhibit_view",page,exhibit_id="exhibit-01",view_id=view,origin="auto"))
        with self.assertRaisesRegex(sqlite3.IntegrityError,"VIEW_CONTEXT_CONFLICT"):ingest(self.db,event(self.key,self.sid,self.now,"detail_open",page,exhibit_id="exhibit-02",view_id=view,detail_id=uid()))
    def test_cascade_keeps_total(self):
        a=event(self.key,self.sid,self.now);b=a.copy();b[0]=uid();ingest(self.db,a,b)
        with self.db:self.db.execute("DELETE FROM visitors WHERE visitor_key=?",(self.key,))
        for t in ["visitors","sessions","session_open_receipts","visitor_events","event_aliases"]:self.assertEqual(self.rows(t),0)
        self.assertEqual(self.db.execute("SELECT total_registrations FROM visitor_counter").fetchone()[0],1)
    def test_index_plan(self):
        for sql in ["SELECT * FROM visitor_events WHERE session_id=?","SELECT * FROM visitor_events WHERE received_at_ms>=?","SELECT * FROM visitor_events WHERE session_id=? AND semantic_key=?","SELECT * FROM visitors WHERE last_seen_at_ms<?"]:
            args=("x","x") if sql.count("?")==2 else ("x",)
            plan=str(self.db.execute("EXPLAIN QUERY PLAN "+sql,args).fetchall())
            self.assertIn("SEARCH",plan)
    def test_pointer_clears(self):
        with self.db:self.db.execute("DELETE FROM sessions WHERE session_id=?",(self.sid,))
        self.assertIsNone(self.db.execute("SELECT current_session_id FROM visitors").fetchone()[0])
        sid,total=session(self.db,self.key,uid(),self.now+1)
        self.assertNotEqual(sid,self.sid);self.assertEqual(total,1)
        self.assertEqual(self.db.execute("SELECT visit_kind FROM sessions").fetchone()[0],"returning")
if __name__=="__main__":unittest.main()
