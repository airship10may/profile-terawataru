import {createCoordinator,type CoordinatorOptions,type Snapshot} from './coordinator';
import {createObserver,type Exposure} from './observer';
// Explicit composition, not imported by public entry until SET06-4.
// Browser lifecycle handlers will call these methods after committed UI transitions.
export function createTelemetryRuntime(options:CoordinatorOptions&{initial:Exposure;visible?:boolean}){
 let observer:ReturnType<typeof createObserver>|undefined;
 const coordinator=createCoordinator({...options,
   onState(state:Snapshot){observer?.stateChanged(state);try{options.onState?.(state)}catch{}},
   onSessionEnding(){observer?.sessionEnding();try{options.onSessionEnding?.()}catch{}}
 });
 observer=createObserver({port:coordinator,initial:options.initial,visible:options.visible,mono:options.mono,id:options.id});
 return {start:coordinator.start,setPreference:coordinator.setPreference,snapshot:coordinator.snapshot,flush:coordinator.flush,
   transition:observer.transition,visibility:observer.visibility,sectionChanged:observer.sectionChanged,linkActivated:observer.linkActivated,
   pagehide:observer.pagehide,pageshow:observer.pageshow,destroy:observer.destroy};
}
