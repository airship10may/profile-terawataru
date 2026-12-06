# SET06-1 — BE契約確定・Worker骨格（実装前レビュー）
Status: PRE-IMPLEMENTATION REVIEW / UI APPROVED / P01–P03 DECISION PENDING / CODE NOT STARTED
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
