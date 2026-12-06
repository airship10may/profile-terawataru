const modes=Object.freeze({staging:Object.freeze({name:'atelier-staging',workersDev:true}),prod:Object.freeze({name:'atelier-production',workersDev:false})});
export function releaseTarget(mode){
  if(!Object.hasOwn(modes,mode))throw Error('Explicit release mode staging or prod required');
  return modes[mode];
}
export function assetHeaders(mode){
  releaseTarget(mode);
  return '/*\n  X-Content-Type-Options: nosniff\n'+(mode==='staging'?'  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n':'');
}
