# SET06-5 — 運用処理・設定
Status: SET06-5a MAINTENANCE QA PASS / SET06-5b MONITOR CANDIDATE / QA PENDING / REAL COLLECTION BLOCKED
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

## 06-5a 最終判定
[maintenance run47669629448](https://github.com/airship10may/profile-terawataru/actions/runs/47669629448) success、対象74bb57b、job146145476916。strict型検査・実Miniflare local D1試験PASS。3日分の確定、同一marker再試行no-op・異なるSHA拒否、JST日境界/48h観測猶予、cross-day activity分離、集計SQL異常時rollback、無承認/不正limit/clock逆行/registry重複・SHA不一致拒否、欠落marker/基準sessions metric欠損でraw全体削除停止、保持超過未確定日の再集計拒否、receipt単独掃除3件、107 raw eventsを100+7件に分割、alias cascade・session/visitor3件削除、累計3と確定集計の維持、再掃除0件を確認。破損からの復旧試験は合成データの事前保存値のみを戻したもので本番復旧の保証ではない。初回型不整合修正済み。06-4末尾の通常CI47668776724 success確認。今回の関連CI: Atelier telemetry boundary (local only) 47669629534 success; Atelier telemetry HTTP and D1 (local only) 47669629467 success; Atelier CI (no deploy) 47669629516 in_progress; Atelier telemetry maintenance (local only) 47669629448 success; Atelier Cloudflare PoC (local only) 47669629460 success; Atelier browser to D1 (local only) 47669629545 success。未完了はPASS扱いしない。06-5aは内部adapterまで（実cron/実停止連動なし）。実環境での監視/安全停止連動・実行間clock・履歴registry網羅・並行管理操作の排除・全metric整合・alias/大規模SQL read/write/CPU予算・障害復旧は06-5b〜d/07で検証する。保持期限超過でarchiveBlockedとなった場合の実運用復旧/削除判断を放置しない。実DB・公開Worker・main/staging/prod/実収集未変更。

## 06-5b 監視・停止判定候補
monitor.ts（純粋判定）とmonitor-store.ts（D1内部state CAS）を追加。0003_operational_state.sql候補は初期停止のsingleton・revision・最大16KiBの集計済み数値/固定code JSONのみ（ID・任意textなし）。他adapterとのCAS競合時は失敗、勝手に上書きしない。実計測許可とは別の内部判定であり、06-5cで実adapterへ接続。欠損/破損/DB不達・期限切れ/時刻逆行は許可false。監視間隔5分候補、最大15分の鮮度lease、UTC日境界で前日quotaを流用しない。共有枠は設計値 read5M/write100k/Worker requests100kを使用、80%到達で停止。実account/plan/取得API/遅延/共有枠は07で確認。quota同日逆行は停止。250MB注意/400MB停止（実測または予測）。UTC日別最新sampleを32件以下で保持、29〜31日間のDB物理sizeの正の純増から将来365日線形外挿（保守的シナリオであり保持/費用保証ではない）、29日未満は予測未算出。archive throughは最新連続確定日（JST day-3d）をschedulerが証明する前提、1日遅れ注意/2日停止、未確定削除guardは即停止、集計/削除連続失敗2回停止、raw sweep 26h注意/36h停止、receipt sweep15/30分、残raw24h・receipt30分継続で停止。閾値・leaseは未承認の運用候補で07調整。監視状態は自動解除なし、最新健全sample+明示承認（注意ありなら別途ack）でのみ解除。新規環境も停止から開始。公開API/cron/外部監視未接続、sourceの認証/鮮度/欠測/停止とD1書込の競合は06-5cで実装・検証。read/write予算への監視自体の影響は07。旧raw容量試験は0001/2を維持し0003は独立試験で適用、追加容量は07再評価。

初回run47670359939: strict型検査・monitor 20/20・06-5a local D1回帰PASS。0003の試験用SQL splitterが行コメント内のセミコロンを分割しSQLite構文エラー。コメント除外後に再試験。追加査読: stop/sampleのCAS競合は最新revisionから最大3回再計算（旧stateは書かない）。resumeは競合時に失敗し自動再試行しない。判定のない形だけ正常な破損stateも、許可/解除時に容量/予測/quota/maintenance/警告を再計算して拒否。停止更新失敗そのものは外部kill switchと運用アラートで補う（06-5c）。