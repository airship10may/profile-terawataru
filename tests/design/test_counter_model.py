"""SQLite proof of counter invariant; does not exercise Cloudflare D1."""
import concurrent.futures
import hashlib
import sqlite3
import tempfile
import unittest
from pathlib import Path

DDL=(Path(__file__).resolve().parents[2]/"docs/design/counter-spike.sql").read_text()
SQL="INSERT INTO visitors(visitor_key,first_seen_at_ms,last_seen_at_ms) VALUES(?,?,?) ON CONFLICT(visitor_key) DO NOTHING"
def key(n): return hashlib.sha256(str(n).encode()).hexdigest()
def register(db,k,t=100):
    with db:
        db.execute(SQL,(k,t,t))
        return db.execute("SELECT total_registrations FROM visitor_counter WHERE id=1").fetchone()[0]

class CounterModel(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path=Path(self.tmp.name)/"design.db"
        self.db=sqlite3.connect(self.path,timeout=15)
        self.addCleanup(self.db.close)
        self.db.executescript(DDL)
    def total(self): return self.db.execute("SELECT total_registrations FROM visitor_counter WHERE id=1").fetchone()[0]
    def rows(self): return self.db.execute("SELECT count(*) FROM visitors").fetchone()[0]
    def test_new_and_duplicate(self):
        self.assertEqual(register(self.db,key(1)),1)
        self.assertEqual(register(self.db,key(1),200),1)
        self.assertEqual(register(self.db,key(2)),2)
        self.assertEqual(self.rows(),2)
    def test_concurrent_same(self):
        def one(_):
            with sqlite3.connect(self.path,timeout=15) as db: return register(db,key(1))
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            self.assertEqual(list(ex.map(one,range(24))),[1]*24)
        self.assertEqual((self.total(),self.rows()),(1,1))
    def test_concurrent_mixed(self):
        def one(n):
            with sqlite3.connect(self.path,timeout=15) as db: return register(db,key(n%6))
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex: list(ex.map(one,range(36)))
        self.assertEqual((self.total(),self.rows()),(6,6))
    def test_delete_and_reregister_proposal(self):
        register(self.db,key(1))
        with self.db: self.db.execute("DELETE FROM visitors WHERE visitor_key=?",(key(1),))
        self.assertEqual((self.total(),self.rows()),(1,0))
        self.assertEqual(register(self.db,key(1)),2)
    def test_missing_counter_rolls_back_insert(self):
        with self.db: self.db.execute("DELETE FROM visitor_counter WHERE id=1")
        with self.assertRaises(sqlite3.IntegrityError): register(self.db,key(1))
        self.assertEqual(self.rows(),0)
    def test_transaction_rollback(self):
        with self.assertRaises(sqlite3.IntegrityError):
            with self.db:
                self.db.execute(SQL,(key(1),100,100))
                self.db.execute(SQL,("invalid",100,100))
        self.assertEqual((self.total(),self.rows()),(0,0))
    def test_invalid_timestamp(self):
        with self.assertRaises(sqlite3.IntegrityError):
            with self.db: self.db.execute(SQL,(key(1),200,100))
        self.assertEqual((self.total(),self.rows()),(0,0))
    def test_counter_overflow_rolls_back(self):
        with self.db: self.db.execute("UPDATE visitor_counter SET total_registrations=9223372036854775807 WHERE id=1")
        with self.assertRaises(sqlite3.IntegrityError): register(self.db,key(1))
        self.assertEqual(self.rows(),0)
if __name__=="__main__": unittest.main()
