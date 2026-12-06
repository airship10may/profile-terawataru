import {createTelemetryHandler} from './handler';
// Non-deployable development entry. Deliberately no real adapters or enable flag.
// Keep infra/release/worker.ts and all release configurations unchanged.
const disabled=createTelemetryHandler({
 config:()=>({origin:'https://atelier.invalid',enabled:false,legalApproved:false}),
 now:()=>Date.now(),regionAllowed:()=>false,clientIp:()=>undefined
});
export default {fetch:disabled};
