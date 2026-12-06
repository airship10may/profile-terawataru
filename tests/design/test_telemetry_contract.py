"""SET05-2 reference tests. Not the production HTTP handler or D1 implementation."""
import concurrent.futures
import hashlib
import json
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
C=json.loads((ROOT/"docs/design/telemetry-contract.json").read_text())
R=json.loads((ROOT/"docs/design/telemetry-registry.json").read_text())
PUBLIC=json.loads((ROOT/"src/content/public-site.json").read_text())
LIMIT=C["limits"]
EXHIBITS={e["id"]:e for e in R["exhibits"]}
def uid(): return str(uuid.uuid4())
def require(ok):
    if not ok: raise ValueError("contract rejection")
def valid_uuid(s):
    return isinstance(s,str) and bool(re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}",s))
def shape(value,required,optional=()):
    require(type(value) is dict and set(required)<=value.keys()<=set(required)|set(optional))
def validate_event(e):
    require(type(e) is dict and isinstance(e.get("type"),str) and e["type"] in C["events"])
    rule=C["events"][e["type"]]
    shape(e,C["commonEventFields"]+rule["required"],rule["optional"])
    for field in ("eventId","pageId","viewId","detailId"):
        if field in e: require(valid_uuid(e[field]))
    if "exhibitId" in e: require(isinstance(e["exhibitId"],str) and e["exhibitId"] in EXHIBITS)
    ex=EXHIBITS.get(e.get("exhibitId"))
    if "displayOrigin" in e: require(e["displayOrigin"] in C["displayOrigins"])
    if "durationMs" in e:
        require(type(e["durationMs"]) is int and 0<=e["durationMs"]<=LIMIT["durationMaxMs"])
        require(type(e["capped"]) is bool and e["capped"]==(e["durationMs"]==LIMIT["durationMaxMs"]))
    if e["type"]=="section_open": require(e["sectionId"] in [s["id"] for s in ex["sections"]])
    if e["type"]=="link_click":
        require(e["source"] in C["linkSources"])
        if e["source"]=="common":
            require(not ({"viewId","detailId","sectionId"} & e.keys()))
            require(e["linkId"] in [l["id"] for l in R["common"]])
        else:
            require(ex is not None and {"viewId","detailId"} <= e.keys())
            matches=[l for l in ex["links"] if l["id"]==e["linkId"] and l["source"]==e["source"]]
            require(len(matches)==1)
            expected=(ex["id"]+"-related-links") if e["source"]=="related" else matches[0].get("sectionId")
            require((e.get("sectionId")==expected) and (expected is not None or "sectionId" not in e))
def validate_events(body):
    require(len(body)<=LIMIT["bodyBytes"])
    def unique(pairs):
        d={}
        for k,v in pairs:
            require(k not in d);d[k]=v
        return d
    x=json.loads(body.decode("utf-8"),object_pairs_hook=unique,parse_constant=lambda _:require(False))
    shape(x,["visitorId","sessionId","releaseId","events"])
    require(valid_uuid(x["visitorId"]) and valid_uuid(x["sessionId"]))
    require(isinstance(x["releaseId"],str) and bool(re.fullmatch("[a-f0-9]{40}",x["releaseId"])))
    require(type(x["events"]) is list and 1<=len(x["events"])<=LIMIT["batchEvents"])
    for e in x["events"]: validate_event(e)
def event(kind,**kwargs): return {"eventId":uid(),"pageId":uid(),"type":kind,**kwargs}
def inline_labels(blocks):
    return [i["text"] for b in blocks for line in (b["items"] if b["kind"]=="list" else [b.get("content",[])]) for i in line if isinstance(i,dict) and i.get("kind")=="link"]

