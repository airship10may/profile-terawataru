# SET07 総合検証計画（候補）
Status: LOCAL/READ-ONLY VALIDATION THROUGH 07-4 COMPLETE / REMOTE ACCEPTANCE BLOCKED / 07-5 NOT READY / LIVE COLLECTION BLOCKED
06完了後、以下の順序で評価。実環境の書込み・新規リソース作成・デプロイは各対象/費用/権限確認と承認後のみ。main/production不変更。
| SET | 対象 | 完了条件 |
| --- | --- | --- |
| 07-0 | 現状と阻害要因 | feature SHA固定・全CI readback・実account plan/共有利用枠・D1/Worker inventory、静的候補と動的未接続を区別。sourceの正確な上限/鮮度が得られない場合は方針再設計・承認まで収集OFF |
| 07-1 | 費用・性能・容量 | 50/day×20、代表2k/5k sessions、0001〜4、alias/guard/monitor/cron追加分、daily/31day report、実D1 rows/meta、CPU10ms・50query等の現行制約、共有枠80%と異常流量。無料枠を保証できない場合は有効化しない |
| 07-2 | 設定・隔離環境 | 環境別ID/最小権限/認証token分離・deny negative、D1 migrations・release registry、rate binding delta、Cron/provider、no-deploy manifestを実configへ。初期すべてOFF、staging合成データだけ、production独立 |
| 07-3 | A01〜A09動的統合 | 実Worker/DB、全UI・全12link・trusted操作、2tab、retry、region/unknown、503/429、stop race、bfcache/実離脱、storage拒否、長session欠測、default off/通信ゼロ。実端末とアクセシビリティ含む |
| 07-4 | 運用・復旧 | Time Travel隔離試験、復旧点/期限/独立台帳の条件、archive全metric/registry履歴、lock残存/旧実行停止、clock、通知、外部kill switch/伝播、再開権限。合成記録のみ |
| 07-5 | 受入・独立査読 | P01〜04、実機、04-4 C01〜07とA01〜09、全証跡/未解消項目、公開許可前のGO/NO-GO。静的公開可否と計測開始は別判定 |
08は公開先切替、DNS、旧公開停止、Private化、計測開始を各承認に分離。07の合格は自動公開承認ではない。

実施記録：[MIGRATION_07.md](MIGRATION_07.md)。07-0 inventory、07-1 full-year local、07-2 offline config、07-3 all-hook local、07-4 synthetic copyを完了。実環境条件を合格扱いしない。07-5未着手。