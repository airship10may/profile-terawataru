# Atelier — アーキテクチャ設計
- Phase: 05
- Status: Approved / implementation details pending
- Version: 1.0
- Date: 2026-12-05
- Inputs: [REQUIREMENTS.md](REQUIREMENTS.md), [DESIGN.md](DESIGN.md), [UX_DESIGN.md](UX_DESIGN.md)
- UI reference: [04c.6](../prototypes/atelier-04c6.html)

## 1. 技術選定
静的フロントエンド、Vite + TypeScript（Vanilla）+ HTML/CSSを推奨する。04c.6のDOM/CSS/JSを必要十分なモジュールへ分割し、外観・振る舞いを維持する。Reactは複雑な状態・多数の画面・共通部品の増加時に有効だが、現行は一画面・少数の状態で完結するため追加ランタイムを採用しない。単一HTMLのままでも動くが、コンテンツと表示・操作・素材の分離、テスト容易性、ビルド時検査を優先する。Node/npmはビルド・テスト時のみ使用する。バージョンは実装時点の対応安定版を選定・固定し、lockfileを管理する。ルーター、状態管理ライブラリ、サーバー、DB、CMS、外部API、外部フォントは不要。

## 2. システム構成
ブラウザ ← HTTPS / GitHub Pages ← CI/CDで生成したdist ← GitHub main。
ブラウザ内のモジュールで画面遷移・展示切替を制御。localStorageには案内完了フラグのみ保存する。外部への通信はユーザーが公開リンクを選択した場合に限る（静的資産取得を除く）。初期HTMLにtitle、description、canonical、OGP/Xのメタ情報を含める。JSで後付けしない。

## 3. ディレクトリ案
```text
index.html
package.json
package-lock.json
tsconfig.json
vite.config.ts
src/
  main.ts
  app/
    state.ts
    controller.ts
    storage.ts
  components/
    entrance.ts
    welcome.ts
    header.ts
    exhibit.ts
    navigation.ts
    dialog.ts
  content/
    types.ts
    site.ts
    exhibits.ts
    links.ts
  styles/
    tokens.css
    base.css
    atelier.css
    dialogs.css
    motion.css
  assets/
    frame.webp
    wall.webp
    paper.webp
    portrait.webp
    exhibits/
public/
  assets/ogp.jpg
tests/
  unit/
  e2e/
  visual/
docs/
prototypes/
.github/workflows/
```
細かなファイル分割は実装時に過剰にならないよう調整可。prototypes/は比較用の履歴として保持し、distに含めない。公開リポジトリであるためdist外も公開可の内容に限定する。

## 4. 状態管理
画面状態をentrance / welcome / room / detail / linksの排他的unionとして管理し、展示indexと案内stepを分離。状態遷移はcontrollerへ集約し、表示層が独自に状態を持たない。現在展示を維持し、前後端で停止。タイマーは入室・終了時に解除。Entranceの歩行/フェードは部品内部の演出段階であり、画面状態は完了までentranceのまま。controllerはフェード開始時に初回案内をinertで仮表示し、入室完了時に排他的な画面遷移とフォーカス移譲を行う。案内フラグはプロジェクト固有の名前空間（例 profile-terawataru:welcome:v1）を使用し、他サイトと競合させない。保存例外を捕捉して閲覧を継続する。

## 5. データ契約
[ATELIER_CONTENT_TEMPLATE.md](ATELIER_CONTENT_TEMPLATE.md)の承認済み原稿を型付きデータに変換する。Site: title, description, welcomeSteps: WelcomeStep[], ogImage等。WelcomeStep: message, spotlight?（caption/navigation）。controllerがroomの公開した参照を案内部品に渡す。案内部品は他の部品の内部構造や保存に依存しない。Exhibit: id, title, lead, artwork(src,alt,credit?), body, sections[], links[]。Link: label,url,note?,icon?。配列の順を展示順とし採番する。HTML文字列の無検証挿入を禁止し、構造化された段落・見出し・リスト・強調・リンクのみを許可してDOMへ安全に生成。リンクはhttps（必要時httpの可否をレビュー）に限定し、未設定・仮値を公開しない。ビルド前に必須項目、重複ID、画像存在、URL形式を検査する。展示数は可変。実原稿受領後に要件F01〜F07との対応を確認する。

## 6. 素材・レスポンシブ
04c.6の採用済み画像を抽出し最適化済みの独立ファイルとして管理。背景・額縁・作品・紙面・アイコンの役割を分離。初期展示を優先読み込みし、残りは必要時取得または遅延読み込み。失敗時もタイトル・解説・操作を残す。具体値はDESIGN.md v1.0と基準モックを優先。OGPはpublic/assets/ogp.jpgを使用し、1200×630のJPEGを静的配信する。

## 7. デプロイ
想定URL: https://airship10may.github.io/profile-terawataru/ （未公開）。Vite baseは/profile-terawataru/。資産パスはbase対応、OGP/canonicalは公開先の絶対URLをHTMLに出力。GitHub PagesのSourceをGitHub Actionsに設定する手動初期操作が必要。CIで型検査・データ検証・テスト・ビルド後、distのみPages artifactにして公開する。PRでは検査のみ、mainへの公開は承認済みコンテンツと品質ゲート通過後に実施。公開後の実URL・画像・SNSプレビューを確認する。初期公開の手順とゲートはPhase 06で具体化。
参考: https://vite.dev/guide/static-deploy 、https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages

## 8. 検証方針
Vitest等による純粋な状態遷移・データ検証、PlaywrightによるE2E・レスポンシブ・画像ロード・モーダル・フォーカス、実レンダー比較、アクセシビリティ検査、Lighthouseを予定。04c.6を比較用の基準とする。具体的なケースと合否条件はPhase 06。最終V2/V3と実機・本番確認はPhase 08〜09。

## 9. 実装規約・依存方向
- UI部品は型付き入力とイベント（コールバック）を契約とし、他部品の内部DOM・状態・ストレージへ直接アクセスしない。部品の組み合わせと状態遷移はapp/controllerで統括する。依存方向はmain/controller→components・content・storage、components→共通型・描画補助を基本とし、循環依存を禁止する。
- 状態と描画を分離し、状態の変更元を限定する。ストレージ・タイマー等の副作用は責務のあるモジュールで処理し、解除・例外時の挙動を定める。単体テスト可能な境界を優先する。
- コンテンツの追加や変更をUIコードの修正なしに行える構成とする。CSSは共通トークン、基礎、部品別スタイル、モーションを分け、他部品へのセレクタの意図しない波及を避ける。
- 再利用性は現実の共通責務に基づく。利用箇所のない汎用抽象や過剰なファイル分割、依存ライブラリの導入は行わない。
- ファイル・主要処理ブロックに日本語の概要コメントを置く。責務、設計意図、非自明な制約、状態遷移、副作用、アクセシビリティ上の理由を優先し、コードを逐語的に説明しない。変更時は関連コメントも同期する。
- 新機能は責務・データ契約・外部依存・品質ゲートへの影響を評価した上で変更管理する。現時点では既存スコープを変更しない。

## 10. 承認事項
技術選定・構成方針・コンポーネント設計は本人と方針合意済み。正式なコンテンツ・パッケージ版・公開設定・具体的なAPIは後続で確定。実装・デプロイは未着手。
