import {it,expect} from 'vitest';
import {verifyDeployGate} from '../../scripts/deploy-gate.mjs';
const sha='a'.repeat(40);
const valid={GITHUB_REPOSITORY:'airship10may/profile-terawataru',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',GITHUB_SHA:sha,ATELIER_RELEASE_ENABLED:'true',ATELIER_APPROVED_SHA:sha,REQUESTED_SHA:sha,MAIN_HEAD_SHA:sha};
it('permits only the exact explicitly enabled current reviewed main commit',()=>expect(verifyDeployGate(valid)).toBe(sha));
it.each([
 ['GITHUB_REPOSITORY','other/repo'],['GITHUB_EVENT_NAME','push'],['GITHUB_EVENT_NAME','pull_request'],
 ['GITHUB_REF','refs/heads/feature/atelier-implementation'],['ATELIER_RELEASE_ENABLED',''],
 ['ATELIER_RELEASE_ENABLED','false'],['GITHUB_SHA','main'],['ATELIER_APPROVED_SHA',''],
 ['ATELIER_APPROVED_SHA','b'.repeat(40)],['REQUESTED_SHA','b'.repeat(40)],
 ['MAIN_HEAD_SHA','b'.repeat(40)],['MAIN_HEAD_SHA',''],
])('denies %s = %s',(key,value)=>expect(()=>verifyDeployGate({...valid,[key]:value})).toThrow('DEPLOY BLOCKED'));
