"""Synthetic capacity sample: no production data or cloud writes."""
import json,sqlite3,tempfile,time
from pathlib import Path
from test_physical_model import ROOT,create,session,event,ingest,uid,hash_id
from test_analytics import DDL,SQL,REG,OPS,START,DAY
with tempfile.TemporaryDirectory() as td:
    path=Path(td)/"capacity.sqlite"
    db=sqlite3.connect(path);create(db)
    samples=[]
    for n in range(5000):
        key=hash_id(uid());now=START+(n//50)*DAY+(n%50)*60000+1000
        sid,_=session(db,key,uid(),now);p=uid()
        batch=[event(key,sid,now,"enter",p)]
        for i in range(4):
            ex=["exhibit-03","exhibit-04","exhibit-05","exhibit-07"][i]
            view=uid();detail=uid();sec=["exhibit-03-running-record","exhibit-04-recommended-articles","exhibit-05-aloha-shirt","exhibit-07-favorites"][i]
            ctx=dict(exhibit_id=ex,view_id=view)
            batch.extend([event(key,sid,now+1,"exhibit_view",p,**ctx,origin="selected"),event(key,sid,now+2,"detail_open",p,**ctx,detail_id=detail),event(key,sid,now+3,"section_open",p,**ctx,detail_id=detail,section_id=sec),event(key,sid,now+4,"exhibit_duration",p,**ctx,duration=18000,capped=0)])
        batch.extend(event(key,sid,now+5,"link_click",p,link_id="common-note",source="common") for _ in range(3))
        assert len(batch)==20
        assert all(len(x)==1 for x in ingest(db,*batch))
        # One semantic retry alias per session, retained until raw event expiry.
        alias=list(batch[0]);alias[0]=uid();assert ingest(db,alias)==[[]]
        # receipts are bounded by time, not retained for a year.
        if n%100==0:
            with db:db.execute("DELETE FROM session_open_receipts WHERE received_at_ms<?",(now-300000,))
        if n+1 in (2000,5000):
            db.commit()
            page_size=db.execute("PRAGMA page_size").fetchone()[0]
            page_count=db.execute("PRAGMA page_count").fetchone()[0]
            samples.append({"sessions":n+1,"events":(n+1)*20,"bytes":page_size*page_count})
    sizes=db.execute("SELECT name,sum(pgsize) FROM dbstat GROUP BY name ORDER BY sum(pgsize) DESC").fetchall()
    slope=(samples[1]["bytes"]-samples[0]["bytes"])/3000
    print("CAPACITY "+json.dumps({"samples":samples,"bytesPerAdditionalSession":round(slope),"projected100PerDay365Bytes":round(slope*36500),"projected500PerDay365Bytes":round(slope*182500),"dbstat":sizes}))
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    # Execute the real report on seven active days, then reuse those aggregate
    # row shapes for the remaining 358 days (capacity only, not a SQL correctness test).
    # All 365 days use nonempty metric values, rather than assuming empty days.
    db.executescript(DDL)
    before_ops=db.execute('PRAGMA page_count').fetchone()[0]
    for migration in ('0003_operational_state.sql','0004_scheduler_state.sql'):
        db.executescript((ROOT/'migrations'/migration).read_text())
    # Reserve the schema-bounded maximum state sizes (conservative capacity only).
    with db:
        db.execute('UPDATE telemetry_operational_state SET state_json=?', (json.dumps('x'*16382),))
        db.execute('INSERT INTO telemetry_scheduler_state VALUES(1,0,0,?)',(json.dumps('x'*4094),))
    ops_bytes=(db.execute('PRAGMA page_count').fetchone()[0]-before_ops)*page_size
    base_pages=db.execute("PRAGMA page_count").fetchone()[0]
    for i in range(7):
        start=START+i*DAY
        with db:
            db.execute(OPS["finalizeMarker"],(start,start+3*DAY,start+3*DAY,"a"*64))
            db.execute(OPS["archiveInsertPrefix"]+SQL,(start,start+DAY,start+3*DAY,REG))
    for i in range(7,365):
        start=START+i*DAY
        representative=START+(i%7)*DAY
        with db:
            db.execute(OPS["finalizeMarker"],(start,start+3*DAY,start+3*DAY,"a"*64))
            db.execute("INSERT INTO daily_metrics SELECT ?,metric,dimension_id,subdimension_id,value,denominator FROM daily_metrics WHERE day_start_ms=?",(start,representative))
    archive_bytes=(db.execute("PRAGMA page_count").fetchone()[0]-base_pages)*page_size
    archive_rows=db.execute("SELECT count(*) FROM daily_metrics").fetchone()[0]
    print("CAPACITY_ARCHIVE "+json.dumps({"days":365,"rows":archive_rows,"additionalBytes":archive_bytes,"projected50PerDay365RawBytes":round(slope*18250),"projected50WithArchiveBytes":round(slope*18250)+archive_bytes,"note":"7 actual active-day reports at 50 sessions/day, copied aggregate shapes for remaining 358 days; one alias/session included"}))
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    def timed_report(days):
        args=(START,START+days*DAY,START+(days+2)*DAY,REG)
        times=[]
        for _ in range(3):
            t=time.perf_counter();rows=db.execute(SQL,args).fetchall();times.append(round((time.perf_counter()-t)*1000,2))
        assert next(r[4] for r in rows if r[1]=='sessions')==50*days
        return {'days':days,'sessions':50*days,'metricRows':len(rows),'wallMs':times,'planSteps':len(db.execute('EXPLAIN QUERY PLAN '+SQL,args).fetchall())}
    raw=round(slope*18250)
    total=raw+archive_bytes+ops_bytes
    print('SET07_CAPACITY '+json.dumps({'samples':samples,'aliases':5000,'bytesPerAdditionalSession':round(slope),'raw50PerDay365Bytes':raw,'archiveBytes':archive_bytes,'operationalBytesUpperShape':ops_bytes,'projectedBytes':total,'marginTo250MB':250000000-total,'reports':[timed_report(1),timed_report(31)]}))
    assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    db.close()
