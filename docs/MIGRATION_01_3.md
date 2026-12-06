# SET01-3 — 環境分離・アクセス制御
Status: DESIGNED / SET01-4 DESIGNED (2026-12-06 JST)
Basis: 01-1承認、01-2方針合意（.com名称保留）。本書は設計、リソース未作成。
## 1. 環境一覧
| 項目 | Local / CI | Staging | Production |
| --- | --- | --- | --- |
| 目的 | 開発・自動検証 | 実環境検証・本人確認 | 一般公開 |
| Worker | ローカルランタイム・一時 | atelier-staging | atelier-production |
| 静的資材 | fixture/本番ビルド検証 | 承認原稿の候補 | 承認済み資材 |
| URL | localhost/一時port | atelier-staging.<account>.workers.dev | atelier.<共通.com> |
| DB | ローカルの独立SQLite/D1、テストごと初期化 | atelier-staging-db | atelier-production-db |
| DB binding | DB | DB | DB |
| rate limiter | テスト用 | staging固有namespace | production固有namespace |
| 閲覧 | ローカルのみ | Accessで許可ユーザー/CIのみ | 一般公開 |
| データ | 合成データ | 合成・検証データ | 実来訪データ |
| デプロイ | なし | QA成功後の候補のみ | 明示承認済みSHAのみ |
- リモートのWorkerは2個・D1は2個を予定。DBは動的機能の実装前に必要な時点で作成し、静的移行時は不要なBindingを作らなくてもよい。ローカルCIは第三のクラウド環境を増やさない。
- コードは共通。DB名/ID、rate limiter namespace、環境識別、canonical URL、アクセス制御等は環境別に明示。未設定時に本番を既定値にしない。設定検証でstaging/prodのDB ID・namespace重複、binding欠落、意図しない本番接続を拒否。具体的な設定ファイル形式/CLIは01-4。
- stagingからprodへの昇格は同じ承認済みsource SHA・依存lock・build入力を基準にする。canonical/OGP等は環境別でバイト一致しない可能性があるため、差分許可項目・artifact manifestは01-4で設計する。
## 2. Staging Access
- Cloudflare AccessをWorker全体に適用（静的/画像/APIを含む）。許可済みメールまたはIdPグループをAllow、その他をdefault deny。ユーザー認証はAccessに委ね、アプリ内の認証を追加しない。具体的な許可アカウントはGitに公開しない。
- CIのリモート疎通は専用service tokenとService Auth policyを用いる（01-4の信頼済み実行経路の権限条件を満たす場合のみ）。ヘッダーCF-Access-Client-Id/CF-Access-Client-SecretはGitHub Actionsの保護されたSecretsから対象staging originにだけ送る。外部リンク、他ホスト、redirect、ログ/trace/report/公開資材へ送らない。期限・更新・失効を管理。PR由来の非信頼コードには付与しない。開発者の閲覧用認証とCI認証を分離。
- 任意のpreview/version URLはデフォルト無効化。利用が必要な場合はAccess適用を事前検証、production bindingの共有禁止。productionのworkers.devとpreview/version URLはcustom domain以外の迂回入口にならないよう無効化。Accessの保護はWorkerの全経路を対象とし、個別URL設定との差異・静的直配信も含めて実測する。hostnameに関する制御をデプロイ後も確認。
- Stagingはnoindexの補助ヘッダー。検索除外は認証ではない。初回のアクセス制御設定前に未保護で公開しない（必要なら無害な検証用の最小Workerで設定を検証し、許可なしのアクセス拒否を確認後に資材を配置）。Access/CIの適用可否・契約・設定権限はSET02で実地確認。
## 3. データ・秘密・権限
- stagingの来訪者数や分析イベントは本番に昇格しない。prod DBは本番計測の承認後に初期化。データの共有・本番のコピーを原則禁止。テストデータのリセットはstaging/localだけ、production削除は別承認。
- D1のDDL/マイグレーションは共通ファイル、適用先は明示。stagingで検証後、prodへ適用。アプリロールバックとDB復旧を分離。具体的手順は05/09。
- CIのCloudflare deploy credentialとAccess閲覧credentialを分離。環境ごとの最小権限、prodは手動承認されたjobに限定。Cloudflareのトークン権限は実際の粒度を確認し、Worker単位で制限できない場合はアカウント内での誤操作防止検証と承認ゲートを設計する。GitHub Free/privateのEnvironment保護の対応範囲は01-4で確認。
- Gitに秘密・生IP・個人情報・トークンを記載しない。DB bindingのID等の非秘密設定も公開repo段階では必要性を精査。FEには秘密なし。
## 4. 受入条件（02/03/04/07で実測）
E01 staging未認証アクセスはHTML・静的画像・APIとも認証要求/拒否、別名URLからの迂回なし。
E02 許可ユーザー/CI tokenでstaging閲覧・検査可能、期限切れ/無効token拒否。
E03 stagingのDB書込・リセットがprodに影響しない。誤った環境設定のデプロイ拒否。
E04 本番custom domainのみから利用可能、不要preview/workers.dev経路無効。
E05 staging API障害/DBエラー/429でも静的閲覧・入室が継続。
E06 local/CIの単体・E2Eがremote productionなしで完走。CI秘密は外部リクエスト/証跡へ混入しない。
E07 production release gateでmain・承認SHA・候補照合を維持。無料枠共有のためstaging負荷試験の上限を設ける。
## 5. 未決・次工程
- 01-4: [MIGRATION_01_4.md](MIGRATION_01_4.md)で設計。Free/privateで環境secret/強制承認を前提にせず、本番資格情報は開発repo外。個別Worker権限とDB Binding分離の実効性を検証。
- 02: workers.dev初期設定、Zero Trust初期設定、実際のAccess policy/接続権限、契約確認。本番custom domain設定前に本人へ.com取得の判断を依頼。名称/購入は未確定。
- 本書での実測はNOT RUN。Cloudflare公式: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ ; https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ ; https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/ ; https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/ ; https://developers.cloudflare.com/workers/local-development/bindings-per-env/ 。Cloudflareの環境別Binding/varsは明示的に管理する。
