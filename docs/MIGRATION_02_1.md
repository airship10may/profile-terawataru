# SET02-1 — 接続・契約・権限・実行環境の棚卸し
Status: INVENTORY COMPLETE (read-only) / SET02-2 BLOCKED pending owner onboarding
Date: 2026-12-06 JST
Basis: 3d6d7e598f7507798419ce3b210c47b6e331fbba, MIGRATION_01_8.md
## 1. 実測（Cloudflare MCP / GETのみ）
| API | 結果 | 判定 |
| --- | --- | --- |
| GET /accounts | success、1件、standard | PASS 接続 |
| account workers/scripts | success、0件 | PASS 棚卸し |
| account d1/database | success、0件 | PASS 棚卸し |
| account pages/projects | success、0件 | PASS 棚卸し |
| GET /zones (account filter) | success、0件 | PASS 棚卸し |
| account workers/subdomain | HTTP404, code10007, workers.dev未登録 | 初期化必要 |
| account access/organizations | HTTP403, code9999, access.api.error.not_enabled | 初期化必要 |
| account access/apps | 同403/code9999 | 初期化後再読取 |
| account access/service_tokens | 同403/code9999 | 初期化後再読取 |
| account subscriptions | HTTP403/code10000, billing:read/write scope不足 | 契約未確認 |
- account type=standard は契約Freeの証拠ではない。zone 0件は接続権限で見える範囲であり、他レジストラでの所有ドメインを否定しない。アカウントID/ユーザー識別子/メール/Ray ID/secret等は公開repoに保存しない。
- workers.dev APIはWorkers & Pagesの初回ダッシュボード表示で自動作成と案内。Access APIはダッシュボードでEnable Accessを案内。今回CloudflareへのPUT/POST/PATCH/DELETEなし。
## 2. 権限
OpenAPIから必要scopeを照合した（実際の付与確認ではない）。
| 操作 | 必要な権限の例 | 現状 |
| --- | --- | --- |
| Workers upload | Workers Editor / Individual Workers Editor等 | 未検証 |
| workers.dev初期化 | Workers Admin / Workers Scripts Write | 未検証 |
| D1 create | D1 Write | 未検証 |
| Zero Trust組織 | Access Organizations Write / Zero Trust Write | 未検証・未有効 |
| Access app/policy | Access Apps and Policies Write等 | 未検証・未有効 |
| Service token | Access Service Tokens Write等 | 未検証・未有効 |
| 契約閲覧 | Billing Read | 現接続不足、本人UIで確認可 |
読み取り成功は書込み権限を保証しない。02-2で無害な最小WorkerとAccessの実測、02-3でscope/環境境界の負の試験。既存アプリなしでもアカウント全域の過剰な権限をCIに常設しない。必要なら実行時に本人の管理画面操作/最小scopeの再接続。Billing Writeは調査に不要、契約/課金変更は本人承認。
## 3. 無料枠の公開仕様（契約の実確認とは別）
Workers Free: 100 Workers、100,000実行/日。D1 Free: 10DB、500MB/DB、総5GB、5M rows read/day、100k rows written/day。Zero Trust Freeは50ユーザーまで。2 Workers/2 DBの想定は個数上限内。利用量・アカウント契約はUI確認まで未確定。アクセス制御のFree onboardingは支払情報を求める場合があり、公式手順ではFreeでも登録が必要で課金はされない。本人が直接入力、チャット/Gitに支払情報を渡さない。有料プランを選択しない。
## 4. CLI実行環境
本チャットの作業コンテナでcommand -v cfは未検出、Node v22.16.0、npm 10.9.2、git 2.47.3を確認。公式パッケージ名cf（npm install --global cf / project devDependency cf）。npm view cf version --fetch-retries=0 --fetch-timeout=5000 は EAI_AGAIN registry.npmjs.org（DNS/ネットワーク制約）。インストール/実行/バージョン固定は未実施。Cloudflare CLIは2026-11-17に1.0 RCを公開、最新バージョンの確定は実行環境で行う。GitHub Actionsの既存npm経路を利用した秘密なしの一時PoC（version/help/schema、local build/test、artifact）を02-3の第一候補とする。workflow実行可否・パッケージ/lock固定・実行承認を確認してから。代替は本人管理の端末で実行。MCPはAPI操作可能だがcf CLIの実行を代替しない。CLIを利用できないまま本番構成を手作業で確定しない。
## 5. 02-2開始条件（本人操作）
1. https://dash.cloudflare.com/?to=/:account/workers/workers-and-pages を開く。初回アクセスでworkers.devが作成されるとのAPI案内。名称設定を求められた場合は非個人情報の任意名（本番.comとは別）を選択。
2. https://one.dash.cloudflare.com/ でZero Trust organizationの初期設定。Team名を任意設定、Free ($0、最大50ユーザー) を選択し、画面で請求情報の要否を確認して登録。支払情報は本人操作のみ。既存プラン・請求状況はDashboard Billing/Subscriptionsで確認。Workers Free、Zero Trust Free（有料契約なし）であることを本人確認。初期設定完了を連携後、再GET。必要な場合だけBilling Readを追加する。
3. 02-2で無害な最小staging Workerを作成、Worker-level Access適用、許可メール/IdPポリシー、preview無効、未許可拒否の確認。本人の許可アカウントは公開repoに記載しない。実原稿/本番データは保護確認前に配信しない。サービスtoken発行/secret登録は権限条件と安全な保管経路を確定後。
ドメイン購入は02-4。本工程のために独自.comは不要。Cloudflare書込みなし、main変更なし。02-1は調査として完了、契約実確認・書込み試験・CLI実行は未完了として明示する。
## 6. 参照
https://developers.cloudflare.com/cf/get-started/
https://developers.cloudflare.com/cf/projects/cloudflare-config/
https://developers.cloudflare.com/changelog/post/2026-11-17-release-candidate/
https://developers.cloudflare.com/cloudflare-one/setup/
https://developers.cloudflare.com/workers/configuration/cloudflare-access/
https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
https://developers.cloudflare.com/workers/platform/limits/
https://developers.cloudflare.com/workers/platform/pricing/
https://developers.cloudflare.com/d1/platform/limits/
https://developers.cloudflare.com/d1/platform/pricing/
