import {createTelemetryHandler} from './handler';
import {D1Repository,type D1Binding,type SqlContract} from './d1-repository';
import {createWriteGate} from './write-gate';
import {sha256} from './service';
import type {Config,Release,Scope,Limiter} from './types';
import {registryFingerprint} from './validation';
import contract from '../../docs/design/telemetry-contract.json';
export interface RateBinding{limit(input:{key:string;delta:number}):Promise<{success:boolean}>}
export const RATE_BINDINGS={
 'eligibility-ip':'RL_ELIGIBILITY_IP','session-ip':'RL_SESSION_IP','session-visitor':'RL_SESSION_VISITOR',
 'events-ip':'RL_EVENTS_IP','events-visitor':'RL_EVENTS_VISITOR','event-count-ip':'RL_EVENT_COUNT_IP','event-count-visitor':'RL_EVENT_COUNT_VISITOR'
} as const;
export type RateName=typeof RATE_BINDINGS[Scope];
export type Environment={DB?:D1Binding;COLLECTION_ENABLED?:string;LEGAL_APPROVED?:string;COUNTRY_ALLOWLIST?:string}&Partial<Record<RateName,RateBinding>>;
export interface Deployment{origin:string;current:Release;previous?:Release&{retiredAtMs:number}}
const ip4=(s:string)=>{const xs=s.split('.');return xs.length===4&&xs.every(x=>/^(0|[1-9][0-9]{0,2})$/.test(x)&&Number(x)<=255)};
function ip(raw:string|null):string|undefined{
 if(!raw||raw.length>45||raw.trim()!==raw)return;
 if(ip4(raw))return raw;
 if(!/^[a-fA-F0-9:.]+$/.test(raw)||!raw.includes(':'))return;
 try{const canonical=new URL('http://['+raw+']/').hostname.slice(1,-1);return canonical==='2a06:98c0:3600::103'?undefined:canonical}catch{return}
}
function countries(raw:string|undefined){
 if(!raw||raw.length>768||!/^[A-Z]{2}(,[A-Z]{2})*$/.test(raw))return new Set<string>();
 const values=raw.split(',');if(new Set(values).size!==values.length||values.some(v=>['XX','T1','ZZ','EU','A1','A2','O1'].includes(v)))return new Set<string>();
 return new Set(values);
}
function validRelease(r:Release){
 return /^[a-f0-9]{40}$/.test(r.id)&&r.id.length===40&&r.contentSha256===r.registry.contentSha256&&registryFingerprint(r.registry).length>0;
}
function checkDeployment(d:Deployment){
 const url=new URL(d.origin);
 if(url.protocol!=='https:'||url.origin!==d.origin||url.username||url.password||!validRelease(d.current)||d.previous&&(!validRelease(d.previous)||d.previous.id===d.current.id||!Number.isSafeInteger(d.previous.retiredAtMs)||d.previous.retiredAtMs<0))throw Error('Invalid deployment');
 return structuredClone(d);
}
export function cloudflareLimiter(env:Environment):Limiter{
 return {async consume(scope,key,cost){
  const binding=env[RATE_BINDINGS[scope]];
  if(!binding||typeof binding.limit!=='function'||!Number.isSafeInteger(cost)||cost<1||cost>contract.limits.batchEvents||!key||key.length>128)return false;
  if(!scope.startsWith('event-count-')&&cost!==1)return false;
  // Raw IP never passed to the rate binding; visitor key already hashed.
  const rateKey=scope.endsWith('-ip')?await sha256(key):key;
  const result=await binding.limit({key:rateKey,delta:cost});
  return result?.success===true;
 }};
}
type CfRequest=Request&{cf?:{country?:unknown;worker?:{upstream_zone?:unknown}}};
// A library, not a deployable entry. All bindings and the approved release
// descriptor must be provided by a separately reviewed deployment manifest.
export function createCloudflareAdapter(deployment:Deployment,sql:SqlContract,now=Date.now){
 const d=checkDeployment(deployment);
 return async (request:Request,env:Environment):Promise<Response>=>{
  const r=request as CfRequest;
  const config=():Config=>({origin:d.origin,enabled:env.COLLECTION_ENABLED==='true',legalApproved:env.LEGAL_APPROVED==='true',current:d.current,...(d.previous?{previous:d.previous}:{})});
  const enabled=()=>env.COLLECTION_ENABLED==='true'&&env.LEGAL_APPROVED==='true';
  const gate=env.DB?createWriteGate(env.DB,now,enabled):undefined;
  const bindingsPresent=Object.values(RATE_BINDINGS).every(name=>typeof env[name]?.limit==='function');
  const repository=gate&&new D1Repository(gate.db,sql);
  const handler=createTelemetryHandler({config,now,
   regionAllowed:()=>typeof r.cf?.country==='string'&&countries(env.COUNTRY_ALLOWLIST).has(r.cf.country)&&!r.cf?.worker?.upstream_zone&&!request.headers.has('CF-Worker'),
   clientIp:()=>ip(request.headers.get('CF-Connecting-IP')),
   limiter:bindingsPresent?cloudflareLimiter(env):undefined,repository,
   collectionAllowed:()=>gate?.authorize()??Promise.resolve(false)
  });
  return handler(request);
 };
}
