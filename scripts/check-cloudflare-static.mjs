import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {inspectDist} from './dist-manifest.mjs';
import {CLOUDFLARE_SITE_URL} from './static-target.mjs';
const root=process.cwd(),dist=resolve('dist-cloudflare');
const current=inspectDist(root,dist,process.env.GITHUB_SHA??'local');
const baseline=JSON.parse(readFileSync('docs/BASELINE_V1_1_0_MANIFEST.json','utf8'));
const html=readFileSync(join(dist,'index.html'),'utf8');
assert.ok(html.includes('rel="canonical" href="'+CLOUDFLARE_SITE_URL+'"'));
assert.ok(html.includes('property="og:url" content="'+CLOUDFLARE_SITE_URL+'"'));
assert.ok(html.includes(CLOUDFLARE_SITE_URL+'assets/ogp.jpg'));
assert.ok(!html.includes('/profile-terawataru/'));
assert.ok(!html.includes('noindex'));
assert.match(html,/src="\/assets\/index-[^"]+\.js"/);
assert.match(html,/href="\/assets\/index-[^"]+\.css"/);
assert.equal(current.fileCount,baseline.fileCount);
// Explicit no-deploy candidate mode, never a replacement for the frozen v1.1.0 gate.
const approved=process.argv.includes('--v2-guide')?'26b49dbe9dda20b1c21f76fa126c061d47e5edf59b3af767d17a0724fa9b76a0':baseline.contentSha256;
assert.equal(current.contentSha256,approved,'Approved content digest changed');
for(const f of current.files.filter(f=>/\.(jpg|webp)$/.test(f.path))){
  const old=baseline.files.find(x=>x.path===f.path);
  assert.ok(old,'Missing baseline image '+f.path);
  assert.equal(f.sha256,old.sha256,'Baseline image digest changed '+f.path);
  assert.equal(f.bytes,old.bytes,'Baseline image size changed '+f.path);
}
mkdirSync('public-qa',{recursive:true});
writeFileSync('public-qa/cloudflare-static-manifest.json',JSON.stringify(current,null,2)+'\n');
console.log('Cloudflare static artifact inventory, root paths, metadata and approved images PASS');
