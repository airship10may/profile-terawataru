import contract from '../../docs/design/telemetry-contract.json';
// Bounded stream + strict UTF-8 and duplicate-key rejection.
// JSON.parse alone accepts duplicate member names. Scan the grammar before parsing.
export class HttpError extends Error {constructor(readonly status:number){super('Request rejected')}}
const bad=():never=>{throw new HttpError(400)};
export function parseStrictJson(text:string):unknown {
 let i=0;
 const ws=()=>{while(i<text.length&&/^[ \t\r\n]$/.test(text[i]!))i++};
 const string=():string=>{
   if(text[i]!=='"')return bad();
   const start=i++;
   while(i<text.length){
     const ch=text[i++]!;
     if(ch==='"'){try{return JSON.parse(text.slice(start,i)) as string}catch{return bad()}}
     if(ch==='\\'){if(i>=text.length)return bad();i++;continue}
     if(ch.charCodeAt(0)<32)return bad();
   }
   return bad();
 };
 const value=(depth:number):void=>{
   if(depth>contract.limits.jsonMaxDepth)return bad();
   ws();const ch=text[i];
   if(ch==='{'){
     i++;ws();const keys=new Set<string>();
     if(text[i]==='}'){i++;return}
     for(;;){ws();const key=string();if(keys.has(key))return bad();keys.add(key);
       ws();if(text[i++]!==':')return bad();value(depth+1);ws();
       const end=text[i++];if(end==='}')return;if(end!==',')return bad();}
   }
   if(ch==='['){
     i++;ws();if(text[i]===']'){i++;return}
     for(;;){value(depth+1);ws();const end=text[i++];if(end===']')return;if(end!==',')return bad();}
   }
   if(ch==='"'){string();return}
   const literal=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(i));
   if(!literal)return bad();if(!['true','false','null'].includes(literal[0])&&!Number.isFinite(Number(literal[0])))return bad();i+=literal[0].length;
 };
 value(0);ws();if(i!==text.length)return bad();
 try{return JSON.parse(text) as unknown}catch{return bad()}
}
export async function readJson(request:Request,maxBytes:number,timeoutMs=contract.limits.bodyReadTimeoutMs):Promise<unknown>{
 const type=request.headers.get('content-type')??'';
 if(!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?\s*$/i.test(type))throw new HttpError(415);
 const encoding=request.headers.get('content-encoding');
 if(encoding&&encoding.toLowerCase()!=='identity')throw new HttpError(415);
 const size=request.headers.get('content-length');
 if(size!==null){if(!/^\d+$/.test(size))throw new HttpError(400);if(Number(size)>maxBytes)throw new HttpError(413)}
 if(!request.body)throw new HttpError(400);
 if(request.signal.aborted)throw new HttpError(400);
 const reader=request.body.getReader(),bytes=new Uint8Array(maxBytes);let total=0,chunks=0;
 let rejectStop:(e:HttpError)=>void=()=>{};
 const stop=new Promise<never>((_,reject)=>{rejectStop=reject});
 const onAbort=()=>rejectStop(new HttpError(400));
 const timer=setTimeout(()=>rejectStop(new HttpError(503)),timeoutMs);
 request.signal.addEventListener('abort',onAbort,{once:true});
 try{
   for(;;){
     const {done,value}=await Promise.race([reader.read(),stop]);if(done)break;
     if(++chunks>maxBytes||total+value.byteLength>maxBytes)throw new HttpError(413);
     bytes.set(value,total);total+=value.byteLength;
   }
 }catch(e){void reader.cancel().catch(()=>{});if(e instanceof HttpError)throw e;throw new HttpError(400)}
 finally{clearTimeout(timer);request.signal.removeEventListener('abort',onAbort);reader.releaseLock()}
 if(request.signal.aborted||size!==null&&Number(size)!==total)throw new HttpError(400);
 let text:string;try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes.subarray(0,total))}catch{throw new HttpError(400)}
 return parseStrictJson(text);
}
