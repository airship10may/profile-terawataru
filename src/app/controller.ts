import type { Exhibit,ExternalLink,RoomAppearance,WelcomeStep } from '../content/types';
import { createRoom,type RoomView } from '../components/room';
import { createEntrance } from '../components/entrance';
import { createWelcome } from '../components/welcome';
import { createExhibitDetail } from '../components/exhibit-detail';
import { createExternalLinks } from '../components/external-links';
import { createPrivacy,type PrivacyState } from '../components/privacy';
import { createPrivacyPreference,type PrivacyPort } from './privacy-preference';
import { displayNumber } from './display-number';
import { initialState,transition,type Action } from './state';
import { createLayerFocus } from './layer-focus';
import type { WelcomeStorage } from './storage';
import {createTelemetryBridge,type TelemetryConfig} from './telemetry-bridge';
import {bindTelemetryDom} from './telemetry-dom';

export interface AtelierInput {
  appearance:RoomAppearance; exhibits:readonly Exhibit[]; links:readonly ExternalLink[];
  welcomeName:string; welcomeSteps:readonly WelcomeStep[]; storage:WelcomeStorage;
  fixtureLabel?:string; privacy?:PrivacyPort; telemetry?:TelemetryConfig;
}
// 状態変更と画面更新を統括する。各レイヤーの表示と操作復帰はここで統括する。
export function mountAtelier(root:HTMLElement,input:AtelierInput){
  if(!input.exhibits.length)throw new Error('Atelier requires at least one exhibit');
  let state=initialState;
  const limits={exhibits:input.exhibits.length,welcomeSteps:input.welcomeSteps.length};
  function view():RoomView{
    const index=state.index;
    return {exhibit:input.exhibits[index]!,number:displayNumber(index),position:`${displayNumber(index)} / ${String(limits.exhibits).padStart(2,'0')}`,canPrev:index>0,canNext:index<limits.exhibits-1};
  }
  let pendingSeen:boolean|undefined;
  const enter=()=>{const seen=pendingSeen??input.storage.seen();pendingSeen=undefined;dispatch({type:'enter',seen});};
  const finish=()=>dispatch({type:'finish-guide'});
  const entrance=createEntrance(enter,prepareEntranceDestination);
  const welcome=createWelcome(input.appearance.portrait,input.welcomeName,input.welcomeSteps,()=>dispatch({type:'next-guide'}),finish);
  const close=()=>dispatch({type:'close-dialog'});
  const detail=createExhibitDetail(close);
  const links=createExternalLinks(close);
  const exposure=()=>({screen:state.screen,exhibitId:input.exhibits[state.index]!.id});
  // No storage acquisition, listener or HTTP from telemetry unless explicitly enabled.
  const bridge=input.telemetry?.enabled===true?createTelemetryBridge(input.telemetry,exposure(),s=>entrance.setCounter(s.counter)):undefined;
  const preference=bridge?.privacy??input.privacy??createPrivacyPreference();
  let privacyVersion=0,privacyBusy=false,disposed=false,privacyState:PrivacyState='unavailable';
  const privacy=createPrivacy(close,()=>{void changePrivacy()});
  async function refreshPrivacy(){
    if(disposed||state.screen!=='privacy'||privacyBusy)return;
    const version=++privacyVersion;
    try{const next=await preference.read();if(!disposed&&version===privacyVersion&&state.screen==='privacy'){privacyState=next;privacy.update(next);}}
    catch{if(!disposed&&version===privacyVersion&&state.screen==='privacy'){privacyState='unavailable';privacy.update(privacyState);}}
  }
  async function changePrivacy(){
    if(disposed||state.screen!=='privacy'||privacyBusy)return;
    const allow=privacyState==='stopped';
    privacyBusy=true;++privacyVersion;privacy.update('saving');
    try{
      const next=await preference.setAllowed(allow);
      if(!disposed){privacyState=next;privacy.update(next);}
    }catch{if(!disposed){privacyState='save-failed';privacy.update(privacyState);}}
    finally{privacyBusy=false;void refreshPrivacy();}
  }
  const unsubscribePrivacy=preference.subscribe(()=>{void refreshPrivacy()});
  const room=createRoom(input.appearance,view(),{
    onPrev:()=>dispatch({type:'move',delta:-1}),onNext:()=>dispatch({type:'move',delta:1}),
    onDetail:()=>dispatch({type:'open-detail'}),
    onLinks:()=>dispatch({type:'open-links'}),
    onGuide:()=>dispatch({type:'replay-guide'}),
    onPrivacy:()=>dispatch({type:'open-privacy'}),
  },input.fixtureLabel,input.exhibits.map(exhibit=>exhibit.title));
  room.node.append(entrance.node,welcome.node,detail.node,links.node,privacy.node);root.replaceChildren(room.node);
  const telemetryDom=bridge?bindTelemetryDom(detail.node,links.node,exposure,bridge.runtime):undefined;
  const focus=createLayerFocus(room.base);
  let restore:HTMLElement=room.detailTrigger;
  // フェード中は表示だけ準備する。状態・フォーカス・保存は入室完了まで変更しない。
  function prepareEntranceDestination(){
    pendingSeen=input.storage.seen();
    if(!pendingSeen&&limits.welcomeSteps>0){
      const first=input.welcomeSteps[0]!;welcome.node.inert=true;welcome.node.hidden=false;
      welcome.update(first,limits.welcomeSteps===1,first.spotlight?room.spotlightTargets[first.spotlight]:undefined);
    }
  }
  function dispatch(action:Action){
    const previous=state;const next=transition(previous,action,limits);if(next===previous)return;
    try{telemetryDom?.flush()}catch{}
    state=next;
    // 案内が終了した時だけ保存。途中離脱や入口スキップでは保存しない。
    if(previous.screen==='welcome'&&next.screen==='room')input.storage.save();
    if(previous.index!==next.index)room.update(view());
    if(action.type==='replay-guide')restore=room.guideTrigger;
    if(action.type==='open-detail')restore=room.detailTrigger;
    if(action.type==='open-links')restore=room.linkTrigger;
    if(action.type==='open-privacy')restore=room.privacyTrigger;
    if(previous.screen==='entrance')entrance.stop();
    entrance.node.hidden=next.screen!=='entrance';
    welcome.node.hidden=next.screen!=='welcome';welcome.node.inert=false;
    detail.node.hidden=next.screen!=='detail';links.node.hidden=next.screen!=='links';privacy.node.hidden=next.screen!=='privacy';
    if(previous.screen==='privacy')++privacyVersion;
    if(next.screen==='detail'){
      detail.update(input.exhibits[next.index]!);focus.open(detail.node,detail.close,close);
    }else if(next.screen==='links'){
      links.update(input.links);focus.open(links.node,links.close,close);
    }else if(next.screen==='privacy'){
      privacy.reset();privacy.update(privacyBusy?'saving':'checking');focus.open(privacy.node,privacy.close,close);void refreshPrivacy();
    }else if(next.screen==='welcome'){
      if(previous.screen!=='welcome')focus.open(welcome.node,welcome.advance,finish);
      const step=input.welcomeSteps[next.step]!;
      welcome.update(step,next.step===limits.welcomeSteps-1,step.spotlight?room.spotlightTargets[step.spotlight]:undefined);
    }else if(next.screen==='room'&&previous.screen!=='room'){focus.close(restore);if(previous.screen==='welcome')welcome.stop();}
    // Observe committed screen, not the preparatory fade or rejected dispatch.
    try{bridge?.runtime.transition(exposure())}catch{}
  }
  // 初期DOMを配置してから演出を開始し、表示される前に背景を非活性にする。
  entrance.start();focus.open(entrance.node,entrance.enter,entrance.skip);
  try{bridge?.start()}catch{}
  return {setCounter:entrance.setCounter,destroy(){disposed=true;++privacyVersion;unsubscribePrivacy();telemetryDom?.destroy();bridge?.destroy();preference.close();entrance.stop();focus.close();welcome.stop();room.destroy();root.replaceChildren();}};
}
