"""Synthetic SQLite point-in-time copy only; no Cloudflare Time Travel claim."""
import sqlite3,tempfile,unittest
from pathlib import Path
from test_physical_model import ROOT,create,session,event,ingest,uid,hash_id
from test_analytics import DDL,SQL,REG,OPS,START,DAY
class IsolatedRecovery(unittest.TestCase):
    def test_restore_expiry_aggregate_and_source_isolation(self):
        with tempfile.TemporaryDirectory() as tmp:
            src=sqlite3.connect(Path(tmp)/'source.sqlite')
            restored=sqlite3.connect(Path(tmp)/'isolated.sqlite')
            try:
                create(src);src.executescript(DDL)
                for name in ['0003_operational_state.sql','0004_scheduler_state.sql']:
                    src.executescript((ROOT/'migrations'/name).read_text())
                k=hash_id(uid());s,_=session(src,k,uid(),START+1000)
                e=event(k,s,START+1001);ingest(src,e)
                alias=list(e);alias[0]=uid();ingest(src,alias)
                with src:
                    src.execute(OPS['finalizeMarker'],(START,START+3*DAY,START+3*DAY,hash_id(REG)))
                    src.execute(OPS['archiveInsertPrefix']+SQL,(START,START+DAY,START+3*DAY,REG))
                metrics=src.execute('SELECT * FROM daily_metrics ORDER BY metric,dimension_id,subdimension_id').fetchall()
                src.backup(restored)
                restored.execute('PRAGMA foreign_keys=ON')
                # Source subsequently advances; an older recovery point cannot
                # infer a lost cumulative count from the current raw records.
                key2=hash_id(uid());session(src,key2,uid(),START+4*DAY)
                self.assertEqual(src.execute('SELECT total_registrations FROM visitor_counter').fetchone()[0],2)
                self.assertEqual(restored.execute('SELECT total_registrations FROM visitor_counter').fetchone()[0],1)
                # Restored operational state is stopped. Apply current retention
                # against the isolated copy, with the exact approved SQL.
                state=restored.execute('SELECT state_json FROM telemetry_operational_state').fetchone()[0]
                self.assertIn('NOT_APPROVED',state)
                cutoff=START+DAY
                with restored:
                    for step in OPS['steps']:restored.execute(step['sql'],(cutoff,100))
                for table in ['visitors','sessions','visitor_events','event_aliases','session_open_receipts']:
                    self.assertEqual(restored.execute('SELECT count(*) FROM '+table).fetchone()[0],0,table)
                self.assertEqual(restored.execute('SELECT total_registrations FROM visitor_counter').fetchone()[0],1)
                self.assertEqual(restored.execute('SELECT * FROM daily_metrics ORDER BY metric,dimension_id,subdimension_id').fetchall(),metrics)
                self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0],'ok')
                self.assertEqual(restored.execute('PRAGMA foreign_key_check').fetchall(),[])
                self.assertEqual(src.execute('SELECT count(*) FROM visitors').fetchone()[0],2)
                print('SET07_ISOLATED_RECOVERY_PASS source unchanged / restored expiry / aliases cascade / frozen metrics / counter snapshot')
            finally:src.close();restored.close()
if __name__=='__main__':unittest.main()
