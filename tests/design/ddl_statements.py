import sqlite3,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
s="\n".join((root/"migrations"/name).read_text() for name in ("0001_telemetry.sql","0002_daily_metrics.sql"))
parts=[];buf=""
for line in s.splitlines(keepends=True):
    if not buf and line.lstrip().startswith("--"):continue
    buf+=line
    if sqlite3.complete_statement(buf):
        parts.append(buf.strip());buf=""
assert not buf.strip() or all(not x.strip() or x.lstrip().startswith("--") for x in buf.splitlines())
print(json.dumps(parts))
