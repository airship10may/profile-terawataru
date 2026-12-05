import { fileURLToPath } from 'node:url';
import {loadPublicContent} from './scripts/content-validation.mjs';
import {injectMetadata} from './scripts/metadata.mjs';

// 本番モードはnpm scriptを迂回しても承認検証を必須とする。fixtureはnoindexを保持。
export default ({mode})=>{
  const content=mode==='fixture'?null:loadPublicContent(fileURLToPath(new URL('./',import.meta.url)));
  return {
    base:'/profile-terawataru/',
    build:{target:'es2022',emptyOutDir:true,assetsInlineLimit:0},
    server:{host:'127.0.0.1'},
    plugins:content?[{name:'atelier-public-metadata',transformIndexHtml:html=>injectMetadata(html,content)}]:[],
  };
};