class Contract(unittest.TestCase):
    def test_registry_exact_coverage(self):
        self.assertEqual(R["contentSha256"],PUBLIC["approval"]["contentSha256"])
        c=PUBLIC["content"]
        self.assertEqual(set(EXHIBITS),{e["id"] for e in c["exhibits"]})
        self.assertEqual(len(EXHIBITS),7)
        self.assertCountEqual([l["label"] for l in R["common"]],[l["label"] for l in c["links"]])
        sections=[];links=[l["id"] for l in R["common"]]
        for e in c["exhibits"]:
            reg=EXHIBITS[e["id"]]
            self.assertCountEqual([s["title"] for s in reg["sections"] if s["kind"]=="section"],[s["title"] for s in e.get("sections",[])])
            self.assertEqual(sum(s["kind"]=="related" for s in reg["sections"]),int(bool(e.get("links"))))
            self.assertCountEqual([l["label"] for l in reg["links"] if l["source"]=="related"],[l["label"] for l in e.get("links",[])])
            self.assertCountEqual([l["label"] for l in reg["links"] if l["source"]=="inline" and "sectionId" not in l],inline_labels(e["body"]))
            for sec in e.get("sections",[]):
                sid=next(s["id"] for s in reg["sections"] if s.get("title")==sec["title"])
                self.assertCountEqual([l["label"] for l in reg["links"] if l.get("sectionId")==sid],inline_labels(sec["body"]))
            sections.extend(s["id"] for s in reg["sections"]);links.extend(l["id"] for l in reg["links"])
        self.assertEqual(len(sections),len(set(sections)));self.assertEqual(len(sections),13)
        self.assertEqual(len(links),len(set(links)));self.assertEqual(len(links),12)
    def test_all_event_shapes(self):
        x={"exhibitId":"exhibit-03","viewId":uid()}
        for e in [event("enter"),event("exhibit_view",**x,displayOrigin="auto"),event("exhibit_view",**x,displayOrigin="resume"),event("detail_open",**x,detailId=uid()),event("section_open",**x,detailId=uid(),sectionId="exhibit-03-running-record"),event("link_click",linkId="common-note",source="common"),event("link_click",**x,detailId=uid(),sectionId="exhibit-03-related-links",linkId="marathon-8byte",source="related"),event("link_click",exhibitId="exhibit-04",viewId=uid(),detailId=uid(),sectionId="exhibit-04-recommended-articles",linkId="shumai-bento",source="inline"),event("exhibit_duration",**x,durationMs=0,capped=False),event("exhibit_duration",**x,durationMs=1800000,capped=True)]: validate_event(e)
    def test_reject_shapes(self):
        for e in [event("visit"),event("enter",url="https://example.com"),event("enter",pageId=None),event("exhibit_view",exhibitId="unknown",viewId=uid(),displayOrigin="auto"),event("section_open",exhibitId="exhibit-01",viewId=uid(),detailId=uid(),sectionId="exhibit-02-career"),event("link_click",source="common",linkId="common-note",viewId=uid()),event("link_click",source="related",linkId="marathon-8byte",exhibitId="exhibit-05",viewId=uid(),detailId=uid(),sectionId="exhibit-05-related-links"),event("link_click",source="inline",linkId="shumai-bento",exhibitId="exhibit-04",viewId=uid(),detailId=uid()),event("exhibit_duration",exhibitId="exhibit-01",viewId=uid(),durationMs=True,capped=False),event("exhibit_duration",exhibitId="exhibit-01",viewId=uid(),durationMs=1800001,capped=True),event("exhibit_duration",exhibitId="exhibit-01",viewId=uid(),durationMs=1,capped=True)]:
            with self.subTest(e=e),self.assertRaises(ValueError):validate_event(e)
    def test_envelope_and_size(self):
        b={"visitorId":uid(),"sessionId":uid(),"releaseId":"a"*40,"events":[event("enter") for _ in range(20)]}
        validate_events(json.dumps(b).encode())
        b["events"].append(event("enter"))
        with self.assertRaises(ValueError):validate_events(json.dumps(b).encode())
        with self.assertRaises(ValueError):validate_events(b" "*16385)
        with self.assertRaises(ValueError):validate_events(b'{"visitorId":1,"visitorId":2}')
    def test_release_format(self):
        b={"visitorId":uid(),"sessionId":uid(),"releaseId":"unknown","events":[event("enter")]}
        with self.assertRaises(ValueError):validate_events(json.dumps(b).encode())

