// Explicit opt-in; legacy Pages remains the default until the release cutover.
export const CLOUDFLARE_STATIC_MODE='cloudflare-static';
export const CLOUDFLARE_SITE_URL='https://atelier.10may.net/';
export function staticTarget(mode){
  if(mode===CLOUDFLARE_STATIC_MODE)return {base:'/',siteUrl:CLOUDFLARE_SITE_URL};
  if(['production','development','fixture'].includes(mode))return {base:'/profile-terawataru/',siteUrl:'https://airship10may.github.io/profile-terawataru/'};
  throw new Error('Unknown static build mode: '+String(mode));
}
