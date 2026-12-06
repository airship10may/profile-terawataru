/** 表示層に渡す最小の展示・画像契約。詳細データは表示部品と独立して管理する。 */
export interface Artwork {
  readonly src: string;
  readonly alt: string;
  readonly credit?: string;
}
export interface ExhibitSummary {
  readonly id: string;
  readonly title: string;
  readonly lead: string;
  readonly artwork: Artwork;
}
export interface RoomAppearance {
  readonly brand: string;
  readonly portrait: Artwork;
  readonly frame: string;
}

/** Markdown基本記法を変換するための安全な中間表現。任意HTMLは受け取らない。 */
export type Inline = string | {readonly kind:'strong'|'em';readonly text:string} | {readonly kind:'link';readonly text:string;readonly url:string};
export type TextBlock = {readonly kind:'paragraph'|'heading';readonly content:readonly Inline[]} | {readonly kind:'list';readonly ordered?:boolean;readonly items:readonly (readonly Inline[])[]} | {readonly kind:'table';readonly headers:readonly string[];readonly rows:readonly (readonly string[])[]};
export type LinkIcon = 'link' | 'article' | 'message';
export interface ExternalLink {readonly label:string;readonly url:string;readonly note?:string;readonly icon?:LinkIcon}
export interface DetailSection {readonly title:string;readonly body:readonly TextBlock[]}
export interface Exhibit extends ExhibitSummary {
  readonly body:readonly TextBlock[];
  readonly sections?:readonly DetailSection[];
  readonly links?:readonly ExternalLink[];
}

export type WelcomeSpotlight = 'caption' | 'navigation';
export interface WelcomeStep {readonly message:string;readonly mobileMessage?:string;readonly spotlight?:WelcomeSpotlight}
