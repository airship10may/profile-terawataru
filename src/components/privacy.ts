import {button,element} from './dom';
import {createPaperDialog} from './dialog';
export type PrivacyState='checking'|'unavailable'|'active'|'stopped'|'saving'|'save-failed';
const statuses:Record<PrivacyState,string>={checking:'確認中',unavailable:'計測できません',active:'計測中',stopped:'停止中',saving:'保存中', 'save-failed':'設定を保存できませんでした'};
const explanations:Record<PrivacyState,string>={
 checking:'このブラウザの設定を確認しています。',
 unavailable:'利用条件や通信状態により、現在は計測を確認できません。停止設定はいつでも変更できます。',
 active:'計測を停止すると、このブラウザからの新たな記録の送信を停止します。',
 stopped:'このブラウザからの新たな計測は停止しています。再び許可しても、利用条件を満たす場合に限り計測します。',
 saving:'設定を保存しています。',
 'save-failed':'設定の保存を確認できませんでした。この画面からもう一度停止を試すことができます。別のタブや再読み込み後の設定は確認できていません。'
};
export function createPrivacy(onClose:()=>void,onToggle:()=>void){
 const dialog=createPaperDialog('privacy','privacy-title','close-privacy','プライバシーを閉じる',onClose,'privacy-paper');
 dialog.title.textContent='Privacy';dialog.body.id='privacy-body';
 const settings=element('section','privacy-settings');settings.setAttribute('aria-labelledby','privacy-settings-title');
 const heading=element('h3','','閲覧の計測');heading.id='privacy-settings-title';
 const line=element('div','status-line'),status=element('span','status-value');status.id='privacy-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 let pending=true;
 const toggle=button('setting-button','計測を停止する',()=>{if(!pending)onToggle()});toggle.id='privacy-toggle';
 const help=element('p');help.id='setting-help';toggle.setAttribute('aria-describedby',help.id);
 line.append(status,toggle);settings.append(heading,line,help);
 const disclosures=element('div','detail-sections');disclosures.id='privacy-disclosures';
 function disclosure(id:string,title:string,texts:string[]){
   const d=element('details');d.id=id;const content=element('div','section-content');for(const text of texts)content.append(element('p','',text));d.append(element('summary','',title),content);disclosures.append(d);return d;
 }
 const records=disclosure('privacy-records','記録する情報・利用目的',['ブラウザに付与したランダムな識別子、来訪・展示表示・解説の開封・リンクのクリック・展示の滞在時間を、来訪数の把握と展示の改善に利用します。実人数、実際の読了や外部サイト到達を表すものではありません。']);
 const retention=disclosure('privacy-retention','保存・取り扱い',['閲覧記録は365日、ブラウザ識別子は最終活動から365日を予定しています。個人との対応をなくした集計値は長期保持する案です。処理にはCloudflareを利用します。IPアドレスやブラウザの指紋、入力内容はアプリの記録に保存しません。','計測を停止しても、既に保存された記録は自動的には削除されません。氏名などから対象の記録を特定することはできません。']);
 dialog.body.append(settings,disclosures);
 function update(state:PrivacyState){
   const disabled=state==='checking'||state==='saving',label=state==='stopped'?'計測を許可する':state==='saving'?'保存中':'計測を停止する';
   // Preserve focus through asynchronous saves by using aria-disabled, not native disabled.
   pending=disabled;toggle.setAttribute('aria-disabled',String(disabled));toggle.textContent=label;toggle.setAttribute('aria-label',label);
   status.textContent=statuses[state];help.textContent=explanations[state];
 }
 update('checking');
 return {...dialog,update,reset(){records.open=false;retention.open=false;dialog.reset()}};
}
