"""Read-only production handoff guard. Never deploys or handles Cloudflare tokens."""
import argparse
import hashlib
import json
import re
import stat
import subprocess
import zipfile
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath

REPO = "airship10may/profile-terawataru"
TARGET = "atelier-production"
LOCK = "94fb2a0ef3667ec5c28f413480a858f052824d4ca6add1bc765155aafa872be1"
MAX_BYTES = 25 * 1024 * 1024
ROOT = ".cloudflare/output/v1/"
HEX40 = re.compile(r"[a-f0-9]{40}")
HEX64 = re.compile(r"[a-f0-9]{64}")
ASSET = re.compile(r"workers/default/assets/(?:index\.html|assets/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp|svg|js|css))")
FIXED = {"config.json", "workers/default/worker.config.json",
         "workers/default/bundle/index.js", "workers/default/bundle/index.js.map",
         "workers/default/assets/_headers"}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def digest(b):
    return hashlib.sha256(b).hexdigest()

def utc(s):
    t = datetime.fromisoformat(s.replace("Z", "+00:00"))
    require(t.tzinfo is not None, "timezone required")
    return t.astimezone(timezone.utc)

def verify_archive(path, approval, lock_bytes):
    require(path.stat().st_size <= MAX_BYTES, "ZIP too large")
    require(digest(path.read_bytes()) == approval["zipSha256"], "ZIP digest mismatch")
    require(digest(lock_bytes) == LOCK == approval["lockSha256"], "lock mismatch")
    with zipfile.ZipFile(path) as z:
        info = z.infolist()
        require(0 < len(info) <= 1000, "invalid ZIP inventory")
        require(sum(i.file_size for i in info) <= MAX_BYTES, "expanded size limit")
        names = set()
        for i in info:
            p = PurePosixPath(i.filename)
            require(not i.is_dir() and not p.is_absolute() and
                    all(x not in ("", ".", "..") for x in i.filename.split("/")) and
                    "\\" not in i.filename and ":" not in i.filename and
                    not i.flag_bits & 1 and
                    stat.S_IFMT(i.external_attr >> 16) in (0, stat.S_IFREG),
                    "unsafe ZIP entry")
            require(i.filename not in names, "duplicate ZIP entry")
            names.add(i.filename)
        require("manifest.json" in names, "manifest missing")
        mb = z.read("manifest.json")
        require(digest(mb) == approval["manifestSha256"], "manifest digest mismatch")
        m = json.loads(mb)
        require(m["schema"] == 1 and m["mode"] == "prod" and m["worker"] == TARGET, "wrong environment")
        require(m["sourceCommit"] == m["packagingCommit"] == approval["mainSha"], "not same approved main source")
        require(m["sourceRun"] == approval["sourceRun"] and m["sourceArtifact"] == approval["sourceArtifact"], "source provenance mismatch")
        require(m["lockSha256"] == LOCK and m["cli"] == "1.0.0-rc.7" and m["plugin"] == "2.0.0-rc.3" and
                m["vite"] == "8.4.1" and m["node"] == "v22.23.5", "toolchain mismatch")
        entries = m["files"]
        rel = {f["path"] for f in entries}
        require(len(rel) == len(entries) and FIXED <= rel and
                all(p in FIXED or ASSET.fullmatch(p) for p in rel), "unexpected build files")
        require("workers/default/assets/index.html" in rel, "missing index")
        require(names == {"manifest.json"} | {ROOT + p for p in rel}, "ZIP inventory mismatch")
        for f in entries:
            b = z.read(ROOT + f["path"])
            require(len(b) == f["bytes"] and digest(b) == f["sha256"], "file digest mismatch")
        cfg = json.loads(z.read(ROOT+"config.json"))
        require(cfg == {"producer":{"name":"@cloudflare/vite-plugin","version":"2.0.0-rc.3"},
                        "buildContext":{"isPreview":False,"mode":"prod"}}, "wrong build context")
        worker = json.loads(z.read(ROOT+"workers/default/worker.config.json"))
        require(worker == {"name":TARGET,"compatibilityDate":"2026-11-26",
                           "assets":{"notFoundHandling":"none","runWorkerFirst":["/api/*"]},
                           "workersDev":False,"previewUrls":False,
                           "manifest":{"type":"partial","mainModule":"index.js","modules":{}}},
                "wrong worker config or unexpected bindings")
        require(z.read(ROOT+"workers/default/assets/_headers") == b"/*\n  X-Content-Type-Options: nosniff\n", "wrong production headers")
        return m

