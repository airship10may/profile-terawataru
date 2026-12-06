# SET05-5 — BE/DB統合設計査読・SET06引渡し
Status: SELF-REVIEW COMPLETE / SQLITE AND LOCAL D1 PASS / SET05 WORK COMPLETE / SET06-0 UI DESIGN ONLY READY (conditional gates)
Date: 2026-12-06 JST
Baseline: 2621ef1e4dc632c4f8475e7ac87139d5d8345ac3; revised design candidate 9b174554eb62120044a7409fe3e9cc57a02ff312. Source/UI/main/Cloudflare resources unchanged. This is a self-review, not independent audit.
## 1. 採用設計と優先順位
- 01-5のE01〜E07/M08/A01〜A09、01-6の合意済みprivacy、05-1〜4の設計を継承。矛盾する旧記載はこの文書と実SQL/機械可読台帳を優先。visitor→session→event、counter trigger、receipt/alias、day snapshot。Workers Static Assets主、同一origin API従、TS handler/service/repository、D1 prepared SQL・batch、ORM/管理画面/公開管理APIなし。UI原稿/画像/既存案内状態は現行static維持。DB migrations 0001/0002は未適用の候補（既存DBなし）、承認なしに実適用しない。
- サーバの受入制約: 30分idle、request age120s/future30s、receipt >=5分、duration上限30分/終了猶予120s、body16KiB、20events/batch、queue40、flush2s、timeout3s、最大2回再送/120s以内。旧release現行＋直前の承認版/最大24hは提案。rate値10/min registration、60/min events、120events/min/visitor、240events/min/IP、eligibility30/min/IPは暫定。計測default OFF、適用不明・ストレージ不可・拒否・API/DB障害では収集なし/閲覧継続。URL/ログにID・IP/UA・自由入力なし。IDは認証でない。
- ID registryは原稿と版対応、退役ID再利用禁止。E01はsession行のみ、E02/E03/E04/E07はsemantic unique、E05/E06は操作ごとのevent ID、全event digestはID/受信時刻を除きsession/release/属性を含める。session/page/release/exhibit/view/detailの親照合。順不同許容、既存矛盾は拒否、後着矛盾はorphan除外。SQLは期間とcutoffを固定し受信日activityとsession cohortを区別。展示別unique browserを追加。日次uniqueや中央値は加算不可。展示順はauto/selected/resumeの影響を比較可能、順路の厳密因果推定は対象外。
- 容量は50 sessions/day×20 events、365日案、250MB注意/400MB停止判断候補。前工程201.6MB（合成SQLite外挿、alias/将来拡張除外）。無料枠共有、実環境課金/負荷は07/09。保持365日、集計・累計維持は本人承認待ち。
## 2. 横断指摘と処置
| ID | priority | 指摘 | 処置 |
| --- | --- | --- | --- |
| R51 | P1 | counter singleton欠落時に既存visitorのsession/receipt更新だけcommitされ得る | receipt BEFORE INSERT guardでbatch全体abort、exact retry含むSQLite/D1負試験 |
| R52 | P1 | 親イベントの文脈が異なるreleaseでも一致扱い | DDL既存親照合とSQL後着親照合にreleaseを追加、SQLite負試験 |
| R53 | P2 | 展示別unique browserが全体uniqueのみで欠落 | DDL metric/SQLを追加、同browser別session fixture |
| R54 | P1 | 親子の異日削除・集計未確定・再送時の整合 | 受信日＋開始日のmarker両方を要求、境界fixture、atomic archive/再実行拒否、既存D1試験 |
| R55 | P2 | 共通/inline/relatedの集計独立性とalias除外の証明不足 | 3導線・同ID再送fixture追加、registry網羅の既存試験 |
| R56 | P1 | opt-outと既存履歴削除を混同・ID単体で削除認証不可 | 下記の最小credential案、本人合意・実装前ゲートとして残す |
| R57 | P1 | DB復元時に削除済みデータ復活、保管先未決 | 別の独立台帳・隔離復元案、実装/運用/公開前ゲート |
| R58 | P1 | D1 read制約・大規模集計/削除・課金/権限の未測定 | shared CTE materialize、容量再試験。07に代表DBでdaily/31日 report・query plan・実meta・CPU/上限・削除負荷、staging最小実測 |
| R59 | P1 | privacy法適用・保持・UI未合意 | 下記合意待ち、default OFF、06-0のみ解放 |
| R60 | P2 | raw期間内でも期限削除/本人削除/長時間sessionで親欠損・統計再現不可 | raw coverageを明示、凍結日次を優先、欠損/近似/48h cut-offを表示、07で長時間fixture |
R51/52/53/54/55は設計修正済み、CIで確認。R56/57/58/59/60は条件付きゲートであり解消済みとしない。P0未検出（自己査読範囲）。P1未解消でproduction有効化不可。既存counter missing時の正常性を捏造せず503へ。過去session IDの乱数衝突は既存PKを拒否、期限削除済みIDの偶発再利用はUUIDv4の確率的前提（永続tombstoneを保持しない）。初回判定の残課題: candidateが削除済みfirst_session_idと意図的に衝突した場合は再登録をfirstとしないガードを06 repository設計で追加/負試験、IDを外部から指定できない。
## 3. A01〜A09 traceability / 受入
| req | design artifact | 現段階証跡 | 06/07必須受入 |
| --- | --- | --- | --- |
| A01 M08 | 0001/session-batch, counter | counter/parallel logical/physical/D1 batch/retry/missing | actual HTTP concurrent tabs/new IDs, animation deadline/failure hide |
| A02 E01 | session-batch, contract | 30min, receipt, replay, clock, pointer local | actual D1 concurrent requests, IndexedDB cross-tab, stale/retry, first-id collision |
| A03 E02-05 | contract/registry, event SQL, analytics | shape/context/semantic/aggregate | all controller state transitions, skip/reduced motion, guide/backdrop/re-render/detail close/replay |
| A04 E06 | registry/contract | 12 ID coverage, 3 sources/duplicate | all 12 real anchors, keyboard/middle, no navigation blocking |
| A05 E07 | contract/analytics | zero/cap bounds/expiry/orphan/median | monotonic foreground/pause/hidden/pagehide/bfcache, missing not zero, long session |
| A06 | eligibility/kill switch/FE contract | design only | 429/503/network/timeout/storage denied/opt-out/unknown region/fake transport; all static UI unchanged |
| A07 | 0002/analytics/retention | fixtures/local D1 archive/sweep/atomicity/capacity | actual D1 meta, partition and environment negative tests, full period/cutoff/retention/recovery |
| A08 | API allowlist, rate, SQL, privacy | reference validation/SQL negative cases | HTTP strict JSON/duplicate key/UTF8/size/origin/release/registry/rate; logs/credentials leak, quota, no history API |
| A09 | 01-6/04-4/05-4/05-5 | policy draft, default-off contract | owner approvals, legal/notice/retention/delete/recovery, production flags separate, final 07/08 approvals |
設計試験は実HTTP/ブラウザ/実D1の代用ではない。A01〜A09の最終判定は07、A09本番有効化は08以降。
## 4. 本人合意待ち（実装・公開の境界）
- P01: 365日raw/visitor、7日以内運用log、日次集計長期（年次見直し）、counterは「登録されたブラウザの累計」で期限/本人削除後も非減算、新IDは再計上。期間内rawは本人削除に応じ消去、集計は個人対応がない範囲で維持。250MB注意/400MB停止候補。50/dayの容量基準は本人提示済みだが保持・累計扱いを承認したとはみなさない。
- P02: 削除確認の最小方式案。認証基盤や公開削除APIを追加せず、許可時にブラウザ内でvisitorIdとは独立した高entropy削除コードを生成。登録時はhashのみ送信、visitor_keyとimmutableに結合（再送のdigest含む、別hashで既存visitorを上書き不可）。生コードをDB/log/Gitに保存しない。本人はprivacy modalから任意に控え、管理者受付で安全な経路に提示しhash照合して対象を特定、管理者のみprepared delete。照合失敗・コード紛失時は第三者削除を実行せず個別対応/期限削除。コード自体を公開URL/query/emailに入れない。opt-outは即時停止、IDを消す前にコード控えの機会を設ける（拒否自体を妨げない）、再有効化は明示操作で新ID/コード。既に到達したrequestは取消不能。削除実行は旧IDの再登録を防ぐ短期失効情報の扱いと、停止・最大retry窓経過・実行後確認を具体化する。credential列/リクエスト項目/照合・削除SQLは承認後06-1で設計反映、現時点では未実装。保存場所/安全な提示経路・秘密扱いも本人合意。公開管理APIなし。
- P03: 復旧台帳の独立保管先。D1 Time Travelと同時に巻戻らない、本人管理の暗号化済みアクセス制限保管（独立端末/既存安全な保管先を候補、新規クラウドサービス追加なし）。visitor hash＋削除時刻のみ、7日窓＋1日候補。本人削除前に耐久記録。復元は計測OFF・隔離、再削除/期限再適用/照合、台帳欠落ならraw復元を有効化しない。raw exportなしを初期案。具体保管先/運用は承認後、07/09試験。アクセス可能な独立保管経路未確認。
- P04: 法令適用/外部送信、対象地域、通知内容/処理先、保管場所・問い合わせ方法。07/08で確認、未確認ならeligible=false。法的適合を断定しない。06-0モックでは実収集なし。
## 5. 06作業セット（06-0は本人指示・合意ゲート）
| SET | 成果 | 完了条件 |
| --- | --- | --- |
| 06-0 | UI/UX設計・mock | カウンター演出/配置/文言、左側Privacy導線・modal・設定/削除説明、端末別構図・失敗時非表示。本人指示→mock→本人承認。UI実装/配信/計測なし |
| 06-1 | BE契約確定・Worker骨格 | P01〜P03の実装影響を承認、schema/DTO/handler/service/repo/registry/eligibility/kill switch/JSON validation、局所試験。実DB/公開なし |
| 06-2 | D1 repository・API実装 | session/event batch、receipt/alias、counter、rate、error/secret/log、local D1 HTTP test。回帰維持 |
| 06-3 | FE telemetry core | IndexedDB/opt-out同期、nonblocking observer、queue/retry/pagehide、fake transport、all E01〜E07のhook test |
| 06-4 | 合意済みUI統合 | M08/Privacy UI、accessibility、既存体験維持、全端末回帰、実収集default off |
| 06-5 | 運用処理・設定/引渡し | archive/sweep/監視/復旧手順とenv config、local負試験、07 staging作業計画。実リソース作成は07の対象確認後 |
06-0は先行可能、06-1以降はP01/P02/P03とUI合意の影響を反映して開始。法適用未確認では実収集不可。07には既存04-4 C01〜C07、通常CLI新規upload/認証済み全資材hash/権限負試験・D1分離・動的release guard拡張・prod独立端末/保全、A01〜A09、実機/独立査読、負荷/復旧を残す。08は本番新URL/旧URL停止/Private化/計測開始を別承認。09は運用実測・費用・削除/復旧runbook。
## 6. 完了条件
設計正本・A01〜A09 trace・査読指摘・未承認事項・06計画を保存。設計CI確認後SET05の作業を完了、06-0のみREADY。独立査読は未実施。main/Staging/production/DNS/D1/実UI変更なし。承認を推測しない。

