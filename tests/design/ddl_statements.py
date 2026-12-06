import sqlite3,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
s=(root/"migrations/0001_telemetry.sql").read_text()
parts=[];buf=""
for line in s.splitlines(keepends=True):
    if not buf and line.lstrip().startswith("--"):continue
    buf+=line
    if sqlite3.complete_statement(buf):
        parts.append(buf.strip());buf=""
assert not buf.strip() or all(not x.strip() or x.lstrip().startswith("--") for x in buf.splitlines())
print(json.dumps(parts))
