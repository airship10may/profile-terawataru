# SET06-3 — FE計測基盤
Status: SET06-3a STORAGE/TRANSPORT CANDIDATE / QA PENDING / REAL COLLECTION BLOCKED
Date: 2026-12-06 JST
## 作業分割
06-3a: storage + transport（今回）。06-3b: coordinator（eligibility, generation, session lifecycle, 40件queue/20件batch/2秒flush, stop/abort/跨tab再読込, pagehide keepalive）。06-3c: E01〜E07 observerとhook契約・可視時間・遷移/回帰、統合査読。06-4で既存controller/UIに接続。src/app/public-entry.tsはまだ変更しない。
## 06-3a
- 計測専用IndexedDBを案内保存と分離。readwrite単一recordでstop/IDを扱い、同一origin並行取得は同じUUID。未設定を許可済みとは扱わず、coordinatorのserver eligibility成功後だけacquire。停止時はIDを除去し設定を永続化、再許可時はIDなし・再eligibility後の新ID。P02の条件付きcredentialなしを維持。既存DB履歴の削除ではない。生成失敗・storage拒否/破損・timeoutで失敗、勝手な初期化なし。停止処理中は当該tab内即時停止、commit後のBroadcastChannel通知（識別子なし）。通知は再読込トリガーであって正本ではない。次工程で送信/再送前の永続設定とID一致・世代の確認必須、BC不可/中断時の定期再読込、停止通知即abortを実装。永続化失敗時は現tab停止しUIへ失敗を返す。全tab永続停止を保証しない。
- Transport: 同一origin相対path、GET eligibility識別子なし、POST前の許可callback必須、credentials omit/no-store/redirect error/no referrer、固定JSON、16KiB、1inflight、3s timeout、最大2 retry（timeout/429/503のみ）、monotonic age budget 120s、429 Retry-After>30sなら早期再送せず中止、keepalive一回のみ。ネットワーク例外（timeout以外）は再試行しない既存契約、HTTPエラー/応答型異常は停止。response最大4KiB、成功DTO厳格、エラー本文/IDをログに出さない。caller abortとtimeoutで中断を試みる（到達済み処理は取消不能）。queue/expiry/coordinatorは次工程。
- 専用read-only CI: strict型検査（試験含む）、Vitest fake fetch、Chromium実IndexedDBの2tab/24並行acquire、停止persist/再許可・破損/拒否。実API通信・既存UI/main/staging/prod/実DB変更なし。テストfixtureは外部通信しない。実機/全ブラウザは07。

初回frontend CI run47661207262成功（storage実ブラウザ含む）。自己査読で停止を書いたtabのメモリ停止ラッチが別tab再許可後も残る点を修正。正常commit後はDB正本へ戻し、未commit/失敗時のみメモリ停止を維持する。再許可tab切替/再読込なし、BCなしのIDB再読込を試験に追加。POST許可callbackの例外/abort/3s待ち上限もfail-closedにして秘密情報を伝播せず、未送信のまま終了。06-3bで通知を受けた実行世代停止・再取得制御を組む。
