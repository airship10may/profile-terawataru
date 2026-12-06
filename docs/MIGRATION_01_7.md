# SET01-7 — 移行方式・ロールバック
Status: DESIGNED / SET01-8 READY (2026-12-06 JST)
Basis: SET00 frozen main c5b5ed1410c82ceca4e81a45822999c582022f91, release run 47611101889, BASELINE_V1_1_0_MANIFEST.json; 01-1〜6。01-6の保持365日提案は未承認のまま引継ぐ。
## 1. 移行方式
現行GitHub Pagesを稼働させたままCloudflareを別環境に構築し、静的移行→動的追加→検証→本番切替の順。異なるorigin間の切替でありDNSを付け替えて旧github.ioを引き継げるわけではない。旧公開先の維持・切替とCloudflare内のversion rollbackを分離。
| 工程 | 変更 | Gate |
| --- | --- | --- |
| 02 | Staging保護、設定/権限確認。必要時に本人へ.com名称・価格・購入判断 | 未認証から閲覧できない。prod公開経路はまだ有効化しない |
| 03 | v1.1.0同等静的資材をStagingへ | 00の回帰・asset・HTTPS/OGP検査、環境差分のみ許容 |
| 04 | CI/CD・承認・prebuilt昇格・復旧検証 | 01-4のC01〜C07、実行経路の確立 |
| 05/06 | DB/API・UI（06-0合意）・計測 | DBは環境分離、production収集default off |
| 07 | 統合QA、法令・保持方針確定、staging復旧リハーサル | P0/P1なし、旧機能維持、失敗時閲覧継続 |
| 08a | 本人による最終SHA・公開承認、prod用設定と候補照合 | 10may.net取得済み、HTTPS、承認・権限・復旧資材確認 |
| 08b | Cloudflare本番に静的互換版（計測off）を用意し承認済みv2を配信、疎通後に計測を別判断で有効化 | 新URL・全展示・実機・privacy・API・旧資材復旧を確認 |
| 08c | 本人管理の外部リンク更新、新旧並行期間 | 24時間を初期目安とするが固定SLAではない。異常なし/本人確認。十分な観測ができない場合は延長 |
| 08d | 本人の別承認で旧Pages停止・旧workflow無効化・repo Private化 | 新URL/復旧手段/Private化後CIを確認、旧URL廃止によるリンク切れを了承 |
| 09 | 引継ぎ・日常監視・定期復旧確認 | 証跡・手順・権限・保管期限の明記 |
- 08bの静的互換版は同一prod Worker上に置く承認済みv1.1相当のCloudflare向けbuild。新origin/base path/canonical/OGP等に対応し、APIなし・計測なし、既存静的体験を維持。通常公開版と混同しない。D1の破棄や変更なしで昇格・復旧できる形を優先。公開開始に伴うURL案内は別承認。候補資材の保全は04で実装。
- 既存Pagesを停止前に公開変数false、進行中runなしを確認。旧URLを先に停止しない。旧URL維持用repo等を勝手に作らない。GitHub Free privateではPagesの継続ができないため、Private化は事実上の切替確定点。旧公開への復帰のためにrepoを再公開する操作は禁止（本人の別判断のみ）。
- 旧originのlocalStorageは移行しない。案内が再表示される。過去の来訪履歴は存在しないため、新規計測をゼロから開始。新旧のデータ移行ETLなし。
## 2. ロールバック判断
| 障害 | 初動 | 復旧 |
| --- | --- | --- |
| 計測API/DB障害、429/枠超過 | 計測停止、表示非ブロック | 修正・QA・再承認、DBをむやみに戻さない |
| UI/JS/静的画像不具合 | 新規配信停止、前版にrollback | Worker version（code/assets/bindings）を100%へ戻す。互換性確認 |
| 初回v2の不具合 | 計測停止、静的互換版を配信 | 同じ新URL上でv1.1相当へ縮退、旧Pages維持中は旧URLも案内可能 |
| DBスキーマ不整合 | 書込停止、前方互換を確認 | 非破壊の修正migration優先。破損時のみ承認付きD1復旧 |
| DNS/TLS/Access/WAF不整合 | 該当環境の変更停止 | 設定差分/直前状態を復元、HTTPS・迂回経路を再確認 |
| 秘密漏洩/誤環境操作 | token失効・書込停止・影響隔離 | 調査/必要な通知・再発防止・再承認。単純rollbackでは秘密を復旧しない |
- Workers version rollbackはcode/assets/bindings等を戻すが、D1の中身・DNS/Access/WAF設定を自動復元しない。binding先リソース削除/変更によりrollbackできない場合がある。Cloudflareのversion保持は30日経過後も直近100versionおよび現行deployを例外として保持する仕様（2026-12-06公式仕様を再確認。ロールバック可能なのは直近100version）。rollback可能範囲は実地確認し、履歴だけに依存しない。新旧ページからのhashed asset/API version skewも07で検証。小規模なため初回は承認済み100%切替を採用し、段階的traffic splitは行わない。
- release artifactは承認SHA、全file digest、Worker version ID、DB schema version、設定差分、実行IDと時刻を紐付け。検証済み静的互換版と直近正常版を期限に依存しない非公開の保管先へ保存。保管先・実データ配置は04/09で確定（secretや生イベントをartifactへ含めない）。以前のversionが期限切れ/利用不可なら保全artifactを再配信し、確認・承認・readback。
## 3. D1復旧
- 既存のD1データはないため初回DB構築は新規。将来のschema変更はadditive/expand-contractを基本。旧アプリとの互換維持期間を設け、破壊DDLは別承認。
- migration前に対象DB/environment・schema・Time Travel bookmark/UTC時刻を記録。FreeのTime Travelは7日以内。復旧点以降の正当な登録/イベントも失われ得るため、単純なアプリ不具合でDB全体をrestoreしない。復旧には書込停止、現時点の状態保全、対象/復元点/影響範囲/失われる件数の評価、本人の明示承認、restore、整合検証、削除済みデータの再削除/計測設定確認、書込再開の順。DB IDを明示、stagingでリハーサル。7日を超えるbackup/exportの採否・保護・保持・復元方法は09。
- RTO/RPOは保証値ではなくリハーサルの実測で設定。暫定目安: 異常検知・計測停止は速やかに、正常版への復旧操作は承認・権限が揃えば30分以内を目標。DB破損時は別。失われたイベントを推測して補完しない。
## 4. 受入
M01 現行main/Pages不変のままStaging構築・静的移行。M02 旧環境の正常稼働維持、候補の完全QA。M03 承認前prod公開不可・承認済みSHA/manifest/version一致。M04 計測停止/DB障害時にも静的閲覧、クリック・案内の回帰なし。M05 stagingで正常版へのrollback・静的縮退・asset skew・migration前方互換・D1復旧を実測。M06 HTTPS/DNS/Access/WAF設定復元の手順確認。M07 本番疎通後に本人の別承認で旧停止/Private化、旧URL扱いと復旧先を確認。M08 証跡・保全artifactのreadback。全て今回未実施、02〜09で実測。
## 5. 公式資料
https://developers.cloudflare.com/workers/versions-and-deployments/
https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/
https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/
https://developers.cloudflare.com/changelog/post/2026-11-19-workers-pages-version-retention/
https://developers.cloudflare.com/d1/reference/time-travel/
https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
## 6. 未決・判断
24時間並行期間、30分復旧目標、静的互換版の保全は設計者の提案。実行・公開・旧サイト停止・Private化・DB復元の許可ではない。取得済み10may.netの公開設定、実行権限、prebuilt手段、保持期間・法令適合は後続のゲート。01-8で全体設計統合。main/Cloudflare/公開環境の変更なし。
