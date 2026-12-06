// Review-only portable HTML; never included in Vite dist.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const root=process.cwd(),dir=resolve(root,'mock-06-0-output');
mkdirSync(dir,{recursive:true});
let html=readFileSync('prototypes/atelier-06-0.html','utf8');
const assets=[...new Set(html.match(/\.\.\/(?:src|public)\/assets\/[a-zA-Z0-9_.\/-]+\.webp/g)||[])];
if(assets.length!==6)throw new Error('Expected six existing visual assets, got '+assets.length);
for(const asset of assets)html=html.replaceAll(asset,'data:image/webp;base64,'+readFileSync(resolve(root,'prototypes',asset)).toString('base64'));
writeFileSync(resolve(dir,'atelier-06-0.html'),html);
const cases=[['new&hold=1&before=1','入口・初回来訪（加算前0127）'],['new&hold=1','入口・初回来訪（加算後0128）'],['carry','入口・繰り上がり0099→0100'],['overflow','入口・9999→10000'],['returning&hold=1','入口・再訪'],['late&hold=1','入口・通信遅延／失敗'],['disabled&hold=1','入口・計測停止'],['unavailable&hold=1','入口・計測条件不明'],['large&hold=1','入口・大きな数値'],['room','展示室・左下 Privacy'],['guide','案内・青い三角のアニメーション'],['new','入口・通常演出']];
writeFileSync(resolve(dir,'index.html'),'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atelier mock review</title><style>body{font:16px/1.8 system-ui;margin:32px auto;padding:0 20px;max-width:660px;color:#26323b;background:#eeeae0}a{color:#234f72;display:block;padding:10px 0;border-bottom:1px solid #bdb6a6}</style><h1>Atelier — SET06-0</h1><p>確認専用。架空の数値で動作し、計測・保存・外部送信は行いません。展示室の左下からPrivacyを開けます。入口には導線がありません。</p>'+cases.map(([q,label])=>'<a href="atelier-06-0.html?case='+q+'">'+label+'</a>').join('')+'</html>');
console.log('Packaged standalone mock, original approved assets embedded: '+assets.length);
