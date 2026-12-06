# SET06-1 — BE契約確定・Worker骨格（実装前レビュー）
Status: SET06-1c BOUNDARY QA PASS / SET06-1 COMPLETE (LOCAL) / SET06-2 READY / REAL COLLECTION BLOCKED
Date: 2026-12-06 JST
Basis: 05-2/05-3/05-4/05-5, 06-0 revision 4 approved. This document is a candidate, not the final contract.
## 1. 承認済みUIから確定した要求
- 入口に看板を常設。取得済みの新規登録時のみ加算前→加算後（4桁0埋め、桁あふれは切捨てない）。再訪は累計固定。未取得・拒否・エラーは----。表示時刻4.82s、ロール380ms、入室非ブロッキング。+1独立表示なし。
- Privacyは展示室のみ。停止/許可・2 collapse、削除問い合わせ独立項目なし。必要な事前通知・同意・法適用判断は公開ゲート、未確認では収集OFF。個別削除の取扱いをUIの有無だけで決めない。
## 2. sessions応答差分（承認候補）
POST /api/v1/sessions の既存入力・時刻・release・origin・eligibility・request digestを維持（P02採否により追加項目検討）。
200 {sessionId: UUIDv4, totalRegistrations: safe integer >=0, newRegistration: boolean}
- totalRegistrationsは**当該requestの初回成功時の確定スナップショット**。05-2の再送時「現在の累計」から変更する候補。同一request・同一digestは3項目とも不変、activity延長なし。別requestは別の判定。同一ブラウザの最初の登録で新規の一件だけtrue。既存visitorへの新session開始はfalse。別ブラウザが並行登録しても、このreceiptの値から新規直前値=totalRegistrations-1を一意に再現可能。live counterとは称さない。trueならtotal>=1。FEは同じ入口/論理requestの演出を最大1回、再送を理由に二度ロールしない。タイムアウト後到達の成功値は既に成立した取引の値だが、期限後に数字を差替えない。
- 物理変更候補: session_open_receiptsにnew_registration (0/1), total_registrations (0..JS safe max) を追加。CHECK new_registration=0 OR total_registrations>=1。初回成功時だけ同一D1 atomic batchで確定し、再送時は元receiptを保持。DBにraw ID/IP/UAを追加しない。
- 新規判定はsession.visit_kind='first'の再利用だけでは誤る（同じfirst sessionに別requestが来るため）。候補UUIDをWorker生成とし、既存visitorのfirst_session_idとの衝突をINSERT前の同一batchでabortする設計が必要。候補比較で新規判定する場合は初回visitor insertの証拠を残す。具体SQL候補: receipt無しの既存visitor upsertでfirst_session_id=candidateの場合に制約違反でabort、receipt無し・新規visitorの場合に既存counter triggerで+1。receipt INSERTでfirst_session_id=candidateかつ今回新規である条件を評価しtotalを同一batchで保存。exact retryは元receiptの値を保持する。既存session ID衝突、削除済first_session_id再利用、counter singleton欠落、上限到達、FK/異なるdigest等は全体rollback。SQLは未確定、SQL/D1 fixtureで検証後に採用する。APIは入力candidateを受け付けない。
- 05-2/05-3の7 statement構造・bind/atomicを維持できるか確認、変更後の結果を性能・容量に再反映。現行SQL/DDL/contractは変更しない。新しいreceipt列の既存データmigrationは不要と決めつけず、対象DB未適用/空を07で確認。
## 3. 実装前の本人判断（P01〜P03）
P01 推奨: 従前の365日raw、visitorは最終活動から365日、log最大7日、必要な日次集計のみ長期保持・年次見直し。累計は期限・個別削除で減算せず、新IDは再計上。設計50session/day・約202.6MB（合成、credential等除外）から250MB注意/400MB停止を候補に維持。不要となったrawは期限前でも削除。free上限/実計測は07。未承認。
P02 推奨: 氏名/メール/IP収集・認証基盤・公開削除APIは追加しない。個別削除用の独立高entropyコードは、必要性/安全な受付の確認後だけ実装する。もし適用される義務や運用方針が本人確認・個別対応を必要とするなら05-5のhashのみ保存/任意控え/管理者照合案を採用し、問い合わせ手段・削除後の再登録防止・再送期限を確定する。不要と判断できる場合はcredentialを導入せず期限削除と停止を基本とする（法律上の不要をここで断定しない）。コードを追加しない案を先に検討するが、採否未承認・法要件未確認。停止は既存記録消去ではない。
P03 推奨: raw exportを原則行わずD1 Time Travel利用、復旧時は計測OFF・隔離、期限削除を再適用し整合確認。個別削除を実施する場合は独立保管した最小削除台帳（hash＋時刻、復旧窓＋余裕）を必須とする。台帳喪失時はraw復元を有効化しない。独立保管先は未確定。P02の採否に連動、復元による削除データ再出現を許容しない。
P04 法適用/通知/問い合わせ/対象地域/データ処理先の実確認は07/08、設計時点で適法性を確定しない。未確認時はeligibility=false。入口通知なしで実登録が可能とはみなさない。
## 4. 06-1実装の作業単位（gate解除後）
- 06-1a contract: P01–P03を決定し、機械可読台帳・API DTO・DDL/receipt SQL・test fixtureへ反映。atomic/newRegistrationの設計・回帰試験。
- 06-1b Worker境界: 同一origin/route/method/strict JSON/body length/UUID/release registry/eligible/kill switch。静的配信を保護、default OFF、不明時拒否、ログはpayload/secretなし。schema・transport境界・service/repo分離。実DBを作らずfake repositoryで検証。
- 06-1c 局所試験と査読: disabled/unknown/invalid origin/oversize/invalid release/unknown field/secret漏洩/例外503、正常DTOと不正値、counter receipt retries, no deploy。06-2でlocal D1 HTTP integration。
## 5. 受入テスト追加候補
T01 新規visitor=1加算、前/後の整合。T02 同一sessionの別request=false。T03 30分境界の再訪=false。T04 同一requestの再送時に別visitorの加算があっても元response不変。T05 別digest/visitor衝突409・rollback。T06 candidateと過去first_session_id衝突・現在session ID衝突で誤新規/書込みなし。T07 singleton欠落・safe integer上限で503/rollback。T08 request期限切れとreceipt expiry。T09 disabled/opt-out/未確認regionで登録しない。T10 UIへの値欠落・異常値は----、新規演出一度、非ブロック（06-3/4）。
## 6. 現時点
06-0完了。06-1は本レビューと契約差分/承認事項の整理まで。P01–P03の決定がないため実装未開始。正式なDDL・API・Worker・frontend・実DB・デプロイ・環境構成・実データには変更なし。初期計測OFFを維持。

