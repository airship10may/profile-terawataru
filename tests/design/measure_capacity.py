"""Synthetic capacity sample: no production data or cloud writes."""
import json,sqlite3,tempfile
from pathlib import Path
from test_physical_model import create,session,event,ingest,uid,hash_id
with tempfile.TemporaryDirectory() as td:
    path=Path(td)/"capacity.sqlite"
    db=sqlite3.connect(path);create(db)
    samples=[]
    for n in range(5000):
        key=hash_id(uid());now=10000000+n*60000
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
    db.close()
