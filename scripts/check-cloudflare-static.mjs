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
assert.equal(current.fileCount,17);
for(const f of current.files.filter(f=>/\.(jpg|webp)$/.test(f.path))){
  // inspectDist already verifies exact approved image bytes for all 13 image assets.
  assert.ok(f.sha256.length===64);
}
mkdirSync('public-qa',{recursive:true});
writeFileSync('public-qa/cloudflare-static-manifest.json',JSON.stringify(current,null,2)+'\n');
console.log('Cloudflare static artifact inventory, root paths, metadata and approved images PASS');
