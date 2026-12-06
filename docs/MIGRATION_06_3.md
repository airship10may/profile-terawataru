# SET06-3 — FE計測基盤
Status: SET06-3c OBSERVER QA PASS / SET06-3 COMPLETE (LOCAL) / SET06-4 READY / REAL COLLECTION BLOCKED
Date: 2026-12-06 JST
## 作業分割
06-3a: storage + transport（今回）。06-3b: coordinator（eligibility, generation, session lifecycle, 40件queue/20件batch/2秒flush, stop/abort/跨tab再読込, pagehide keepalive）。06-3c: E01〜E07 observerとhook契約・可視時間・遷移/回帰、統合査読。06-4で既存controller/UIに接続。src/app/public-entry.tsはまだ変更しない。
## 06-3a
- 計測専用IndexedDBを案内保存と分離。readwrite単一recordでstop/IDを扱い、同一origin並行取得は同じUUID。未設定を許可済みとは扱わず、coordinatorのserver eligibility成功後だけacquire。停止時はIDを除去し設定を永続化、再許可時はIDなし・再eligibility後の新ID。P02の条件付きcredentialなしを維持。既存DB履歴の削除ではない。生成失敗・storage拒否/破損・timeoutで失敗、勝手な初期化なし。停止処理中は当該tab内即時停止、commit後のBroadcastChannel通知（識別子なし）。通知は再読込トリガーであって正本ではない。次工程で送信/再送前の永続設定とID一致・世代の確認必須、BC不可/中断時の定期再読込、停止通知即abortを実装。永続化失敗時は現tab停止しUIへ失敗を返す。全tab永続停止を保証しない。
- Transport: 同一origin相対path、GET eligibility識別子なし、POST前の許可callback必須、credentials omit/no-store/redirect error/no referrer、固定JSON、16KiB、1inflight、3s timeout、最大2 retry（timeout/429/503のみ）、monotonic age budget 120s、429 Retry-After>30sなら早期再送せず中止、keepalive一回のみ。ネットワーク例外（timeout以外）は再試行しない既存契約、HTTPエラー/応答型異常は停止。response最大4KiB、成功DTO厳格、エラー本文/IDをログに出さない。caller abortとtimeoutで中断を試みる（到達済み処理は取消不能）。queue/expiry/coordinatorは次工程。
- 専用read-only CI: strict型検査（試験含む）、Vitest fake fetch、Chromium実IndexedDBの2tab/24並行acquire、停止persist/再許可・破損/拒否。実API通信・既存UI/main/staging/prod/実DB変更なし。テストfixtureは外部通信しない。実機/全ブラウザは07。

初回frontend CI run47661207262成功（storage実ブラウザ含む）。自己査読で停止を書いたtabのメモリ停止ラッチが別tab再許可後も残る点を修正。正常commit後はDB正本へ戻し、未commit/失敗時のみメモリ停止を維持する。再許可tab切替/再読込なし、BCなしのIDB再読込を試験に追加。POST許可callbackの例外/abort/3s待ち上限もfail-closedにして秘密情報を伝播せず、未送信のまま終了。06-3bで通知を受けた実行世代停止・再取得制御を組む。