## 7. 06-1a 実装候補（2026-12-06）
本人から前回の推奨案提示後に「次に進んでください」と指示。P01〜P03はその案をローカル開発用前提として採用する。保持365日・log7日・250MB注意/400MB停止・累計非減算、credential/公開削除APIなし、raw exportなし、隔離復旧と期限再適用。個別削除の必要性/独立台帳の必要性はP04と連動して公開前確定。最終的な運用承認・法的適合・実計測開始を推認しない。必要と判明すればcredential/台帳設計を追加するまで収集OFF。
- 未適用migration 0001候補にreceiptのnew_registration/total_registrationsを追加。成功応答はminimum 1（有効なvisitor登録を伴うため0は成功値ではない）、safe integer。receiptのexact retryはsnapshot固定。旧設計を上書きする。既存visitorのfirst_session_idと現在session_idの衝突を、visitor insertのBEFORE triggerで全体abort（ON CONFLICT DO NOTHINGの前に評価）。first_session_id unique indexで検索。既存receiptは最初のINSERT自体をskip。成功した新規visitorだけfirst_session_id=candidateを利用してreceiptに初回判定。旧receiptの同一digestは更新しない。候補衝突は503相当の内部エラー（06-1bで分類）、他人/別digestのreceipt衝突409。全7 statement/5 bind維持。削除後にvisitor自身も消えたfirst_idについては履歴を追加保存しない。
- 既存のSQLite reference/physical/analytics/capacityとD1 spikeを更新。receipt返却3列・論理同時登録・再送固定値・同一session別request・衝突/履歴削除済first_id・上限rollbackを追加。容量とD1 meta再測定はCIで確認。Worker/API HTTPの実装は06-1b、時刻/region/opt-outの受付境界もそこで検証。06-2で実際のrepository adapter。
- 変更はfeature branchの設計候補とlocal-only試験。現行DBが空/未適用であることを07で確認するまでmigration適用禁止。実Cloudflare/main/実データ収集変更なし。