## 7. 最終検証記録
- [DB design run47649345765](https://github.com/airship10may/profile-terawataru/actions/runs/47649345765) success。対象9b174554。SQLite job146081567366 46/46 PASS（05-4の40件＋6件）。local D1 job146081567153 PASS（counter欠落時既存/replay rollback、既存batch/alias/集計/削除）。Cloudflare PoC local run47649345752 success。通常CI run47649345882: in_progress/pending at record time。05-4通常CI run47648869738 success。
- 05-5容量再計測: 2,000sessions/40,000events 21,909,504B、5,000sessions/100,000events 54,800,384B、増分10,964B/session。50/day×365 raw 200,086,187B＋日次47,085行 2,469,888B＝202,556,075B (約202.6MB)、250MB予算まで約47.4MB。alias/credential/将来拡張を除く合成SQLite外挿。7 active days実集計＋358日のrow shape複製。前工程201.6MBから更新。local D1 archive 2 queries/1,178 reads/121 writes、sweep 4 queries/188 reads/26 writes（21 enterの小規模fixture）。実cloud費用/負荷保証ではない。
- SET05作業完了。06-0は本人UI指示・mock合意のみ開始可能。P01〜P03は承認前、実装/公開のゲートを維持。独立査読・実機・実D1・法適用確認は未実施。

## 06-0改訂3との整合（未承認の方針）
本人指示で入口Privacy撤去・展示室のみ。独立削除/問い合わせ項目はmockから除き、停止と削除の違いは保持説明内に維持。現行匿名識別子だけでは氏名等から対象を特定/本人確認できないため、P02の独立credential・P03復旧台帳の採否は再検討。法令等で必要な対応をUI簡略化だけで免除としない。入口の先行登録は必要な通知/同意を満たす範囲に限る。未確認なら収集OFF/入口counter非表示。06-1で契約判断、07/08で法適用・通知・公開gate。保持期間も未承認のまま。

## 06-0完了後の引渡し（2026-12-06）
改訂4本人受入済み。UIの旧「失敗時非表示」は「看板常時・数字----」に置換。初回登録確定時は4桁ゼロ埋め前→後のロール、同一receipt再送は値と初回フラグ不変が必要。P01〜P03はUI承認と区別し未決。06-1のpre-implementation contract reviewを[MIGRATION_06_1.md](MIGRATION_06_1.md)に保存。実装前gateは維持する。

## 06-1a local開発前提
本人の進行指示により、P01〜P03推奨案を条件付きlocal開発前提とする。最終保持・法要件・個別対応・復旧・本番許可は未確定。receipt snapshot/new_registrationを未適用DDL候補に追加し、実収集はOFF。詳細は06-1。
