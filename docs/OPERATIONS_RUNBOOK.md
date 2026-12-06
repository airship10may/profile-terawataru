# Atelier v2 運用・障害復旧手順（候補）
Status: LOCAL ONLY / NO REAL COLLECTION / NOT APPROVED FOR PRODUCTION
## 0. 適用条件・権限
対象environment・account・Worker version・D1 ID・release SHA・migration SHA・registry履歴の対応を作業前後で照合。staging/productionのcredential分離。公開APIに管理操作なし。collectorはaccount利用量/DB容量の読取のみ、schedulerは当該DBの集計・削除のみ、operatorは承認済み内部操作。実権限の負試験は07。公開版はdisabled。MAINTENANCE_APPROVEDも初期false。ログ最大7日候補、固定code/件数/時刻だけ。visitor/session/request ID、IP、URL、body、raw SQL引数、tokenはログ・通知・Gitに入れない。通知先と運用担当を07で確定（現在未接続）。
## 1. 初期化・通常運用
1. 07で別環境の空DB確認・0001→0004順適用、schema/trigger/初期counter=0、monitor停止を確認。firstDayは収集開始以前の承認済みJST日で、観測期限の到来した日から空集計。bootstrapは空DBかつ初期monitorのみ。実運用の開始日/履歴を捏造しない。
2. immutable release registryと全履歴ID unionの正確なbytes/digestを保存。退役IDを再利用しない。archive日毎の使用registry digestを管理。原稿更新と旧release猶予24hを照合。障害後に当日と違うregistryで確定済み日を再集計しない。
3. maintenance承認後のみ5分UTC cron、対象日の終了48h後から1日ずつ確定。receipt各batch100、raw 24hまたは滞留時各step100、raw tickではreceipt最大200。期限未集計はraw削除停止。監視sourceの正確なscope/upper bound/watermark・freshness確認後も初期停止を維持。
4. 収集再開はP01〜04、07/08承認、正しいrelease/config/region/notice、最新healthy sample、archive連続性、lockなし、エラーなしの全条件を確認。注意値は別途明示ack。内部resumeのみ、自動再開なし。公開FE/APIの両方を承認順で接続。
5. 250MB注意/400MB停止、共有枠80%、監視15分lease、集計/削除遅延を確認。予測は29日未満未算出、将来365日の保守的シナリオ。閾値・費用・保持期間は候補。集計長期保持は年次見直し。
## 2. 緊急停止（容量、利用枠、漏えい疑い、欠測、障害）
1. 収集無効設定を優先し、対象DBのmonitor.stopで停止revision確定。schedulerの異常時はMAINTENANCE_APPROVED=falseも設定しcronを停止（設定反映は非同期、旧処理の完了を待ち確認）。静的サイトは維持。DB停止を確認できない場合、APIをdenyする版/routeで独立停止、最終lease最大15分失効。実環境手順/伝播時間は07で検証。
2. 新規eligibility=false、POST拒否、DB件数/累計不変を確認。既に確定したtransactionの取消は保証しない。監視/停止の失敗は即アラート、止まったと推定しない。
3. 固定code・時刻・revision・件数のみ記録。権限誤り、quota、容量、source欠損、clock、archive/sweep、DB障害を切り分け。再試行で上限を使い切らない。
4. 既存期限削除が必要でもmaintenance承認とarchive整合を別判定。期限超過未確定rawを放置せず、法令・保持期限を優先する例外削除/集計欠測の明示を本人判断に付す。欠測を0として確定しない。
## 3. scheduler lock 残存
収集とcronを停止→全旧invocation終了・該当DBの変更停止を実証→隔離コピーでschema/marker/metrics/clock/lock状態を確認。revision・stateを記録し、cursorが示す日まで全期間を31日単位でarchive-audit（歴史registry digest対応）。cursorより先の確定markerがあれば同一registryのidempotent再試行で進める。欠損/異なるdigestは手動で埋めず復元/欠測判断。旧lockのrevisionを条件に、明示承認の下でのみrevisionを増加しrunningを解除（直接操作は07の試験・手順承認後、現時点で実行禁止）。時刻巻戻し禁止。旧revisionのguardは拒否。再開tickで連続性/失敗カウンタ確認、収集停止のまま監視正常化→別承認resume。
## 4. DB復旧
- 原則raw exportなし。Time Travelの実利用可能期間・復元方式を07で確認。元DBへの即時巻戻しは禁止。計測とmaintenanceを停止し、別DBに隔離復元（実機能が隔離を支えない場合は復元を行わず別方式を承認）。
- 復旧点、対象ID、schema/registry履歴、counterを照合。復旧点より後の記録は失われ得る。累計の差分は承認済み独立証跡がなければ推測補正しない。復元時の既存monitor leaseを無効化、cron lock/clockは検査して承認済み手順で修復。復元DBは公開routeに接続しない。
- 個別削除を実施した場合、Time Travelと独立した最小削除台帳（hash＋削除時刻、復旧窓＋余裕）を先に検証・再適用。台帳欠落/照合不能ならraw復元を有効化しない。P02/P03未承認なので個別削除機能・台帳を実装済みとはみなさない。
- 日次archive全期間のmarker/keys/denominator/部分整合を確認、raw coverageが証明できる部分だけ追加照合。既存archiveを推測で再生成しない。期限削除を復旧時点の現在時刻で再適用、残量ゼロ・alias cascade・counter/集計の取り扱い確認。欠測日を記録。独立レビュー/承認後のみ隔離から切替。旧DBの破棄も別承認。
## 5. 法令・プライバシーの公開条件
P01 365日raw/visitor、7日log、集計/累計扱いの最終承認。P02 個別削除/本人確認・問い合わせの必要性、必要なら独立コードと安全な受付・再登録防止の設計実装。P03 独立台帳・復元と期限再適用。P04 法適用、通知・同意、地域、処理先/移転、問い合わせ。入口にPrivacyがないため初回登録前の通知/同意が成立するかを確認、必要ならUI/設計を修正。未承認/不明は収集OFF。停止は既存記録の削除ではない。
## 6. 復帰判定
原因解消、全履歴整合、fresh verified usage、lock解除、停止/再開権限、実通信/DB負試験、静的サイト回帰、P01〜04承認、明示GOを記録。実運用・公開は07/08別承認。操作手順は候補であり実環境での実施結果ではない。

## 07-0 現行Time Travel制約（2026-12-07確認）
公式仕様上、Time Travelは同一DBを上書きし、別DBへのclone/forkは不可。隔離復旧を必須とする現在の設計では実データ復旧を実行しない。代替は完全にroute/bindingから切離した同一DBへのin-place復元（破壊的、独立証跡・旧invocation終了・復元後の削除再適用を要求）または明示承認した暗号化短期export/import。いずれも原則/リスクの変更であり承認なしに採用しない。合成データのlocal copy試験は実Time Travelの証拠でない。
