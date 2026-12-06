import { describe,it,expect } from 'vitest';
import { initialState,transition } from '../../src/app/state';
const limits={exhibits:5,welcomeSteps:3};
const enter=transition(initialState,{type:'enter',seen:false},limits);
const room=transition(initialState,{type:'enter',seen:true},limits);
describe('state',()=>{
  it('starts at entrance and prevents movement',()=>expect(transition(initialState,{type:'move',delta:1},limits)).toBe(initialState));
  it('first visit enters welcome',()=>expect(enter.screen).toBe('welcome'));
  it('return visit enters room',()=>expect(room.screen).toBe('room'));
  it('ignores duplicate entrance',()=>expect(transition(enter,{type:'enter',seen:true},limits)).toBe(enter));
  it('advances and completes guide',()=>{let s=enter;for(let i=0;i<3;i++)s=transition(s,{type:'next-guide'},limits);expect(s).toMatchObject({screen:'room',guided:true});});
  it('skips guide',()=>expect(transition(enter,{type:'finish-guide'},limits)).toMatchObject({screen:'room',guided:true}));
  it('ignores movement during guide',()=>expect(transition(enter,{type:'move',delta:1},limits)).toBe(enter));
  it('clamps navigation',()=>{let s=room;expect(transition(s,{type:'move',delta:-1},limits)).toBe(s);for(let i=0;i<8;i++)s=transition(s,{type:'move',delta:1},limits);expect(s.index).toBe(4);});
  it('replays guide without losing exhibit',()=>{let s=transition(room,{type:'move',delta:1},limits);s=transition(s,{type:'replay-guide'},limits);expect(s).toMatchObject({screen:'welcome',index:1,step:0});expect(transition(s,{type:'finish-guide'},limits).index).toBe(1);});
  it('supports empty guide and one exhibit',()=>{const l={exhibits:1,welcomeSteps:0};const s=transition(initialState,{type:'enter',seen:false},l);expect(s.screen).toBe('room');expect(transition(s,{type:'move',delta:1},l)).toBe(s);expect(transition(s,{type:'replay-guide'},l)).toBe(s);});
});

it('detail and links are exclusive and retain index',()=>{
  const s=transition(room,{type:'move',delta:1},limits);
  for(const action of [{type:'open-detail'},{type:'open-links'}] as const){
    const modal=transition(s,action,limits);
    expect(modal.screen).toBe(action.type==='open-detail'?'detail':'links');
    for(const rejected of [{type:'open-detail'},{type:'open-links'},{type:'move',delta:1},{type:'replay-guide'}] as const)expect(transition(modal,rejected,limits)).toBe(modal);
    expect(transition(modal,{type:'close-dialog'},limits)).toEqual(s);
  }
  expect(transition(enter,{type:'open-detail'},limits)).toBe(enter);
  expect(transition(s,{type:'close-dialog'},limits)).toBe(s);
});

it('privacy is room-only, mutually exclusive, and retains current exhibit',()=>{
 const s=transition(room,{type:'move',delta:1},limits),p=transition(s,{type:'open-privacy'},limits);
 expect(p).toMatchObject({screen:'privacy',index:1});
 for(const action of [{type:'open-detail'},{type:'open-links'},{type:'open-privacy'},{type:'move',delta:1},{type:'replay-guide'}] as const)expect(transition(p,action,limits)).toBe(p);
 for(const screen of [initialState,enter,transition(s,{type:'open-detail'},limits),transition(s,{type:'open-links'},limits)])expect(transition(screen,{type:'open-privacy'},limits)).toBe(screen);
 expect(transition(p,{type:'close-dialog'},limits)).toEqual(s);
});
