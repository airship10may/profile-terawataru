import {createScheduler,CRON,type SchedulerOptions,type UsageSource} from './scheduler';
import type {D1Binding} from './d1-repository';
// Candidate library only: deliberately not imported by any release worker.
// No fetch route, credentials, real Cron Trigger or public admin API.
export interface ScheduledEnvironment{DB?:D1Binding;MAINTENANCE_APPROVED?:string}
export function createScheduledAdapter(config:Pick<SchedulerOptions,'analyticsSql'|'registryJson'|'registrySha256'>,usageFor?:(env:ScheduledEnvironment)=>UsageSource|undefined,now=Date.now){
 return async(event:{cron:string;scheduledTime:number},env:ScheduledEnvironment)=>{
  if(event.cron!==CRON||env.MAINTENANCE_APPROVED!=='true')return {status:'disabled' as const};
  if(!env.DB)throw Error('SCHEDULER_UNAVAILABLE');
  return createScheduler({...config,db:env.DB,now,approved:()=>env.MAINTENANCE_APPROVED==='true',usage:usageFor?.(env)}).run(event);
 };
}
