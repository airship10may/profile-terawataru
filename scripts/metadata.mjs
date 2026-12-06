import {SITE_URL,OGP_PATH} from './content-validation.mjs';
const escape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const meta=(key,value,property=false)=>'    <meta '+(property?'property':'name')+'="'+escape(key)+'" content="'+escape(value)+'">';
// メタ情報はビルド時に初期HTMLへ出力。SNSクローラにJavaScriptの実行を要求しない。
export function injectMetadata(html,content,siteUrl=SITE_URL){
  const canonical='    <link rel="canonical" href="'+escape(siteUrl)+'">';
  const image=new URL(OGP_PATH,siteUrl).href;
  const marker='<meta name="robots" content="noindex,nofollow">';
  const title='<title>Atelier — 開発基盤検証</title>';
  if(!html.includes(marker)||!html.includes(title))throw new Error('Metadata template mismatch');
  const shareTitle=content.share?.title??content.title;
  const shareDescription=content.share?.description??content.description;
  const alt=content.share?.alt??'てらわたるのアイコンと、月夜の絵画、展示解説板';
  const lines=[meta('description',content.description),canonical,
    meta('og:type','website',true),meta('og:locale','ja_JP',true),
    meta('og:title',shareTitle,true),meta('og:description',shareDescription,true),meta('og:url',siteUrl,true),
    meta('og:image',image,true),meta('og:image:type','image/jpeg',true),meta('og:image:width','1200',true),meta('og:image:height','630',true),meta('og:image:alt',alt,true),
    meta('twitter:card','summary_large_image'),meta('twitter:title',shareTitle),meta('twitter:description',shareDescription),meta('twitter:image',image),meta('twitter:image:alt',alt)];
  return html.replace(marker,()=>lines.join('\n')).replace(title,()=>'<title>'+escape(content.title)+'</title>');
}
