# SET01-8 — 方式設計統合・技術査読
Status: COMPLETE (design self-review) / SET02-1 READY / downstream gates conditional
Date: 2026-12-06 JST
Base: 96906f5c9d42d9d3cc4f203e777cb94e500a9a2d
現行main: c5b5ed1410c82ceca4e81a45822999c582022f91。SET00と01-1〜7の文書を横断照合。実装者による設計査読であり独立査読ではない。Cloudflare/GitHub公式資料を再確認。今回、main・ソース・workflow・公開環境を変更しない。
## 1. 統合方式（正本）
| 項目 | 採用 |
| --- | --- |
| 配信 | Workers Static Assets、既存TS/Vite/画像/原稿/体験を維持、root配信 |
| API | 同一origin /api/*、TS Worker、handler/service/repository、認証なし・公開route最小 |
| DB | D1 SQLite、Binding、SQL/DDL Git管理、ORMなし、visitor/event 1:Nを候補 |
| 環境 | Local/CIローカル、staging/prod専用Worker/DB/limiter、2 Workers/2 D1想定 |
| アクセス | stagingはWorker全体Access、許可利用者/CIのみ、別名無効化/迂回試験。prod一般公開 |
| URL | atelier.10may.net（取得確認済み、未公開）、staging workers.dev。root/OGP/canonical変更 |
| 構成 | cf CLI、cloudflare.config.ts、非秘密宣言＋初期化スクリプト、Terraform全面導入なし |
| CI/CD | GitHub Actions既存QA、prebuilt候補、SHA/manifest検証、明示承認、prod資格情報はrepo外 |
| 行動分析 | E01〜07、30分session、SQL/D1 Console、分析画面なし |
| Privacy | 左側アイコン＋「プライバシー」、任意開封モーダル、opt-out、法令に応じ計測許容、拒否時閲覧可 |
| カウンター | 足跡演出との連動、非ブロック、欠損時非表示。06-0本人指示・モック合意 |
| 防御 | DDoS/WAF/Worker rate limiter、入力/冪等/SQL、kill switch、秘密・IP/指紋の永続化なし |
| 費用 | ドメイン購入以外は無料枠原則、契約/上限/実負荷を確認、無断課金変更なし |
| 移行 | 新旧並行、新サイト検証・本人承認後の旧停止/Private化、同一新URL静的縮退資材 |
| 復旧 | Worker version/保全資材とDB Time Travel/設定復元を別管理 |
CMS/認証基盤/R2/KV/分析画面/他アプリ移行なし。方式の合意済み項目と詳細提案を混同しない。01-6の保持365日、閾値、01-7の24h並行・30min目標は提案、具体的な承認は後続工程。
## 2. 横断査読
| ID | 重要度 | 指摘 | 対処・検証先 |
| --- | --- | --- | --- |
| R01 | P1 | GitHub Free/privateのEnvironment保護・required reviewersを前提にできない | 01-4のrepo外prod実行経路。04までに正確なprebuilt昇格・権限・本人操作を実証。未確定なら公開禁止 |
| R02 | P1 | Worker単位Editorでも他DBへのbinding付替えを防げるとは限らない | 02で無害な検証リソースを用い権限境界を試験。証明不能ならstaging常設credentialなし、信頼済み手動経路のみ。prodデータ作成前に確定 |
| R03 | P1 | Accessを有効化してもpreview/別名や静的資材が迂回経路になり得る | 02では無害な最小Workerのみで保護検証、03の資材配置前にHTML/画像/API/別名の未認証拒否。Access契約とCIサービス認証を確認 |
| R04 | P1 | opt-out合意と旧opt-in文言、静的配信での法令許容判定に不整合 | 01-5/6を訂正。05で非識別判定APIを検討し、サーバも受付判定。法令適用未確定はdefault off、閲覧は継続。06-0で通知導線確認 |
| R05 | P1 | 365日保持の容量試算が日次書込のみ | 01-6にストレージ試算追記。05で代表データ/索引/削除・集計コストを測り、保持期間を本人合意。実測まで365日を確定しない |
| R06 | P1 | 静的ルートとAPIの料金・404・version skewを一律扱う危険 | 02/03でasset-first、/api/*の優先、未知path/404、API無効時の静的配信を実測。07で旧ページ/asset/API整合。通常資材をWorker-firstにしない |
| R07 | P1 | 新CLIと既存Vite8、prebuilt、環境設定の動作は未検証 | 02/04でCLI実バージョンを固定しsandbox/最小buildを検証。独断でWrangler等を混在させない。CLI適合しない場合は方式変更を合意 |
| R08 | P1 | 旧URLは独自ドメインのDNS切替では引継げない | 01-2/7の並行方式、08の旧停止/Private化は別承認。旧URL廃止によるリンク切れを確認。新URLの静的縮退を保全 |
| R09 | P2 | Workers version保持が永久ではない | 01-7の保持条件を明確化、検証済み資材を非公開で別保管。04/07復旧実証 |
| R10 | P2 | セキュリティ・計測の初期数値と実際の無料枠/計測品質 | 05/07でrate/batch/上限/欠損/共有IP/保持・ログ・予算を実測。50/80%は運用判断値で厳密quotaでない |
| R11 | P2 | 旧要件/設計書には静的GitHub Pages限定の記載が残る | v1.1.0文書は歴史基準。SET03〜05で影響ファイルを更新、現行承認済み表示・QAを削らない |
設計上の矛盾を修正し、残るP1は実装前/公開前の検証gateへ移管。検証済み/解消済みと表現しない。02-1の読取棚卸しを阻害する未決事項なし。P0なし（文書の自己査読範囲のみ）。
## 3. 02の実行計画
| SET | 内容 | 完了条件 |
| --- | --- | --- |
| 02-1 | 接続・契約・権限・既存リソース棚卸し（GET中心）、CLI/実行環境の検証計画 | 実際のアカウント/プラン/limits/権限、必要な本人操作一覧、既存リソースを変更しない |
| 02-2 | workers.dev/Zero Trust初期設定、無害な最小staging WorkerでAccess保護を実測 | 未許可拒否、本人/CI経路、preview無効、静的/API両方。必要な管理者操作は依頼し秘密を要求しない |
| 02-3 | 設定・デプロイCLI・環境/権限分離のPoC、最小リソースと構成管理 | 実バージョン/設定schema/asset routing/prebuilt、分離の負の試験。D1は必要な段階でのみ作成、prod生データなし |
| 02-4 | 本番ドメイン取得判断・DNS/custom domain準備 | 10may.netの空き・実価格確認済み、本人の購入操作。承認前購入禁止。未決なら本番設定のみ保留、stagingは続行 |
| 02-5 | 構築結果・実測・再現手順・残課題の統合 | Access/環境設定・権限・費用・CLI・疎通証跡。03へ渡す検証済みstaging、prod未公開 |
02-2/3は必要最小限の無害な検証。新規リソース作成の範囲を超える管理設定、既存リソース変更、課金、公開、削除、権限拡張は別承認。制約で実施不能ならBLOCKEDを記録し、迂回しない。02-4は本番custom domain設定の直前。02-1〜3までドメインなしで進行可能。2026-12-06更新: 10may.net本人購入・登録確認済み、DNS/公開routeは08で適用（02-4参照）。
## 4. 後続ゲート
- 03: 静的配信の従来QA全量、baseline画像/原稿一致、差分allowlist、Access実測。04: prebuiltと承認・資格情報・private制約、静的縮退資材保全。
- 05: DB物理モデル/集計SQL/データサイズ、保持365日案/カウンター定義/法令適用・非識別判定/削除と再登録/冪等・時間、api制限を確定。06-0: カウンターUIと左側Privacyのモック・本人合意。07: E/C/A/S/Mの全受入、独立査読・実機・支援技術の未実施を明示し、P0/P1未解消は公開不可。
- 08: 承認SHA、復旧資材、法令適用確認（未確認は計測off）、新URL公開承認、計測有効化の別判断、旧サイト停止/Private化の別承認。09: 運用・復元・日次集計/削除、SQL利用手順、資格情報更新。
## 5. 根拠
https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
https://developers.cloudflare.com/workers/authorization/workers/
https://developers.cloudflare.com/workers/configuration/cloudflare-access/
https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
https://developers.cloudflare.com/workers/static-assets/binding/
https://developers.cloudflare.com/cf/projects/
https://developers.cloudflare.com/cf/projects/cloudflare-config/
https://developers.cloudflare.com/d1/platform/limits/
https://developers.cloudflare.com/d1/reference/time-travel/
https://developers.cloudflare.com/workers/versions-and-deployments/
## 6. 完了判定
統合方式・横断指摘・条件付き着手計画を記録、関連文書と整合。独立査読/実環境検証はNOT RUN。今回の範囲は設計のみ。SET02-1 READY。02以降の実測・本人判断を完了とみなさない。
