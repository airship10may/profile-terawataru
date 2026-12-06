# Phase 07e — 本番コンテンツ受入手順
- 状態: 本番原稿受領・統合。公開デプロイ承認は別工程。
- 正本: ATELIER_CONTENT_TEMPLATE.md / DESIGN.md v1.1 / REQUIREMENTS.md F01–F07

## 受入と承認
1. 記入済みMarkdownと絵画を受領し、公開可能な内容に限定。本人の明示承認がないプロフィール・URL・原稿を補完しない。公開repoの履歴も公開されるため、非公開の原稿はコミットしない。
2. Markdownの段落・見出し・箇条書き・強調・リンク・表を既存のTextBlock/Inlineに変換し、変換結果と元原稿を突合。任意HTMLは実行しない。未対応の書式・曖昧な対応・任意空欄は記録して確認する。自動Markdownパーサーを追加するのではなく、現状は管理された原稿の変換と査読で対応。
3. 画像は作品単体を確認し、必要なら最適化・メタデータ除去。本人の意図に反するトリミングをしない。public/assets/exhibits/ に英小文字/数字/ハイフンの一意ファイル名で配置。画像の表示・クレジット・代替テキストを確認。確定済みのogp.jpgと共通素材は変更しない。
4. F01–F07の対応を掲載原稿とリンクで手動確認し、本人の公開承認を記録。案内は本人原稿または本人が明示承認した現行案を使用。
5. src/content/public-site.json に承認済みの構造化データを登録。status=approved、approval.reference に公開可能な承認根拠（非公開情報を含めない）、approval.contentSha256 に contentDigest(content) の結果を記載。contentDigest は UTF-8 JSON.stringify(content) のSHA-256（キー順含む）。各 artwork.sha256 は掲載画像のバイトSHA-256。承認後の変更は再確認する。07e.2で本人の提出済み原稿を登録。
6. npm run check:release、npm run build、npm run qa で検証し、承認済み実データでブラウザ実見・リンク検査・F01–F07対応を確認する。07e.2でCIのpending固定検査を実データ承認検査へ更新する。公開は07f/08/09のゲート通過後。content digestだけで本人の承認や公開承認SHAを代替しない。

## データ契約
PublicContent: title, description, activityName, welcomeSteps: WelcomeStep[], exhibits[], links[], share? (title,description,alt)。
Exhibit: id,title,lead,artwork:{src,alt,credit?,sha256},body:TextBlock[],sections?,links?。
WelcomeStep: message（必須）, spotlight?（caption / navigation のみ）。自由なCSSセレクタは許可しない。
Link: label,url,note?,icon?。HTTPSのみ。icon は link / article / message の許可値。
TextBlock/Inlineはsrc/content/types.ts参照。公開ファイルはOGPと登録画像に限定。未知フィールド・未入力値・重複ID・危険URL・既知の仮URL・画像不存在/改変を検出する。内容の真偽、利用権限、公開可否、実リンクの疎通は機械検査では保証しない。

## OGP
既存public/assets/ogp.jpg（1200×630 JPEG、SHA-256 c465e6aeb3fabc9f1baf3353e06d83b2ece8d0345c1632b1b2e044ce89259e94）を使用。想定公開先 https://airship10may.github.io/profile-terawataru/ をcanonical、og:url、画像絶対URLの基準にする。title/description/OGP/Xは初期HTMLに出力。SNS別の文言は任意、空欄なら共通文言。fixtureはnoindexのまま。本番実URL・実SNS表示はPhase 09。
