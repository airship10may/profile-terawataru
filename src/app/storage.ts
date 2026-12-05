// 保存するのは案内完了フラグだけ。同一originの他プロジェクトと名前空間を分ける。
export const WELCOME_KEY='profile-terawataru:welcome:v1';
export interface WelcomeStorage { seen():boolean; save():void }
type Store = Pick<Storage,'getItem'|'setItem'>;
export function createWelcomeStorage(getStore:()=>Store):WelcomeStorage {
  // getter自体も例外になり得るため、read/write両方を保護する。
  return {
    seen(){try{return getStore().getItem(WELCOME_KEY)==='1';}catch{return false;}},
    save(){try{getStore().setItem(WELCOME_KEY,'1');}catch{/* 保存不可でも閲覧を継続 */}},
  };
}
