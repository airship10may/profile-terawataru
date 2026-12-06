import {staticTarget} from './static-target.mjs';
export function publicQaTarget(args){
  if(args.length===0)return {...staticTarget('production'),dist:'dist',out:'public-qa'};
  if(args.length===1&&args[0]==='--cloudflare-static')return {...staticTarget('cloudflare-static'),dist:'dist-cloudflare',out:'public-qa-cloudflare'};
  throw Error('Unknown public QA target');
}
