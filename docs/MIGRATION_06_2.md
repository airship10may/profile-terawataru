# SET06-2 — D1 repository / ローカルHTTP統合
Status: LOCAL HTTP/D1 QA PASS / SET06-2 COMPLETE (LOCAL) / SET06-3 READY / REAL COLLECTION BLOCKED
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

## 最終検証・引渡し
[run47660514374](https://github.com/airship10may/profile-terawataru/actions/runs/47660514374) success（9f58432、job146116732493）。fixture/adapterのstrict型検査PASS、Miniflare v5 local Worker HTTP 56 requests PASS。6並行distinct requestで同一visitor/session・初回true一件、6並行exact retryで応答一致、別visitor加算後のsnapshot固定、6種イベント＋common/relatedリンク、exact/semantic alias、異内容/所有者/親矛盾の409、途中失敗のbatch rollback、30分idle・E07猶予、20件batch、region/disabled/origin/unknown release/期限/limit/DB欠落503。120event/visitor/minを重複込みで消費し超過をDB前拒否（fixtureの固定窓）。HTTP実経路meta: registration 7 queries/15 reads/14 writes、20新規enter 20 queries/140 reads/103 writes（実時刻でactivity更新を含むfixture）。単純50session/day×117writes=5850 writes/day参考。旧設計の114と差はfixtureの更新時刻等による。実cloud課金・負荷・分散rate保証ではない。DDL変更なし、06-1aの203.7MB推計維持。前回06-1c 70 boundary、51 SQLite/local D1は既存基準、今回境界run47660229841成功。関連CIの最終確認時: 9f58432: Atelier telemetry HTTP and D1 (local only) 47660514374 success; Atelier CI (no deploy) 47660514500 in_progress; Atelier Cloudflare PoC (local only) 47660514428 success / 61246d9: Atelier CI (no deploy) 47660229810 in_progress; Atelier telemetry HTTP and D1 (local only) 47660229986 failure; Atelier telemetry boundary (local only) 47660229841 success; Atelier Cloudflare PoC (local only) 47660230043 success / 16830f3: Atelier telemetry boundary (local only) 47659627595 success; Atelier DB design (SQLite and local D1) 47659627537 success; Atelier Cloudflare static candidate (no deploy) 47659627532 success; Atelier CI (no deploy) 47659627525 success。未完了runはPASSとしない。
次工程06-3: frontend telemetry core（eligibility、IndexedDBの許可/ID原子的管理、tab同期、queue/retry/timeout/非ブロッキング、E01〜07のobserverとfake transport）。06-4で承認済みUI統合。実CF IP/region・rate binding/manifest、adapter実行上限、実運用ログ/保持/法令/権限、実D1 binding・migrationは06-5/07以降のゲート。ローカルfixtureをreleaseに含めず、公開Worker、main、Staging、prod、実DB、実収集は未変更。第三者査読未実施。

06-3の実装・試験記録は[MIGRATION_06_3.md](MIGRATION_06_3.md)に移管。