## 8. 06-1a 検証結果・引渡し
[DB design run47658380809](https://github.com/airship10may/profile-terawataru/actions/runs/47658380809) success（対象35f50e0、SQLite job146110011067 51/51、D1 local job146110011413 PASS）。登録snapshot・初回/同一session別request・再送・既存/削除済first session候補衝突・safe integer上限・counter欠落rollback、既存分析・archive/sweep・event回帰PASS。並行タブはSQLite論理referenceの24並行試験（実D1の同時HTTP負荷試験は06-2/07）。D1 local register 7 queries/15 read/14 written、20 events 20 queries/140 read/100 written、50 sessions/day×114 writes=5700/day参考（実測課金値ではない）。archive 2 queries/1178 read/121 written、sweep 4 queries/188 read/26 written。容量: 2,000/40,000 21,999,616B、5,000/100,000 55,083,008B、追加11,028 B/session、50/day×365 raw 201,257,301B＋日次2,469,888B＝203,727,189B（約203.7MB、250MBまで約46.3MB、alias/credential除外・7日実集計形状を複製）。前回202.6MB→203.7MB。次は06-1bのHTTP/Worker骨格、strict validation・fail-closed・fake repo。06-1aのローカル契約候補の試験完了。最終運用承認/P04/実環境空確認/実収集は未解除。main/staging/prod/実D1未変更。

## 9. 06-1b Worker境界候補
infra/telemetry/ を新設。既存infra/release/worker.ts・Cloudflare設定・静的候補は変更しない。worker.tsは明示的disabled・legal未承認・adapterなしの非deploy候補。handler/strict-json/validation/service/typesを分離し、DIでfake repo/limiter/trusted region/IP/config/clockを使用。same-origin/Fetch Metadata、route/method/query、Content-Type/encoding、実stream16KiB、strict UTF8、JSON重複key（escape後同一含む）・深さ32・未知key、UUID/time/release hash/registry・イベント組合せ・返却DTOを検証。IPは一時limiter keyのみ、raw visitorIdはSHA256化してからrepositoryへ、request digestは順序固定、server候補UUID。固定error/headers、no CORS、例外本文非公開、eligible false/kill switchをDB前に再評価。rateはscope別DI・cost引渡し、閾値は05-2候補。実limiter/Cloudflare region/IP adapterとactual D1 repository、release manifest binding、policyの実承認は後続。06-1cで局所試験・査読、06-2でlocal D1 HTTP。専用read-only CI追加。実環境へ配信しない。

## 10. 06-1b 検証結果・引渡し
[Boundary run47659003928](https://github.com/airship10may/profile-terawataru/actions/runs/47659003928) success、対象c4f4495、job146111971910。TypeScript strict/noUncheckedIndexedAccess型検査PASS、Vitest 47/47 PASS。既存DB設計run47659003831 success、06-1a通常CI run47658380905 success。06-1b通常CI/static候補は記録時進行中（別判定）。fake repositoryでeligibility・正規API・許可条件撤回・origin/host/metadata・route/method/query・content type/encoding・実body超過/UTF8・duplicate key/深さ・ID/time/release/registry・全イベント・rate scope/cost・例外・応答DTO・hash境界を検証。新規外部依存なし。06-1cでは独立観点の自己査読、境界の再評価（設定変更時のorigin/release/eligibility・非同期処理境界、読込timeout/stream資源保護、strict JSONの追加敵対入力、registryの形状/不変性、テスト型検査）、回帰試験と06-2引渡し。実D1 repository、実rate limiter/信頼済みCF IP/地域判定、release manifest適合、実WorkerランタイムHTTP、policy承認は未完。06-1bは骨格＋局所試験の完了であり公開可能判定ではない。main/staging/prod/実DB/実計測/既存配信Worker変更なし。

## 11. 06-1c 自己査読（別観点、独立人員の査読ではない）
R61: 旧handlerは最終policy確認後にservice内hash待ちがあり、設定/Origin/release変更時に旧判定でdispatchし得た。hash準備を先行し、最終region await後に同期config・origin・adapter・release/registry fingerprint・時計/abortを確認して直接repo呼出。GETもrate後に再確認。既にdispatch済みのD1処理の取消・全世界即時停止を保証しない。R62: stream無限待ち/小chunk大量を防ぐ固定16KiB buffer、chunk上限、全体読込3s（503）、signal abort（400）、cancel/cleanup。実HTTP runtimeの制約は06-2。R63: UUID末尾改行、数値overflow、prototype/duplicate key、strict JSON境界を追加。R64: release registryのID一意性・参照整合・semantic fingerprint固定、同一hash名でも変更を拒否。manifestの真正性・実buildとの結合は未実装、信頼済みadapterに依存。R65: テストもtsc対象に含める。R66: DB adapterがdispatch後に失敗する場合の不確実性は冪等receiptに委ねる。fake repoでDB rollbackを主張せず、06-2で実D1結合を検証。R67: 実rate limiterの閾値/原子的cost・IP/地域信頼境界、adapter待ち上限、ログ設定、legal policyは06-2/07のgate。変更はlocal-only。型検査・追加敵対試験・既存回帰を実行する。

## 12. 06-1c 検証結果・06-2引渡し
[Boundary run47659627595](https://github.com/airship10may/profile-terawataru/actions/runs/47659627595) success（16830f3, job146113945331）。TypeScript本体＋試験strict型検査PASS、Vitest 70/70（47＋23件）PASS。stream timeout/abort/cancel/実byte上限/length mismatch、末尾改行UUID・strict JSON、registry異常・処理中変更、policy/Origin/release/clock/adapter撤回、GET stale true、canonical digest・応答再送、秘密情報非露出。06-1bの通常CI/static候補/DB設計も成功確認済み。06-1c関連CIの記録時点: Atelier telemetry boundary (local only) 47659627595: success; Atelier CI (no deploy) 47659627525: in_progress; Atelier Cloudflare static candidate (no deploy) 47659627532: in_progress; Atelier DB design (SQLite and local D1) 47659627537: success。未完了runを合格扱いしない。
06-1のローカル開発前提の契約・Worker骨格・自己査読を完了。06-2は(1) D1 repository adapter（prepared statements・atomic batch・型/行数検証・エラー分類、receipt再送）、(2) local Worker HTTP runtime fixtureとtrusted adapters（合成データのみ、実CFのregion/IP/limiter/manifest bindingとは分離）、(3) HTTP→D1結合試験・同時登録/rollback/期限/20event・meta再計測の順を候補とする。実Cloudflareリソース、公開Worker配線、実計測、FE、UIは未着手。独立した第三者査読、DB dispatch後の取消不可・アダプタ待ち上限・実環境のrate/法令/運用承認・権限検証は後続。main/Staging/production/実D1の変更なし。

06-2の実装・試験記録は[MIGRATION_06_2.md](MIGRATION_06_2.md)に移管。