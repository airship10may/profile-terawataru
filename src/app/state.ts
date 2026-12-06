// 状態遷移はDOM・ストレージから独立させる。表示中のレイヤーは排他的に管理する。
export type Screen = 'entrance' | 'welcome' | 'room' | 'detail' | 'links' | 'privacy';
export interface State { readonly screen: Screen; readonly index: number; readonly step: number; readonly guided: boolean }
export type Action = {type:'enter'; seen:boolean} | {type:'next-guide'} | {type:'finish-guide'} | {type:'replay-guide'} | {type:'move'; delta:-1|1} | {type:'open-detail'} | {type:'open-links'} | {type:'open-privacy'} | {type:'close-dialog'};
export interface Limits { exhibits:number; welcomeSteps:number }
export const initialState: State = {screen:'entrance',index:0,step:0,guided:false};
export function transition(state: State, action: Action, limits: Limits): State {
  switch(action.type) {
    case 'enter':
      return state.screen==='entrance' ? {...state,screen:action.seen||limits.welcomeSteps===0?'room':'welcome',guided:action.seen,step:0} : state;
    case 'next-guide':
      if(state.screen!=='welcome') return state;
      return state.step+1>=limits.welcomeSteps ? {...state,screen:'room',guided:true} : {...state,step:state.step+1};
    case 'finish-guide':
      return state.screen==='welcome' ? {...state,screen:'room',guided:true} : state;
    case 'replay-guide':
      return state.screen==='room'&&limits.welcomeSteps>0 ? {...state,screen:'welcome',step:0} : state;
    case 'open-detail':
      return state.screen==='room'?{...state,screen:'detail'}:state;
    case 'open-links':
      return state.screen==='room'?{...state,screen:'links'}:state;
    case 'open-privacy':
      return state.screen==='room'?{...state,screen:'privacy'}:state;
    case 'close-dialog':
      return state.screen==='detail'||state.screen==='links'||state.screen==='privacy'?{...state,screen:'room'}:state;
    case 'move': {
      if(state.screen!=='room') return state;
      const index=Math.max(0,Math.min(limits.exhibits-1,state.index+action.delta));
      return index===state.index?state:{...state,index};
    }
  }
}
