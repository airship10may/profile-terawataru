# Atelier v2.0.0 — 基盤更改・行動分析の計画
Status: SET00 COMPLETE / SET01-1 APPROVED / SET01-2 APPROVED (10may.net registered) / SET01-3 DESIGNED / SET01-4 DESIGNED / SET01-5 APPROVED / SET01-6 PRIVACY APPROVED / retention proposal pending / SET01-7 DESIGNED / SET01-8 COMPLETE (design self-review) / SET02-1 INVENTORY COMPLETE / SET02-2 CONFIGURED / HTTP verification pending / SET02-3 LOCAL POC PASS (remote gates pending) / SET02-4 COMPLETE / SET02-5 ANONYMOUS HTTP PASS (authenticated/static asset gates pending) / SET03-1 PASS / SET03-2 PASS / SET03-3 PASS / SET03 COMPLETE / SET04-1 PASS / SET04-2 PASS (local prebuilt) / SET04-3 CLI PREBUILT REMOTE + ROLLBACK PASS / SET04 WORK COMPLETE / SET04-4 STATIC HANDOFF GUARD UNIT PASS / SET05-1 LOGICAL MODEL / LOCAL COUNTER SPIKE PASS / SET05-2 API/EVENT CONTRACT / LOCAL TEST PASS / SET05-3 PHYSICAL DESIGN / SQLITE AND LOCAL D1 PASS / SET05-4 DESIGN COMPLETE / SQLITE AND LOCAL D1 PASS / SET05-5 SELF-REVIEW COMPLETE / SQLITE AND LOCAL D1 PASS / SET05 WORK COMPLETE / SET06-0 REVISION 4 APPROVED / COMPLETE / SET06-1a LOCAL CONTRACT QA PASS / SET06-1b WORKER BOUNDARY QA PASS / SET06-1c BOUNDARY QA PASS / SET06-1 COMPLETE (LOCAL) / SET06-2 LOCAL HTTP/D1 QA PASS / SET06-2 COMPLETE (LOCAL) / SET06-3a FE STORAGE/TRANSPORT QA PASS / SET06-3b COORDINATOR QA PASS / SET06-3c OBSERVER QA PASS / SET06-3 COMPLETE (LOCAL) / SET06-4a GUIDE QA PASS / SET06-4b COUNTER QA PASS / SET06-4c PRIVACY QA PASS / SET06-4d.1 DOM/RUNTIME QA PASS / SET06-4d.2 BROWSER-D1 QA PASS / SET06-4 COMPLETE (LOCAL) / SET06-5a MAINTENANCE QA PASS / SET06-5b MONITOR QA PASS / SET06-5c.1 ADAPTER/WRITE GATE QA PASS / SET06-5c.2 SCHEDULER LOCAL QA PASS / SET06-5c LOCAL CANDIDATE COMPLETE / SET06-5d INTEGRATED LOCAL REVIEW PASS / SET06-5 COMPLETE (LOCAL CANDIDATE) / SET06 COMPLETE (LOCAL CANDIDATE) / SET07-0 READY (conditional development baseline) (production acceptance gates remain); conditional gates apply
Date: 2026-12-06 JST
基準: [MIGRATION_00.md](MIGRATION_00.md) / Issue #4
## 目的と境界
Cloudflareへの配信基盤更改、Private repository化、来訪者カウンター、閲覧行動分析。v1.1.0の展示体験・既存機能・原稿・画像・静的配信を維持する。静的配信を主、APIを従とする。Workers Static Assets＋Workers＋D1を01-1で採用決定。詳細は[MIGRATION_01_1.md](MIGRATION_01_1.md)。URL方針は[MIGRATION_01_2.md](MIGRATION_01_2.md)で概ね合意（10may.net取得済み）。環境分離設計は[MIGRATION_01_3.md](MIGRATION_01_3.md)。CI/CD・構成管理・権限設計は[MIGRATION_01_4.md](MIGRATION_01_4.md)。セキュリティ・プライバシー・費用設計は[MIGRATION_01_6.md](MIGRATION_01_6.md)。移行・復旧方式は[MIGRATION_01_7.md](MIGRATION_01_7.md)。統合方式・ゲート・未決事項の正本は[MIGRATION_01_8.md](MIGRATION_01_8.md)。本番ドメイン10may.net取得済み。atelier.10may.netの公開routeは08承認後に有効化。原稿/絵画/案内済み状態は現行の静的ファイル/localStorageのまま。CMS、ログイン、分析画面、R2、別DB、他アプリの移行は対象外。分析はまずSQLで行う。費用は原則無料、独自ドメイン・有料枠は別途合意。
## 作業セット
| SET | 内容 | 完了条件 |
| --- | --- | --- |
| 00 | 公開済み基準の固定 | SHA・配信物・品質・棚卸し・計画を保存 |
| 01 | 方式・移行設計 | ホスティング/URL/環境/認証・権限/プライバシー/計測要件、影響分析とADR |
| 02 | 基盤構築 | 検証/本番の分離、構成管理、最小権限、予算/上限、検証用公開先。公開切替なし |
| 03 | 静的配信移行 | v1.1.0相当、base path/canonical/OGP/asset/ヘッダー、従来QAをCloudflareで検証 |
| 04 | CI/CD | 既存ハーネス再利用、検証済み資材とSHAの紐付け、秘密管理、本番手動承認、ロールバック |
| 05 | BE/DB設計 | 論理・物理モデル、DDL/migration、API契約、イベント定義・冪等性・データ保持・分析SQL |
| 06 | 動的機能実装 | 06-0 カウンターUI・プライバシーUIの本人指示・モック確認・合意、後続でAPI/イベント収集/表示を実装、障害時の静的閲覧維持 |
| 07 | 統合検証 | 既存回帰＋API/DB/並行更新/重複/失敗/負荷/不正入力/プライバシー・復旧/実機 |
| 08 | 本番切替 | 新URL確認、旧URL対応、承認、Private化の順序と影響確認 |
| 09 | 運用 | ログ/監視、SQL分析、保持・削除、DBバックアップ/復旧、費用/上限、引継ぎ |
## 観測要件（[01-5 合意要件](MIGRATION_01_5.md)、05で詳細化）
- M08: 初回の匿名ブラウザを重複なく計上し、足跡が上端に到達する演出で累計を表示する。ブラウザ単位の概算であり実人数ではない。API/DBの遅延・失敗は入室をブロックしない。
- 来訪/再訪、展示表示、解説閲覧、外部リンククリック、展示滞在時間（推定）を区別。初期表示/遷移/案内背面・非可視/重複/離脱を05で定義。閲覧・クリックは実読了・外部サイト到達と同義ではない。
- visitorsとvisitor_eventsの1:Nモデルを候補とし、展示ID/リンクID/イベントID/セッションID/時刻/必要時durationを記録。visitor_counterは集計方法を05で比較し採否を決める。固定展示別カラムを作らない。イベントの冪等キー、一意制約・原子的登録/加算、同時アクセス、リトライ・不達・bot/不正カウント対策を検討。
- SQLで展示別表示/解説開封率/ユニークブラウザ数/再訪率/リンク別クリック/滞在時間・展示順の影響を観測。生イベントと集計の保持・削除・バックアップを設計。匿名IDは仮名化データとして扱い、IP/指紋/URLの自由入力や不要個人情報を保存しない。通知/同意/拒否・法令適合は01/05で確認し、未決のまま計測開始しない。
## 移行・品質ゲート
- 03の静的移行を先に検証し、05/06の動的追加と分離。D1は本番・検証分離。公開前は本番ユーザーデータをテストに利用しない。
- 旧github.ioのURLはPrivate化で継続できなくなる可能性。プラン/旧URL維持策/リダイレクトの可否を01で比較、新公開の検証後に08で切替。旧URL停止、Repository Private化、独自ドメイン購入、課金変更は明示承認を要する。Private化は既公開履歴の回収ではない。
- 既存公開のSHA/tree・資材ハッシュを基準とし、未変更画面の回帰閾値を維持。追加テストは実データ・実ランタイムで再現。P0/P1未解消は公開不可。実機/独立査読等の未実施は明記。
- APIは同一origin、認証・CORS/Origin制約・rate limit・入力スキーマ・SQLパラメータ・ログの最小化・秘密非公開を設計。公開カウンターは認証なしを想定するが管理/分析機能を公開しない。SQLでの分析は権限者のみ。
- 方式は01で確定、セッション30分は初期基準。保持期間365日は提案。[MIGRATION_05_1.md](MIGRATION_05_1.md)で論理モデル/SET05分割を管理。[MIGRATION_05_2.md](MIGRATION_05_2.md)でAPI契約/イベントID台帳を管理。[MIGRATION_05_3.md](MIGRATION_05_3.md)で物理DDL/SQL/容量を管理。[MIGRATION_05_4.md](MIGRATION_05_4.md)で50sessions/day設計シナリオ・集計・保持・削除・復旧を管理。[MIGRATION_05_5.md](MIGRATION_05_5.md)で統合査読・A01〜A09 trace・SET06作業分割を管理。保持/削除credential/復旧台帳は本人合意待ち。[MIGRATION_06_0.md](MIGRATION_06_0.md)の改訂4は本人受入済み・06-0完了。[MIGRATION_06_1.md](MIGRATION_06_1.md)にAPI差分候補とP01〜P03判断資料を記録、契約確定/Worker実装はgate解除後。具体的な集計方法・計測法令適用・権限境界・通常CLI昇格は未検証（04-3で初回prebuilt実配信・rollback・匿名検証PASS）。02-1の棚卸し結果は[MIGRATION_02_1.md](MIGRATION_02_1.md)。02-2は初期化・Worker/Access構成済み、実HTTP認証検査は未完了。[MIGRATION_02_2.md](MIGRATION_02_2.md)参照。実資材配信は保護検証後のみ。02-3の独立CLI PoCは[MIGRATION_02_3.md](MIGRATION_02_3.md)。ローカルPoC合格、実環境権限・Access検査は未完。02-4は取得確認とDNS計画固定が完了。02-5の統合結果は[MIGRATION_02_5.md](MIGRATION_02_5.md)。匿名実HTTP・本人認証・Static Assets保護は03でPASS。03-1/03-2 PASS、03-3 PASS、03-4は検証済み成果物をStagingへ配信済み、外部Accessは正規URL20/20・preview20/20 PASS、本人表示確認済み、SET03完了。[MIGRATION_03_3.md](MIGRATION_03_3.md)。[MIGRATION_03_2.md](MIGRATION_03_2.md)。03-4受入完了。08承認前に本番公開しない。04の詳細は[MIGRATION_04_1.md](MIGRATION_04_1.md)、[MIGRATION_04_2.md](MIGRATION_04_2.md)、[MIGRATION_04_3.md](MIGRATION_04_3.md)。[MIGRATION_04_4.md](MIGRATION_04_4.md)で本番昇格手順・static-only guard（合成19/19 PASS）を管理。実main候補・動的候補の昇格、非公開資材保全、Private化・権限境界は公開前必須gateとして残す。Staging v4 CLI配信済み、短期token失効確認・認証済み全資材照合・権限境界・通常昇格は残gate。[MIGRATION_03_1.md](MIGRATION_03_1.md)参照。[MIGRATION_02_4.md](MIGRATION_02_4.md)を参照。各gateを順守。01ではリソース作成、実装、デプロイ、Private化はしない。
