import { fileURLToPath } from 'node:url';
import {loadPublicContent} from './content-validation.mjs';

// 明示承認と原稿・画像の一致を確認。公開の最終SHA承認は07f/09の別ゲート。
try{
  const content=loadPublicContent(fileURLToPath(new URL('../',import.meta.url)));
  console.log('Approved public content: '+content.exhibits.length+' exhibits');
}catch(error){
  console.error('RELEASE BLOCKED: '+error.message);
  process.exitCode=1;
}
