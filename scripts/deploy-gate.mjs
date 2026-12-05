import {pathToFileURL} from 'node:url';

// 原稿承認と公開承認を分離。mainの現在SHAと手動入力・管理者承認が完全一致する時だけ許可する。
export function verifyDeployGate(env){
  const fail=reason=>{throw new Error('DEPLOY BLOCKED: '+reason);};
  if(env.GITHUB_REPOSITORY!=='airship10may/profile-terawataru')fail('unexpected repository');
  if(env.GITHUB_EVENT_NAME!=='workflow_dispatch')fail('manual dispatch required');
  if(env.GITHUB_REF!=='refs/heads/main')fail('main required');
  if(env.ATELIER_RELEASE_ENABLED!=='true')fail('release disabled');
  const sha=env.GITHUB_SHA;
  if(!/^[0-9a-f]{40}$/.test(sha??''))fail('invalid commit SHA');
  if(env.REQUESTED_SHA!==sha||env.ATELIER_APPROVED_SHA!==sha||env.MAIN_HEAD_SHA!==sha)fail('approval or current main SHA mismatch');
  return sha;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log('Release gate passed: '+verifyDeployGate(process.env));}
  catch(error){console.error(error.message);process.exitCode=1;}
}
