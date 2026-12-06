# SET05-1 — 行動分析・論理データモデル
Status: DESIGN BASELINE / LOCAL COUNTER SPIKE PASS
Date: 2026-12-06 JST
Basis: MIGRATION_01_5.md (合意済みE01〜E07/M08/A01〜A09), MIGRATION_01_6.md (privacy合意、保持未決), MIGRATION_04_4.md (公開gate), src/content/types.ts, src/app/controller.ts。
## 0. SET05作業分割
| SET | 主な成果 | 完了条件 |
| --- | --- | --- |
| 05-1 | 論理モデル・ID/カウンター方針 | 要件対応・正規化・冪等性・局所SQLiteスパイク |
| 05-2 | API・イベント・FE/BE責務契約 | session競合・再送・順序・IDマスタ・validation/rate limit/停止 |
| 05-3 | D1物理設計・migration・容量検証 | DDL/索引/SQL/実ランタイム、staging/prod境界・負試験計画 |
| 05-4 | 集計SQL・保持/削除/復旧・privacy | 指標fixture、保持/削除の本人判断、容量/負荷・運用契約 |
| 05-5 | 統合設計査読・06引渡し | A01〜A09追跡、契約/DDL一致・未決gate明示 |
06-0 UI/UXのモック・本人合意を独立維持。05-1は設計のみ、実DB作成・配信・計測開始なし。
## 1. 論理モデル
| entity | 主キー / 関係 | 責務 |
| --- | --- | --- |
| visitors | visitor_key PK | ブラウザ識別・初回登録/最終活動。実人との対応なし |
| sessions | session_id PK, visitor_key FK | 1回の来訪、開始・最終活動、初回/再訪区分 |
| visitor_events | event_id PK, session_id FK | E02〜E07、型別許可属性、受信時刻、release |
| visitor_counter | singleton PK | 累計登録件数、履歴削除後も保持する非識別集計（提案） |
| daily_metrics | JST date + metric + dimension key (詳細05-4) | 個人IDのない確定日次集計、保持長期案 |
visitors 1:N sessions 1:N visitor_events。visitor_eventsにvisitor_keyを重複保持しない。E01 visitは有効なsessions行1件を正本とする（別visitイベント行を作らず、二重集計防止）。E02 enterはページ単位、入室率はsession distinct。counterは訪問のたびでなく新規visitors登録で+1。daily_metricsは生履歴から集計する派生テーブルで個人ID/セッションIDを含めない。日次uniqueの合算を期間uniqueとみなさない。展示等のマスタは既存原稿と同じGit内のID registryを正本とし、DBで原稿/画像/URLを複製しない。退役IDは再利用せず、release別に許可する版を05-2で決定。
## 2. 属性・ID
- visitors: visitor_key (SHA-256 lower hex64; FEで暗号学的乱数128bit相当UUIDv4を生成、Workerで正規化・hash。生IDをDB/logに保存しない), first_seen_at_ms, last_seen_at_ms。hashは匿名加工情報ではなく照合可能な仮名識別子。認証/本人証明ではない。環境ごとにoriginとDBを分離する。
- sessions: session_id UUIDv4, visitor_key FK, started_at_ms, last_activity_at_ms, visit_kind (first/returning)。同一ブラウザの30分未満の継続活動を1session、30分以上の非活動で新規。タイムスタンプはserver UTC整数ms、同一server nowをtransactionで使用。セッションのcanonical化はWorker/DBで原子的に選択し、FEはタブ間共有を補助とする。競合時は先に確定したsessionへ収束、返却IDを以降使用。既存sessionと異なるvisitorの組合せ拒否、古い再送で別session作成/期限更新をしない。完全なSQL/リトライ契約・長時間連続活動上限の採否は05-2。first/returningはsession作成時点で固定。集計時に現在のvisitor履歴から再判定しない。保持期間後の再登録は新規計上となる提案。
- visitor_events: event_id UUIDv4 (再送固定), session_id FK, event_type enum, received_at_ms (UTC server), release_id (許可済みビルド識別子), page_id UUIDv4（E02の同一ページ重複抑止）, exhibit_id, view_id, section_id, link_id, link_source, display_origin, duration_ms, duration_capped。型別の必須/禁止属性を05-2/3で厳密制約。IDは任意文字列・URL・表示順ではない。view_idはE03時に生成、E04/E05/E07で参照。E03は同一view一件、E07も同一view一件（再送event_id差でも二重計上なし）。detail再開封・section再開封は別イベント。E06 commonは展示文脈optional/展示固有導線とは別、inline/relatedは展示IDとregistry対応。E03 display_origin=auto/selected を区別。計測時間はforeground monotonic clock、hidden/案内/LINK除外。duration上限30分案（長時間はcappedを記録）、実値/上限は05-2で確定。E07欠損は0ではない。順不同到着を許容し、view FKを直接必須にして欠損連鎖を作らない。session所属/イベント形状/registryは受付時検証、未到達view参照はSQLでorphan別計上。E05 detailとの対応粒度とE06 view文脈は05-2確定。
- visitor_counter: id=1, total_registrations INTEGER >=0。通常運用でリセット・減算しない。COUNT(visitors)毎回実行案は保持期限・削除で数が減り全件走査になるため不採用。初回insertのAFTER INSERT triggerでsingletonを+1（同一SQL transaction）。INSERT ... ON CONFLICT(visitor_key) DO NOTHING; SELECT total... をD1 batchへ。登録有無とセッション確定も同じtransactionに収める方向で05-2検証。先行SELECT判定から別UPDATEしない。singleton欠落はABORTして登録も不成立。DB読み取り失敗はcounter非表示。集計は登録数であって人の数ではない。訂正/不正登録・本人削除時の方針は05-4/06-0本人確認。
- daily_metrics: 日付とmetricと明示dimension (展覧/導線/節等) のみ。件数/分母分子/滞在分布等の必要最小限、個人識別子なし。event日別活動とsession開始日cohortの分析を区別。日跨ぎ・遅延イベント・削除前確定・再計算・中央値集計は05-4。
## 3. セキュリティと保持
収集default OFF。地域・法令適用・許可条件・本人設定を満たす場合のみ有効。サーバで受付条件を再検証。API公開は認証なしの登録/計測だけ、分析・削除管理は公開しない。IDは認証情報ではない、第三者による削除を防ぐ本人確認手順は05-4で定義。生IP/UA/指紋/入力/URL/referrer/秘密をDB/logに保存しない。opt-out後は生成/送信/queue/retry停止とタブ同期、既存ID消去・削除依頼の連携は05-4で確定。生イベント/セッション記録から365日、visitor最後の活動から365日、日次集計長期、ログ7日という01-6提案を維持（承認済みではない）。期限削除・利用不要時削除・復旧後再削除、関連レコードの順序と集計確定は05-4。親削除で関連生履歴を消す方針、通常期限処理の個別削除を集計前にcascadeさせない。期限後も集計済みカウンター維持は提案。
## 4. 物理設計への引渡し
D1 SQLite (FK enforcement/atomic batch/trigger)、ORMなし、prepared statement。PK/visitor activity・session start・event session/time・受信時刻・必要な部分一意index候補を05-3でquery plan/容量/実書込数に基づき選択。過剰indexを避ける。Free上限1DB 500MB、5GB/account、100 bind/query、50 queries/invocation、D1 batchは各SQLに制約。書込にはindex更新も計上。100sessions/day×20events×365日=73万件（想定で実測なし）、仮に200〜500B/eventなら146〜365MB＋別表、容量を05-3で計測。保持承認・負荷試験前に収集開始しない。別staging/prod DB、binding名DB共通、実DB作成は05-3以降の明示作業。
## 5. スパイクと品質ゲート
docs/design/counter-spike.sql と tests/design/test_counter_model.py は局所的なSQLite設計スパイク（最終DDLではない）。新規・再送・並行・削除・singleton異常・transaction rollbackを試す。D1実環境のbatch/trigger/メタ費用は05-3/07で別検証。A01の設計、A02〜A09の詳細契約を後続へ。04のmain/公開/権限/認証/資材保全gateを継承。source/UI/Worker本体・main・Cloudflare変更なし。
## 参照
https://developers.cloudflare.com/d1/sql-api/sql-statements/
https://developers.cloudflare.com/d1/sql-api/foreign-keys/
https://developers.cloudflare.com/d1/worker-api/d1-database/
https://developers.cloudflare.com/d1/best-practices/query-d1/
https://developers.cloudflare.com/d1/best-practices/retry-queries/
https://developers.cloudflare.com/d1/platform/limits/
https://developers.cloudflare.com/d1/platform/pricing/

## 実測
run47645110360/job146068129654 success、SQLite局所8/8 PASS。新規/同一ID再送、同一ID24並行登録、6種類36並行登録、削除後再登録（提案挙動）、singleton欠落、transaction rollback、不正時刻、整数overflow。D1上の検証ではない。論理モデルは設計基準として05-2へ、物理DDL/API契約/保持承認は後続。通常CIは別runで進行中。
