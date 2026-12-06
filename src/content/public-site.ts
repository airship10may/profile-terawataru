import type { Exhibit, ExternalLink, WelcomeStep } from './types';

// 公開用JSONの契約。実行前にビルド側で全項目と資産ハッシュを検証する。
export interface PublicContent {
  readonly title:string;
  readonly description:string;
  readonly activityName:string;
  readonly welcomeSteps:readonly WelcomeStep[];
  readonly exhibits:readonly (Omit<Exhibit,'artwork'> & {readonly artwork:Exhibit['artwork'] & {readonly sha256:string}})[];
  readonly links:readonly ExternalLink[];
  readonly share?:{readonly title?:string;readonly description?:string;readonly alt?:string};
}
export type PublicManifest =
  | {readonly status:'pending';readonly approval:null;readonly content:null}
  | {readonly status:'approved';readonly approval:{readonly reference:string;readonly contentSha256:string};readonly content:PublicContent};