# Logical reference: SQLite interactive transaction used only as a proof of invariants.
SCHEMA="""
CREATE TABLE visitors(k TEXT PRIMARY KEY,first_session TEXT NOT NULL,last_seen INTEGER NOT NULL);
CREATE TABLE sessions(id TEXT PRIMARY KEY,k TEXT NOT NULL REFERENCES visitors(k),started INTEGER NOT NULL,last_activity INTEGER NOT NULL,kind TEXT NOT NULL);
CREATE TABLE receipts(id TEXT PRIMARY KEY,k TEXT NOT NULL REFERENCES visitors(k),session TEXT NOT NULL REFERENCES sessions(id),digest TEXT NOT NULL,received INTEGER NOT NULL,total INTEGER NOT NULL,new INTEGER NOT NULL);
CREATE TABLE counter(id INTEGER PRIMARY KEY,total INTEGER NOT NULL);
INSERT INTO counter VALUES(1,0);
CREATE TRIGGER visitor_count AFTER INSERT ON visitors BEGIN UPDATE counter SET total=total+1 WHERE id=1; END;
"""
def open_session(path,k,rid,created,now,release="a"*40):
    require(now-LIMIT["requestAgeMs"]<=created<=now+LIMIT["futureSkewMs"])
    dg=hashlib.sha256(json.dumps([k,created,release]).encode()).hexdigest()
    db=sqlite3.connect(path,timeout=15)
    try:
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("BEGIN IMMEDIATE")
        old=db.execute("SELECT k,session,digest,total,new FROM receipts WHERE id=?",(rid,)).fetchone()
        if old:
            require(old[0]==k and old[2]==dg)
            sid,total,new=old[1],old[3],old[4]
        else:
            v=db.execute("SELECT first_session FROM visitors WHERE k=?",(k,)).fetchone()
            last=db.execute("SELECT id,last_activity FROM sessions WHERE k=? ORDER BY started DESC,rowid DESC LIMIT 1",(k,)).fetchone()
            candidate=uid()
            if not v:
                db.execute("INSERT INTO visitors VALUES(?,?,?)",(k,candidate,now))
            if last and now-last[1]<LIMIT["sessionIdleMs"]:
                sid=last[0];db.execute("UPDATE sessions SET last_activity=max(last_activity,?) WHERE id=?",(now,sid))
            else:
                sid=candidate;db.execute("INSERT INTO sessions VALUES(?,?,?,?,?)",(sid,k,now,now,"returning" if v else "first"))
            db.execute("UPDATE visitors SET last_seen=max(last_seen,?) WHERE k=?",(now,k))
            total=db.execute("SELECT total FROM counter WHERE id=1").fetchone()[0]
            new=not bool(v)
            db.execute("INSERT INTO receipts VALUES(?,?,?,?,?,?,?)",(rid,k,sid,dg,now,total,int(new)))
        db.commit();return sid,total,bool(new)
    except BaseException:
        db.rollback();raise
    finally:db.close()

class SessionModel(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.path=Path(self.tmp.name)/"session.db"
        with sqlite3.connect(self.path) as db:db.executescript(SCHEMA)
        self.k=uid();self.t=10000000
    def query(self,sql):
        with sqlite3.connect(self.path) as db:return db.execute(sql).fetchall()
    def open(self,now,rid=None,created=None,k=None):
        return open_session(self.path,k or self.k,rid or uid(),now if created is None else created,now)
    def test_idle_boundary(self):
        a=self.open(self.t)[0]
        self.assertEqual(self.open(self.t+1799999)[0],a)
        b=self.open(self.t+1799999+1800000)[0]
        self.assertNotEqual(a,b)
        self.assertEqual(self.query("SELECT kind FROM sessions ORDER BY started"),[("first",),("returning",)])
        self.assertEqual(self.query("SELECT total FROM counter"),[(1,)])
    def test_retry_does_not_touch(self):
        r=uid();a=self.open(self.t,r)
        self.assertEqual(self.open(self.t+1000,r,self.t),a)
        self.assertEqual(self.query("SELECT last_activity FROM sessions"),[(self.t,)])
    def test_stale_retry_rejected_after_receipt_cleanup(self):
        r=uid();self.open(self.t,r)
        with sqlite3.connect(self.path) as db:db.execute("DELETE FROM receipts")
        with self.assertRaises(ValueError):self.open(self.t+300001,r,self.t)
        self.assertEqual(self.query("SELECT count(*) FROM sessions"),[(1,)])
    def test_snapshot_survives_other_registration(self):
        r=uid();a=self.open(self.t,r)
        b=self.open(self.t+1,k=uid())
        self.assertEqual(a[1:],(1,True));self.assertEqual(b[1:],(2,True))
        self.assertEqual(self.open(self.t+2,r,self.t),a)
    def test_request_collision(self):
        r=uid();self.open(self.t,r)
        with self.assertRaises(ValueError):self.open(self.t,r,k=uid())
        with self.assertRaises(ValueError):self.open(self.t+1,r)
        self.assertEqual(self.query("SELECT total FROM counter"),[(1,)])
    def test_clock_bounds_and_regression(self):
        a=self.open(self.t)
        self.assertEqual(self.open(self.t-1),(a[0],a[1],False))
        self.assertEqual(self.query("SELECT last_activity FROM sessions"),[(self.t,)])
        with self.assertRaises(ValueError):self.open(self.t,created=self.t+30001)
    def test_concurrent_tabs(self):
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            results=list(pool.map(lambda _:self.open(self.t),range(24)))
        self.assertEqual(len(set(r[0] for r in results)),1)
        self.assertEqual(sum(r[2] for r in results),1)
        self.assertEqual(self.query("SELECT count(*) FROM receipts"),[(24,)])
        self.assertEqual(self.query("SELECT count(*) FROM sessions"),[(1,)])
    def test_concurrent_same_request(self):
        r=uid()
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            results=list(pool.map(lambda _:self.open(self.t,r),range(24)))
        self.assertEqual(len(set(results)),1)
        self.assertEqual(self.query("SELECT count(*) FROM receipts"),[(1,)])
if __name__=="__main__":unittest.main()
