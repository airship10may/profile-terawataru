# SET06-2 — D1 repository / ローカルHTTP統合
Status: LOCAL HTTP/D1 CANDIDATE / QA PENDING / REAL COLLECTION BLOCKED
Date: 2026-12-06 JST
## 範囲
06-1の受入済みUIに対応するAPI/DB契約・Worker境界を、既存DDLとprepared SQLを用いて接続する。公開Worker、実D1・実CF rate limiter・法適用・実収集・Frontendは変更しない。
## 実装
- infra/telemetry/d1-repository.ts: D1最小構造型を定義、SQL契約注入（正本session-batch.json/event-insert.sql）、全bind、7 statement/最大20 event statementをD1 batchへ一度に渡す。個別run/手動BEGINなし。返却success/件数/型/ID検証。固定triggerコードのみ409、未知/DB障害/候補衝突は503、内部エラーを露出しない。既にcommit後の応答不達はreceipt/event冪等性で回復。
- event digestは固定配列（visitor hash, session, release, type, page, exhibit, view, detail, section, link, source, displayOrigin, duration, capped）。optional欠落はnull、eventId/receivedAtは除外。exact/semantic aliasが共通digestとなる。全hashをhandlerの最終policy確認前に準備する。DBにはvisitor生ID/IP/UAを渡さない。
- local-only fixture: pinned Miniflare/workerd相当とrolldown bundle、合成時刻・IP・region・policy・scope costのin-memory limiter。fixture headerはテスト用のみ、release Workerから参照禁止。実CFの信頼境界/分散limiterや実環境の費用とは区別。release configは未変更。専用read-only CI。
## 検証
HTTP→handler→service→D1 batch→DB照合。正常/再送・同時登録・異なるvisitor・同一request・全イベント/alias・atomic rollback・期限/grace・policy/origin/unknown release・rate・DB異常。既存70 boundary/51 DB設計試験も回帰。結果はCI完了後に記録。

初回run47660229986はMiniflare v5 fixture設定のenv/exports階層誤りで起動前に失敗。既存D1 spikeのconfig階層へ修正し再試験。アプリ本体・DB変更なし。

再試験run47660336170成功、HTTP→D1正常・異常・並行・rollbackを確認。追加で実HTTP経路のD1 meta（fixture限定集計ヘッダー）、event count quotaでDB前拒否、fixtureのstrict型検査を追加。fixtureの合成ヘッダー/diagnosticsはreleaseに含めない。
