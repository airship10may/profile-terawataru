import { defineConfig } from 'cf/config';
import { releaseTarget } from './targets.mjs';
export default defineConfig(({mode})=>({
  worker:{
    ...releaseTarget(mode),
    compatibilityDate:'2026-11-26',
    entrypoint:'./worker.ts',
    previewUrls:false,
    assets:{notFoundHandling:'none',runWorkerFirst:['/api/*']}
  }
}));
