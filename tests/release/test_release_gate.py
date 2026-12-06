import copy
import hashlib
import importlib.util
import json
import tempfile
import unittest
import zipfile
from datetime import datetime, timezone, timedelta
from pathlib import Path
spec=importlib.util.spec_from_file_location("gate",Path(__file__).resolve().parents[2]/"scripts/release-gate.py")
g=importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)
NOW=datetime(2026,12,6,12,tzinfo=timezone.utc)
SHA="a"*40
LOCK_BYTES=b"synthetic lock only"
g.LOCK=g.digest(LOCK_BYTES)
def stamp(t): return t.isoformat()
class GateTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path=Path(self.tmp.name)/"package.zip"
        self.a={"schema":1,"repository":g.REPO,"target":g.TARGET,"purpose":"production-static-only",
                "mainSha":SHA,"qaRun":1,"sourceRun":2,"sourceArtifact":3,"packageRun":4,"packageArtifact":5,
                "zipSha256":"0"*64,"manifestSha256":"0"*64,"lockSha256":g.LOCK,
                "approvedAt":stamp(NOW-timedelta(minutes=2)),"expiresAt":stamp(NOW+timedelta(hours=1))}
        self.data={
          "config.json":json.dumps({"producer":{"name":"@cloudflare/vite-plugin","version":"2.0.0-rc.3"},"buildContext":{"isPreview":False,"mode":"prod"}}).encode(),
          "workers/default/worker.config.json":json.dumps({"name":g.TARGET,"compatibilityDate":"2026-11-26","assets":{"notFoundHandling":"none","runWorkerFirst":["/api/*"]},"workersDev":False,"previewUrls":False,"manifest":{"type":"partial","mainModule":"index.js","modules":{}}}).encode(),
          "workers/default/bundle/index.js":b"export default {};",
          "workers/default/bundle/index.js.map":b"{}",
          "workers/default/assets/_headers":b"/*\n  X-Content-Type-Options: nosniff\n",
          "workers/default/assets/index.html":b"<html>synthetic</html>"}
        self.m={"schema":1,"mode":"prod","worker":g.TARGET,"sourceCommit":SHA,"packagingCommit":SHA,
                "sourceRun":2,"sourceArtifact":3,"lockSha256":g.LOCK,"cli":"1.0.0-rc.7","plugin":"2.0.0-rc.3","vite":"8.4.1","node":"v22.23.5"}
        self.pack()
        self.e={"git/ref/heads/main":{"object":{"sha":SHA}}}
        for n,w in ((1,"ci.yml"),(2,"cloudflare-static.yml"),(4,"cloudflare-prebuilt.yml")):
            self.e[f"actions/runs/{n}"]={"id":n,"head_sha":SHA,"head_branch":"main","status":"completed","conclusion":"success","repository":{"full_name":g.REPO},"path":".github/workflows/"+w,"updated_at":stamp(NOW-timedelta(minutes=5))}
        for n,r,name in ((3,2,"cloudflare-static-candidate"),(5,4,"atelier-prebuilt-production-unpublished")):
            self.e[f"actions/artifacts/{n}"]={"id":n,"name":name,"workflow_run":{"id":r},"expired":False,"expires_at":stamp(NOW+timedelta(days=1)),"created_at":stamp(NOW-timedelta(minutes=5)),"digest":"sha256:"+self.a["zipSha256"]}
    def pack(self, extra=None, bad_hash=False):
        m={**self.m,"files":[{"path":p,"bytes":len(b),"sha256":g.digest(b)} for p,b in self.data.items()]}
        if bad_hash: m["files"][0]["sha256"]="0"*64
        mb=json.dumps(m).encode()
        with zipfile.ZipFile(self.path,"w") as z:
            z.writestr("manifest.json",mb)
            for p,b in self.data.items(): z.writestr(g.ROOT+p,b)
            if extra: z.writestr(extra,b"bad")
        self.a["zipSha256"]=g.digest(self.path.read_bytes())
        self.a["manifestSha256"]=g.digest(mb)
    def archive(self): return g.verify_archive(self.path,self.a,LOCK_BYTES)
    def live(self): return g.verify_live(self.a,self.e.__getitem__,NOW)
    def test_valid(self): g.verify_approval(self.a,NOW); self.archive(); self.live()
    def test_approval_expired(self):
        self.a["expiresAt"]=stamp(NOW)
        with self.assertRaises(ValueError): g.verify_approval(self.a,NOW)
    def test_wrong_purpose(self):
        self.a["target"]="atelier-staging"
        with self.assertRaises(ValueError): g.verify_approval(self.a,NOW)
    def test_zip_tamper(self):
        self.a["zipSha256"]="0"*64
        with self.assertRaises(ValueError): self.archive()
    def test_manifest_tamper(self):
        self.a["manifestSha256"]="0"*64
        with self.assertRaises(ValueError): self.archive()
    def test_file_tamper(self):
        self.pack(bad_hash=True)
        with self.assertRaises(ValueError): self.archive()
    def test_wrong_source(self):
        self.m["sourceCommit"]="b"*40; self.pack()
        with self.assertRaises(ValueError): self.archive()
    def test_staging(self):
        self.m["mode"]="staging"; self.pack()
        with self.assertRaises(ValueError): self.archive()
    def test_preview(self):
        k="workers/default/worker.config.json"; c=json.loads(self.data[k]); c["previewUrls"]=True; self.data[k]=json.dumps(c).encode(); self.pack()
        with self.assertRaises(ValueError): self.archive()
    def test_binding(self):
        k="workers/default/worker.config.json"; c=json.loads(self.data[k]); c["bindings"]=[{"type":"d1"}]; self.data[k]=json.dumps(c).encode(); self.pack()
        with self.assertRaises(ValueError): self.archive()
    def test_extra(self):
        self.pack(extra="secret.env")
        with self.assertRaises(ValueError): self.archive()
    def test_traversal(self):
        self.pack(extra="../escape")
        with self.assertRaises(ValueError): self.archive()
    def test_main_moved(self):
        self.e["git/ref/heads/main"]["object"]["sha"]="b"*40
        with self.assertRaises(ValueError): self.live()
    def test_ci_failed(self):
        self.e["actions/runs/1"]["conclusion"]="failure"
        with self.assertRaises(ValueError): self.live()
    def test_ci_wrong_branch(self):
        self.e["actions/runs/4"]["head_branch"]="feature/atelier-v2.0.0"
        with self.assertRaises(ValueError): self.live()
    def test_artifact_expired(self):
        self.e["actions/artifacts/5"]["expired"]=True
        with self.assertRaises(ValueError): self.live()
    def test_artifact_wrong_run(self):
        self.e["actions/artifacts/5"]["workflow_run"]["id"]=999
        with self.assertRaises(ValueError): self.live()
    def test_artifact_wrong_digest(self):
        self.e["actions/artifacts/5"]["digest"]="sha256:"+"b"*64
        with self.assertRaises(ValueError): self.live()
    def test_main_changes_during_check(self):
        n=0
        def get(p):
            nonlocal n
            if p=="git/ref/heads/main":
                n+=1
                if n==2: return {"object":{"sha":"b"*40}}
            return self.e[p]
        with self.assertRaises(ValueError): g.verify_live(self.a,get,NOW)
if __name__=="__main__": unittest.main()
