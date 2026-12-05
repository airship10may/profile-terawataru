/** 表示層に渡す最小の展示・画像契約。詳細コンテンツは07dで拡張する。 */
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