def verify_approval(a, now):
    require(set(a) == {"schema","repository","target","purpose","mainSha","qaRun","sourceRun","sourceArtifact",
                       "packageRun","packageArtifact","zipSha256","manifestSha256","lockSha256","approvedAt","expiresAt"},
            "approval schema mismatch")
    require(a["schema"] == 1 and a["repository"] == REPO and a["target"] == TARGET and
            a["purpose"] == "production-static-only", "wrong approval purpose")
    require(isinstance(a["mainSha"],str) and HEX40.fullmatch(a["mainSha"]), "invalid main SHA")
    for k in ("zipSha256","manifestSha256","lockSha256"):
        require(isinstance(a[k],str) and HEX64.fullmatch(a[k]), "invalid digest")
    for k in ("qaRun","sourceRun","sourceArtifact","packageRun","packageArtifact"):
        require(type(a[k]) is int and a[k] > 0, "invalid run/artifact ID")
    approved, expires = utc(a["approvedAt"]), utc(a["expiresAt"])
    require(approved <= now < expires and (expires-approved).total_seconds() <= 86400,
            "approval expired, future-dated or exceeds 24 hours")

def verify_live(a, get, now):
    require(get("git/ref/heads/main")["object"]["sha"] == a["mainSha"], "main moved")
    for key, workflow in (("qaRun","ci.yml"),("sourceRun","cloudflare-static.yml"),("packageRun","cloudflare-prebuilt.yml")):
        run = get("actions/runs/"+str(a[key]))
        require(run["id"] == a[key] and run["head_sha"] == a["mainSha"] and run["head_branch"] == "main" and
                run["status"] == "completed" and run["conclusion"] == "success" and
                run["repository"]["full_name"] == REPO and run["path"].split("@")[0] == ".github/workflows/"+workflow,
                "CI provenance or success mismatch")
        require(utc(run["updated_at"]) <= utc(a["approvedAt"]), "CI completed after approval")
    for key, run_key, name in (("sourceArtifact","sourceRun","cloudflare-static-candidate"),
                                ("packageArtifact","packageRun","atelier-prebuilt-production-unpublished")):
        artifact = get("actions/artifacts/"+str(a[key]))
        require(artifact["id"] == a[key] and artifact["name"] == name and
                artifact["workflow_run"]["id"] == a[run_key] and not artifact["expired"] and
                utc(artifact["expires_at"]) > now, "artifact expired or provenance mismatch")
        require(utc(artifact["created_at"]) <= utc(a["approvedAt"]), "artifact created after approval")
        if key == "packageArtifact":
            require(artifact["digest"] == "sha256:"+a["zipSha256"], "GitHub ZIP digest mismatch")
    require(get("git/ref/heads/main")["object"]["sha"] == a["mainSha"], "main moved during verification")

def gh_get(path):
    result = subprocess.run(["gh","api",f"repos/{REPO}/{path}"], check=True, capture_output=True, text=True, timeout=30)
    return json.loads(result.stdout)

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--archive",required=True,type=Path)
    p.add_argument("--approval",required=True,type=Path)
    p.add_argument("--lockfile",required=True,type=Path)
    args = p.parse_args()
    now = datetime.now(timezone.utc)
    a = json.loads(args.approval.read_text(encoding="utf-8"))
    verify_approval(a, now)
    verify_archive(args.archive, a, args.lockfile.read_bytes())
    verify_live(a, gh_get, now)
    print("STATIC-ONLY HANDOFF CHECK PASS; not permission to deploy. Recheck main and approval immediately before owner execution.")
if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("BLOCKED:", type(e).__name__, str(e) if isinstance(e, ValueError) else "verification failed")
        raise SystemExit(1)
