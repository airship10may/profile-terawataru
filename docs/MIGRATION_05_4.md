# SET05-4 — 分析SQL・保持・削除・復旧設計
Status: DESIGN COMPLETE / SQLITE AND LOCAL D1 PASS / retention and deletion policy approval pending / SET05-5 READY
Date: 2026-12-06 JST
Basis: 01-5/01-6/05-1〜3、本人の50 sessions/dayを多い側の設計基準とする判断（250MB以下を目安）。
## 1. 分析契約
- E01はsessions、E02〜07はvisitor_events（event_aliasesを計数しない）。server received_at_ms、JST UTC+9の半開区間[start,end)。cohortはsession開始日で選び、cutoff未満の行動を追跡。受信日活動とは分離。日次archiveの観測窓は翌々日終了まで（day start+3日、固定48h grace after day end）。日跨ぎを扱い、極端に長いsession/遅着でcutoff以降はそのcohort確定値には含めない。activity_eventsは実受信日のvalidイベント件数として別計数。通常の期間分析は保持範囲内のrawを使い、明示したcutoffで再計算する。期限超過削除/本人削除によりrawが完全でない期間は完全な統計と扱わず、確定日次に切替。
- A01累計はvisitor_counterのSELECT。A02来訪数/再訪率=returning sessions/all sessions、returning browser率=期間中にreturningが1件以上あるbrowser/期間unique browser。入室率=enterありsession/開始session。A03展示到達率=enterありcohort内viewありsession/enterありsession（resume-onlyを分子から除外）。view件数はenter有無を問わず、auto/selected/resume内訳あり。解説開封率=対応viewのあるdetailのsession/当該展示view session。節開封率=有効なsection_openのsession/対応展示の有効detail_open session。クリック=安定link ID＋source別の回数とdistinct session、共通リンクの直前展示を展示固有に数えない。詳細導線の親欠損はorphanとして別計上し主指標から除外（欠損による過小推定を明記）。共通リンクは親不要。exact session/page/exhibit/view/detail照合、親後着はcutoffまで許容、後着矛盾除外。
- E07有効durationは一致viewごと最大1件、0は有効、欠損はview件数−有効duration件数。平均=sum_ms/samples、中央値=median_twice_ms/2（整数で保存、偶数件の0.5ms保持）、cap率も別。capは測定上限であり真の長時間とは異なる。分母0はNULL/N/A。個別のclickは到達/読了ではない。全指標は観測可能な許可済みbrowserのみ。日次unique browserや期間中央値を日次値の加算/平均で求めない。session cohortの合計も日次cutoff条件であることを明示。
- 分析SQL: docs/design/analytics.sql。bind start/end/cutoff/approved registry JSON、SQLの識別子は固定。A01 SELECT total_registrations FROM visitor_counter WHERE id=1。全期間で無制限scanしない、まず日次/最大31日を運用目安、raw長期間はD1 read/CPU実測後。registryは現行＋退役stable IDの承認済みunion、重複ID禁止・各期間を網羅、sha固定・事前検査（06/07実装）。raw report結果にvisitor/session IDは出さない。分析は権限者のD1 Console/固定SQLのみ、管理API/ダッシュボードなし。registryの固定値は管理者が安全にbind/入力し、任意ユーザー入力なし。
## 2. 日次確定・物理DDL
- migrations/0002_daily_metrics.sql: 日次markerとmetric値。個人ID/セッションIDなし。day/metric/安定dimension/subdimension/value/denominatorのみ。平均等は読出しで導出。markerにJST境界、観測終了、確定時刻、registry SHAを固定。空日もmarkerと0値を保存。中央値欠損と診断0件は行なしと定義。長期保存は提案、年次に必要性と小集団の再識別リスクを見直す。非公開管理限定、小集団集計の外部公開なし。
- D1 atomic batch: marker INSERT + archive INSERT SELECT（retention-batch.json prefix＋analytics.sql）。事前にday/end/cutoff/clock/registry digestと既存schema、未確定日を検証。markerは一意、同日の再試行は既存markerとdigest/期限を照合しno-op、置換は禁止。不一致/失敗で停止。バッチ全体が成功した場合のみ確定。日次確定は一日ずつ、未確定日が期限に迫ればアラートし新規収集OFF。遅着イベントを後から過去snapshotへ反映しない。早期本人削除は優先（未確定日から消える）。凍結snapshotは個人との対応がない範囲で維持する案。
- rawを保持期限から消した後に、親のない古い超長期sessionの子はraw分析ではorphanとなる場合がある。固定日次snapshotを優先し、再構成不可と表示。観測窓の制約を隠さない。日別の活動イベントは日別件数、cohort指標とは混ぜない。
## 3. 保持・容量・停止
- 05-3実測10,822 B/20event session。365日×50/day=197,501,500 B（約197.5MB）、100/day約395MB。実測はSQLite、全session別visitor、aliasなし。250MBを設計注意予算（raw約197.5＋残り約52.5MB）、400MBを収集停止判断上限候補。500MB/DB Free上限に到達させない。50/dayは期待上限ではなく設計シナリオ。event/日、session/日、alias増、index、確定集計、freelistを含む実サイズを07/09観測。直近30日傾向から365日予測。250MB到達/予測超過で原因調査・本人判断、400MB予測/到達、write/read/req共有枠80%、集計失敗継続、削除停滞時は収集OFFを優先。自動有料化なし。DBファイルはDELETE後すぐ縮小するとは限らず、再利用/実sizeを確認。無断VACUUM/DB再作成なし。
- 365日案は採用可能と評価するが保持期間そのものは明示承認待ち。raw eventは受信から365日、sessionは開始と最終活動が期限超過・全event/receipt削除後、visitorは最終活動から365日かつsessionなし、receiptは受信から5分以上。運用ログ原則7日以内、日次集計長期・累計維持（本人承認待ち）。期限延長を目的に不必要なID保持をしない。
- local meta参考113 written rows/session（20 enter単一batch）×50=5,650/日、別batch/重複/集計/削除は別。Free account共有100,000 writes/day。実cloud課金値でない。小量staging実測07、アカウント使用量/実費用09。
## 4. 期限削除と失敗
- docs/design/retention-batch.json: receipt→event→session→visitor。prepared SQL、limit 1..100、各stepを独立atomicまたは小batch、繰返し回数と実rowsを制限。受信日とsession開始日の確定marker双方なしならevent削除不可。sessionに残event/receiptがあればcascadeさせない。visitorにsessionがあれば削除不可。aliasは親eventと同時cascade、session pointer解除trigger、counterは不変。本人削除は別ルート。時刻逆行、期限境界、未確定・処理中断・再試行・cascadeを検証。期限超過が未確定で停滞する場合は収集停止、当日中の復旧・不要時の削除を優先、期限の無条件延長にしない。保持/法令条件が未承認なら実収集・期限削除を開始しない。
- 日次snapshotは一日ずつ、receipt掃除は短時間間隔（5分〜15分候補）、raw掃除は日次、JST日付判定とUTC cronを分ける。Cron/運用実装は06/09で決定。D1 Free read/write枠・実SQL計画/時間制約により必要時分割、処理監視。極端なalias数やDB不達は停止判断。監視は件数/日付/error codeのみ、IDやpayloadをログに出さない。
## 5. opt-out・本人削除・復旧（設計提案）
- opt-outは即時queue/retry/新規送信停止・タブ同期、既存履歴の削除ではない。ブラウザIDの消去と削除依頼の連続性は06-0で合意。ID/ハッシュ単体を本人認証とみなさない。管理者受付で対象browserを検証する独立した乱数削除credential（hash保存）を推奨。既存05-2契約に追加が必要なため05-5で影響/採否を確認し、06前の合意必須。公開管理/削除API、履歴検索機能は作らない。検証できない第三者対象の削除を実行しない、問い合わせ対応を記載。生ID/credentialをGit/ログ/通常メールに貼らない。管理者のみ、最小限の経路を06-0/09で確定。対象確認後はvisitor単位のcascade、件数と完了のみ記録、counterは過去登録件数として非減算案、凍結日次の扱いも承認待ち。計測再有効化は明示操作、新しいIDになり得る。厳密生涯人数ではない。不正/訂正は別管理承認・証跡、安易な累計加減算なし。
- Time Travel 7日（Free、既存01-6確認）を復旧候補とし、Worker version rollbackでD1が戻らないことを明示。削除復活防止: 先に計測OFF・復旧隔離、本人削除用の短期最小台帳（visitor hash＋削除時刻、別のアクセス制限された保管先、Time Travel窓＋1日候補）をDB削除前に耐久記録。復旧時は当該台帳の全件再適用、保持期限再適用、schema/外部キー/集計/カウンター照合、残存なし検証後のみ再開。保管先未確定。台帳が欠落/検証不能ならraw復元して公開しない（隔離のまま復旧又は本人承認でraw破棄）。過去集計/累計の復元が完全でない場合は非表示・復旧判断、数字を捏造しない。追加raw exportは初期不採用、必要なら暗号化/保持/削除/台帳窓を再設計。実環境復旧訓練07/09、管理権限境界と保管先は公開前必須gate。
## 6. 境界・検証
- migrations候補/SQL/fixturesのみ。main/公開Staging/Cloudflare実DB/Worker/UI/計測は変更しない。SQLiteと固定Miniflare local bindingの試験。A07主要定義・cross-day・zero/missing・重複/親矛盾・archive atomicity・期限guard・cascade・counter維持を検証。実HTTP/実cloud負荷・運用・復旧・独立査読は未実施。05-5で01〜05の契約を整合し、残gate、本人合意事項、06-0へ引き渡す。

