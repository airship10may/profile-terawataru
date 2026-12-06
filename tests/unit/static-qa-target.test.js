import {describe,it,expect} from 'vitest';
import {publicQaTarget} from '../../scripts/public-qa-target.mjs';
describe('public QA target',()=>{
  it('defaults to legacy Pages',()=>expect(publicQaTarget([])).toMatchObject({base:'/profile-terawataru/',dist:'dist',out:'public-qa'}));
  it('isolates Cloudflare output',()=>expect(publicQaTarget(['--cloudflare-static'])).toEqual({base:'/',siteUrl:'https://atelier.10may.net/',dist:'dist-cloudflare',out:'public-qa-cloudflare'}));
  it.each([['--prod'],['--cloudflare-static','extra'],['']])('rejects unknown arguments %s',(...args)=>expect(()=>publicQaTarget(args)).toThrow('Unknown public QA target'));
});
