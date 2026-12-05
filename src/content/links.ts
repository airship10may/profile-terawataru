// 外部URLの許容範囲を一箇所で定義。公開データの事前検査にも利用する。
export function safeExternalUrl(value:string):string|null {
  if (!/^https:\/\//i.test(value) || /[\s\u0000-\u001f\u007f]/u.test(value)) return null;
  try {
    const url=new URL(value);
    return url.protocol==='https:'&&url.hostname&&!url.username&&!url.password?url.href:null;
  } catch {return null;}
}