## 06-3a 最終結果・引渡し
[run47661371179](https://github.com/airship10may/profile-terawataru/actions/runs/47661371179) success、対象d627760、job146119425770。strict型検査・Vitest 28/28 PASS。Chromium実IDBの同一origin 2tab/24並行取得・停止永続化/再読込・別tab再許可時新ID/再読込なし同期・BC不可時のDB照合・破損/拒否fail-closed PASS。transport fake fetchで同一body再送、gate再評価、上限/timeout/429/503/abort、HTTP/応答異常、age・keepaliveを確認。前回06-2通常CI run47660514500成功確認。今回関連CI: Atelier Cloudflare static candidate (no deploy) 47661371221 in_progress; Atelier CI (no deploy) 47661371171 in_progress; Atelier telemetry frontend (local only) 47661371179 success; Atelier telemetry boundary (local only) 47661371497 success。未完了runは合格扱いしない。
06-3bへ引渡す：実行世代（通知/stop/再許可/セッション切替）で非同期結果を無効化。eligibility前にIDを作らない、各POST/再送時に正本IDBを再読込し当該visitor一致を確認、停止失敗をUIに通知し現tab停止、通知欠損時の定期再読込、1inflight・queue上限/年齢・120秒以内の再送、セッション再確立、pagehide/bfcache・keepalive、counterは入口の一回目の確定値だけを渡す。E01〜07 observerは06-3c。現時点ではcoordinator/observer/controller/UI未接続のため実際の計測は開始しない。実機/全ブラウザ、公開法要件、実CF環境は後続。

## 06-3b coordinator候補
- default disabled、明示的にenabledかつbuild SHAが妥当な時だけstart。IDB読込→停止なら通信なし→eligibility→ID acquire→毎POST正本確認→session→active。実行世代とAbortControllerで古い結果・queue無効化。通知は即時失効、正本再読込、2秒tickで通知欠損補助（停止中も設定確認のみ）。保存失敗は当該tab停止/失敗状態、明示再許可のみ復帰。実サーバ到達済み処理は取消不可。
- メモリqueue40（inflight含む）、batch20/16KiB、古い未送信破棄、2sまたは満杯、120s期限、1inflight。送信payloadは固定、各retry直前にIDB/世代/年齢/idleを照合。409で旧session/queue破棄、次実操作で再登録、未知障害は停止。通常idle30分、durationのみ2分猶予、受理済み非durationを確認できる場合のみ保守的に活動時刻更新。heartbeatなし。idle時はonSessionEnding hookで旧view確定機会、旧batch最大1回→再確立。送信中は旧queueを破棄する安全側の縮退（未達許容）。
- counterは初回の成功値のみ、入口開始4.82s未満・入口閉鎖前。再確立/再許可で更新しない。停止で破棄。pagehideはinflightなし時のみ正本照合して最後のkeepalive一回、inflight中は中断/破棄。pageshowは世代更新、新session論理request（サーバ側canonical）。destroyでabort/timer/unsubscribe/storage close。非同期IDBがpagehideで完了しない場合は未送信許容。observer/controllerは06-3c/06-4。
- fake fetch/IDB fixture、strict tsc。既存製品UI・公開Worker・実収集は未接続。追加検証後結果記録。

06-3b自己査読追記: 通知欠損で初回登録中にIDが変化した場合もcounterを再提示しない、初回pageshowは無視（suspended/hiding復帰のみ）、observer終了hook中の世代変更を再確認、clock異常で停止、非scalar/未知type/長すぎる文字列をqueue入口で拒否。2秒flush・旧duration猶予/超過・ID変化・通知後の遅延応答を追加試験。観測器のregistry照合と正確なevent shapeは06-3cで確定。

追加試験run47662098968で54件中53件成功、1件失敗。失敗はmockResolved/ImplementationOnceで上書きしたfetchがfixtureの手動calls配列に記録されないためのテスト参照誤り。Vitestの全fetch mock.callsへ照合先を変更（期待する再登録先ID/初回counter非表示の条件は維持）。実装ロジック変更なし。再試験で判定する。

## 06-3b 最終結果・引渡し
[run47662177276](https://github.com/airship10may/profile-terawataru/actions/runs/47662177276) success、対象11520ae、job146121974454。strict型検査・Vitest 54/54（transport28＋coordinator26）・実Chromium IDB 2tab/24並行回帰PASS。初回/遅延/停止/再許可、ID変更・通知欠損・保存失敗、40件上限/inflight不変/20件batch/2秒flush/120秒期限、30分idle・旧duration猶予、409後の実操作再確立、pagehide keepalive/abort・pageshow復帰・destroyを確認。追加試験の参照不備修正後全合格。06-3a通常CI/static候補も成功確認。今回関連CI: Atelier CI (no deploy) 47662177248 in_progress; Atelier Cloudflare static candidate (no deploy) 47662177284 in_progress; Atelier telemetry boundary (local only) 47662177298 success; Atelier telemetry frontend (local only) 47662177276 success。未完了runはPASS扱いしない。
06-3cではobserverを独立実装し、確定遷移E02〜07（E01はsession API）、generation変化時のview/detail再生成、可視時間・pause/resume・pagehide直前のduration確定、registryの厳密照合、初回enter一回と遡及なし、例外隔離を検証する。controllerへの接続は06-4。既にdispatch済みリクエストを取り消す保証なし、pagehide時のIDB/keepaliveはbest effort、BC不可時は送信前読込と定期読込で補う。実ブラウザ統合/実端末/法令・公開ゲートは残る。main/staging/prod/実DB/実計測は未変更。

## 06-3c observer候補
- 独立observer.tsとruntime.tsを追加。UI確定遷移（screen/exhibitId）、ユーザー開封、信頼済みanchor click/auxclick、visibility、pagehide/pageshow、destroyをhook契約化。public-entry/controller/コンポーネントは変更なし。registry stable ID照合、共通/関連/inline contextのみ、自由文字列/URLを送らない。E01は既存session、E02入室一回、E03 auto/selected/resume、E04実開封、E05閉→開の本人操作、E06 link、E07 view終了。表示中のroom/detailだけperformance.now積算、guide/links/privacy/hidden pause、0と欠測区別、30分cap。late登録はresumeのみ、既存detailの新detailIdは親E04を捏造せずorphan扱い。失効時は旧context破棄、正常idleでは旧durationを先に確定。pagehideは終了→最後のbest effort、bfcache resume、destroyで終了/cleanup（配信は保証しない）。
- Coordinator.activityの戻り値をcurrent generation利用可否とし、idle更新中に旧sessionへ新規操作を誤投入しない。renewing latchで二重終了抑止。runtimeが状態通知/終了hookをobserverへ接続。イベントhook呼出は表示確定後、実DOMへの接続・userInitiatedの取得とtoggleの初期化抑止・ID mappingは06-4で検証する。テストは合成状態・既存state reducer・模擬API、実データなし。

初回run47662801487のstrict型検査でJSON推論によるsectionIdのunknown型を検出し、文字列判定を追加。追加査読で初回案内中のlate activationのauto区別、clock異常時も確定UI状態/hidden/pagehideを保持、sessionEndingのfinally処理を追加。runtime→実transport→backend eventsInputによる全6イベント種別の契約照合を追加（D1未接続のfake fetch、実DB結合は06-2で検証済み、製品全体は07）。

## 06-3c 最終結果・06-4引渡し
[run47662965829](https://github.com/airship10may/profile-terawataru/actions/runs/47662965829) success、対象6bb36a4、job146124453007。strict型検査・Vitest 71/71（transport28、coordinator26、observer/runtime17）、Chromium実IndexedDB 2tab/24並行回帰PASS。実state reducer→observer、初回/再訪/案内途中late activation・移動・詳細再開・section/全link source、無効ID/非信頼操作、0/上限/foreground積算、停止/再許可/idle旧duration/新generation、pagehide/bfcache、例外隔離、runtime→transport→BE eventsInput全6種の検証成功。初回型検査不備は修正済み。06-3b通常CI/static候補成功確認。今回関連CI: Atelier CI (no deploy) 47662965802 in_progress; Atelier Cloudflare static candidate (no deploy) 47662965881 in_progress; Atelier telemetry boundary (local only) 47662965857 success; Atelier telemetry frontend (local only) 47662965829 success。未完了runをPASS扱いしない。
06-4は06-0改訂4の承認済みUIを実コンポーネントに統合する工程。分割候補: 06-4a guide/card位置・文言・三角動き、06-4b entrance counter（初回登録前後値・380ms roll・deadline/skip/reduced motion・欠測----）、06-4c Privacy室内限定/transparent/2collapse/停止設定/既存focus契約、06-4d controller/runtime hook実DOM統合と回帰。observerのhookは確定dispatch後のstate+registry IDを渡し、初期再描画・programmatic details toggle・二重clickを除外。native details の開閉と実操作の因果、trusted anchorのclick/auxclick、privacyの排他・focus、visibility/pagehide/pageshow/destroyの後始末、ready前の遡及なしを実ブラウザで検証。旧sessionに投入しないactivity戻り値を利用する。registryは現在の承認済みcontentSha256、改訂原稿を採用する際はmanifest/hashとregistryを更新しIDを維持。default disabled、実サーバ許可条件未承認・本番収集OFF、実D1/公開Worker/デプロイ・法令・保持・削除方針の最終判断は後続。第三者査読・実機未実施。main/staging/prod/実DB/実計測は未変更。

06-4の実装記録は[MIGRATION_06_4.md](MIGRATION_06_4.md)。