## Attempt 1
run47648259401 SQLite PASS (旧D1 spikeのみ)。run47648547649 D1 local job146079068415 は既存登録/イベント試験PASS後、analyticsのcompound SELECT項数制約で停止。metric CTEを9項以下のmaterialized groupに分割し再試験。容量fixtureは50sessions/day×100 active days＋265 empty daysのarchiveを計測する形へ改善。実cloudへの変更なし。

Attempt 2 run47648644957 D1 local job146079377199 still exceeded compound SELECT limit; further split every metric compound into at most 3 terms, combine in materialized groups. Local SQLite unit step passed. Re-run both.

Attempt 3 run47648760199/job146079728761 local D1 PASS: original registration/event tests plus daily archive/invalid JSON atomic rollback/duplicate finalize/retention guard/cascade/counter preservation. Local meta archive 2 queries/1,428 read/114 written (21 enter events), sweep 4 queries/188 read/26 written. Capacity harness switched from repeatedly executing 365 large reports to executing seven real active-day reports, then cloning their nonempty aggregate row shapes for storage-only estimate of 365 days. Aggregate read costs at 50/day and large raw DB remain 07 measurement gates.

## 最終結果（2026-12-06 JST）
[DB design run47648869756](https://github.com/airship10may/profile-terawataru/actions/runs/47648869756) success（検証対象46ec16ec、SQLite job146080067391 40/40 PASS、D1 local job146080067201 PASS）。容量fixture: 2,000sessions/40,000events 21,934,080 B、5,000sessions/100,000events 54,685,696 B。増分10,917 B/session、50/day×365 raw 199,238,997 B。7 active days実集計の非空row shapeから365日分44,530行を合成、日次表+marker増分2,314,240 B、rawとの合計201,553,237 B（約201.6MB）。250MB注意予算まで約48.4MB、500MB上限の約40.3%。alias/将来registry増/削除credential/DB実装差/長期集計追加は別。実D1容量・負荷・費用の保証ではない。旧365日全件report容量試験はstorage-onlyに必要以上の実行時間を要したため変更、実行時間は07で代表DBによる測定を残す。通常CI run47648869738は確認時進行中。保持期間・削除credential/復旧台帳の本人合意は未完、実DB・本番・Staging・main・UI変更なし。05-5で契約整合、保留事項の判定、06-0への引渡し。

## SET05-5 査読反映
展示別unique browserを追加し、親照合にrelease_id一致を要求。共通CTE materialize、SQLite fixture増強（別session同browser、後着release矛盾、異日marker、全link source/duplicate）。201.6MBは05-4時点の値、05-5容量再試験で更新。[MIGRATION_05_5.md](MIGRATION_05_5.md)参照。
