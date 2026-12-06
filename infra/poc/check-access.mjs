import assert from "node:assert/strict";
const raw = process.env.ATELIER_STAGING_ORIGIN;
if (!raw) {
  console.error("BLOCKED: ATELIER_STAGING_ORIGIN is not configured");
  process.exit(2);
}
let origin;
try {
  const u = new URL(raw);
  assert.equal(u.protocol,"https:");
  assert.match(u.hostname,/^atelier-staging\.[a-z0-9-]+\.workers\.dev$/);
  assert.equal(u.pathname,"/");
  assert.equal(u.search,"");
  assert.equal(u.hash,"");
  assert.equal(u.username,"");
  assert.equal(u.password,"");
  assert.equal(u.port,"");
  origin=u.origin;
} catch {
  console.error("BLOCKED: invalid staging origin");
  process.exit(2);
}
const paths=["/","/probe.svg","/api/health"];
let failed=false;
for(const path of paths){
  try {
    const res=await fetch(origin+path,{redirect:"manual",signal:AbortSignal.timeout(12000),cache:"no-store"});
    const location=res.headers.get("location");
    let accessRedirect=false;
    if(location && [301,302,303,307,308].includes(res.status)){
      const l=new URL(location,origin);
      accessRedirect=l.protocol==="https:" &&
        (l.hostname.endsWith(".cloudflareaccess.com")||l.origin===origin) &&
        l.pathname.startsWith("/cdn-cgi/access/login");
    }
    const body=(await res.text()).slice(0,20000);
    const exposed=/Atelier staging probe|staging-probe|<svg[^>]*xmlns=/i.test(body);
    const accessDeny=[401,403].includes(res.status) && /cloudflare access|access denied|cf-access/i.test(body);
    const pass=!exposed&&(accessRedirect||accessDeny);
    console.log(JSON.stringify({path,status:res.status,accessRedirect,accessDeny,probeExposed:exposed,result:pass?"PASS":"FAIL"}));
    if(!pass) failed=true;
  } catch {
    console.error(JSON.stringify({path,result:"FAIL",reason:"NETWORK_OR_RESPONSE_ERROR"}));
    failed=true;
  }
}
if(failed)process.exitCode=1;
