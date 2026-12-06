# SET05-3 — D1物理設計・容量検証
Status: CANDIDATE SUBMITTED / CI pending
Date: 2026-12-06 JST
Basis: 05-1/05-2, retention proposal pending. Source/UI/main/staging unchanged.
## 1. 物理構造
migrations/0001_telemetry.sql は適用候補。visitor_counter、visitors、sessions、session_open_receipts、visitor_events、event_aliases の6表。daily_metricsは05-4で別migration。counterはJS safe integerまでの一意加算trigger。visitorsにcurrent_session_id pointerを追加し全session scanを避ける。first_session_idは履歴削除後の再訪判定用。sessionsに所有者複合unique、receiptに複合FK。親削除cascade、session削除時pointer解除。期限処理は05-4で集計/削除順確定前に実行禁止。生ID/IP/UA/URLなし。ID形式・release registryはWorkerで厳密検証、DBで必須/禁止属性/範囲/型/FK/一意性を防御。
- visitor_events はsemantic_key generated virtual column + partial unique(session_id,semantic_key)。enter/page、view、duration/view、detail/detailId。detailIdは一開封を指すため今回一意性を追加。別の実開封では新ID。payload_digestはeventId/受信時刻除外、session/release/全属性を正規化してhash。exact IDでもdigest比較、意味上同一の別IDはevent_aliasesにのみ保存（後のID再利用を防止し、観測件数には加えない）。aliasは元event削除時cascade。実際の重複率・追加書込コストは07。既存view/detailとの文脈相違は拒否、後着矛盾・親欠損は05-4集計で除外/別扱い。全JSON/registry検証後にのみrepository実行。
- index: visitor last_seen、session start、複合所有者、receipt session/received、event session/received/partial semantic、alias parent。分析は期間を絞る。細分化index追加は実query planで判断。
## 2. 書込
docs/design/session-batch.json はD1 batch 7 statements、すべてbind。?1 visitor hash, ?2 requestID, ?3 server now, ?4 server generated candidate sessionID, ?5 request digest。受付前の時刻範囲とhash検証必須。receipt conflict triggerで全体abort。同一receiptはactivity更新なし。counter missing/empty応答は成功にしない。session候補IDは暗号学的乱数、既存ID衝突は停止。時計逆行はmaxで後退させない。
docs/design/event-insert.sql は1event=1 statement（17 bind、最大20 statementsを一括batch）。セッション所有/期限をSQLで照合、triggerでexact/semantic conflict abort、duplicateはRAISE(IGNORE)、RETURNING行数でaccepted/duplicate区分。durationのみactivity延長なし。新規eventが同一batch内で複数でも受信時刻共通でactivity更新は一回。D1 batch結果・atomic rollbackをlocal bindingで確認する。直接手動BEGINをD1で使わない。D1のFree 100 bind/query・50 query/invocation内。ローカルmetaはクラウド実測・課金値ではない。
## 3. 容量
合成5,000session/100,000events、2,000時点との差から1sessionあたりbytesと365日100/500session/dayの外挿。すべて別visitorの保守的条件、20events/sessionの混合型、短期receipt削除、aliasなし、daily_metrics未作成。SQLite file/page計測はD1実DBサイズと同一ではない。500MBの上限・運用余裕・日次書込上限を05-4で照合し保持を本人判断。index/alias/日次集計/削除負荷を加味し、収集開始前に実環境で少量メタ計測（大規模負荷はlocalのみ）。
## 4. 環境境界
今回migration候補をGitへ保存し、CIでSQLiteおよび固定Miniflareのlocal D1 bindingを試験。Cloudflare本体へのDB作成/適用/Worker binding/権限変更なし。05-4/05-5で保持・集計DDLを確定してから、07でstaging実DBのみ少量合成試験、production DBは公開前の明示工程。別DB ID、同名DB binding、対象environment/name/id/空schemaを管理APIで事前照合、誤対象で停止。D1 Free/paidの変更なし。個別Worker tokenの別Worker/DB/binding負試験未実施、恒久token禁止継続。
## 5. 参照
https://developers.cloudflare.com/d1/worker-api/d1-database/
https://developers.cloudflare.com/d1/platform/limits/
https://developers.cloudflare.com/d1/platform/pricing/
https://developers.cloudflare.com/d1/best-practices/retry-queries/
https://developers.cloudflare.com/d1/best-practices/use-indexes/

## Attempt 1
run47646603500/job146072888056 SQLite 32/32 PASS、100,000 events容量実測、integrity_check OK。40,000 events/2,000sessions 21,643,264 bytes、100,000 events/5,000sessions 54,153,216 bytes、増分10,837 B/session。365日×100/day=395,537,749 B、500/day=1,977,688,747 Bの外挿。aliasなし、集計なし、SQLiteローカル値。500MBの80%付近に達するため余裕を別評価、365日無条件保証不可。D1 local job146072887853 は固定Miniflare5 betaの旧API形式（modules/script/d1Databases top-level）を拒否、SQL到達前に停止。上流commit2194f88 config/v4-convert.ts のenv/manifest構造に従いworkers[].configへ修正。別途、候補UUIDが既存旧sessionと衝突した場合のpointer誤更新を防ぐ条件と負試験を追加。再実行結果待ち。

Attempt 2 run47646808651: Miniflare config.type は固定版のschemaでは不要で拒否。SQL到達前停止。typeのみ除去して再試験。
