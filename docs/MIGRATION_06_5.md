# SET06-5 — 運用処理・設定
Status: SET06-5a MAINTENANCE CANDIDATE / QA PENDING / REAL COLLECTION BLOCKED
Date: 2026-12-07 JST
## 作業分割
- 06-5a 集計/期限削除の内部adapter・local D1試験。
- 06-5b 容量/共有quota監視と停止判断・運用状態管理。
- 06-5c 実環境向けadapter/設定候補（release registry、region/IP、rate/kill switch、cron・権限）とローカル検証。
- 06-5d 運用・隔離復旧・保持/法令gateの手順と統合査読。実環境の作成/変更、実収集、公開承認は07/08に分離。
## 06-5a 候補
既存正本DDL、analytics.sql、retention-batch.jsonを再利用。maintenance.tsは公開endpoint/cronなし、信頼済み内部operatorの明示approvedが必須（収集可否とは別）、registry unionの構造/重複/正確なbyte SHA照合、履歴網羅性は管理者の承認記録が前提。JST 1日、観測終了day+3d以降、同一marker+SHA+sessions metric確認で既存日no-op、異なるdigest/不整合停止、期限超過で未確定の日は不完全rawから捏造しない。atomic marker+集計、失敗rollback。時計逆行はadapter内拒否（実行間の永続時計チェックは後続）。receipt 5分、raw 365日、各step最大100（cascade/SQL readは別）、収集停止と保持処理の権限を分離。未確定の期限超過rawを検出すると全raw sweepを停止しstopRequired、receipt単独掃除は可。4step同一batch、削除件数はRETURNING定数だけ、IDを返さない。残量はexistsで返却、無限ループなし。累計/集計維持。別実行の競合/高負荷/長期滞留・DB枠・schedulerの運用は後続。
ローカルMiniflare実D1で正本DDL・SQLを使う専用CI。合成日付/IDのみ。初期計測OFF、365日・250MB/400MBは条件付き開発基準。実データの保持/削除/法適用・個別削除台帳の最終承認未了。実DB作成・デプロイなし。

初回run47669485369はstrict TS2366（batch catchの明示return不足）で試験開始前に停止、return failへ修正。追加査読: markerのみ存在しsessions metricが欠落する破損状態もraw削除前の全体guardで拒否。試験内の欠損修復は事前に採取した合成snapshotの完全な値の戻しに限る（運用時の時計巻戻し・snapshot再作成は許容しない）。なお単一内部adapterを前提とし、別管理者による並行DDL/手動改変との競合・全metric完全性の照合は運用ゲートに残す。
