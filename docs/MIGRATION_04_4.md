# SET04-4 — 本番昇格・承認・運用手順
Status: SET04 WORK COMPLETE / STATIC HANDOFF GUARD UNIT PASS / production gates open until SET08
Date: 2026-12-06 JST
## 決定
- GitHub Actionsは品質検証・候補生成・証跡まで。prod deploy credentialは開発repoに置かない。本人管理の独立端末でGitHub read権限と短期のprod個別Worker tokenを使用。本人の操作なしにprod公開される経路を作らない。Environment secret/reviewerはGitHub Free privateでは利用不可、branch保護も制約がある。main書込主体を限定。repoをprivateにするのは08dの別承認。スマホのみの独立実行経路は未確立。端末経路を採用（未実演）。別実行repoが必要なら別合意。
- Stagingは短期個別Worker tokenで信頼済み実行経路から昇格。常設credentialなし。旧03/04 one-shot workflow退役、旧runの再実行防止はtoken失効/secret削除が必要（本人操作未確認）。実デプロイにforceは原則使用しない。初回StagingのAPI→CLI migrationは本人承認済み例外。通常CLI新規uploadのforceなし実証は07までに行う。
## 08の本番昇格runbook
1. SET05/06/07完了。P0/P1なし、保持期間・privacy・計測OFF・DB分離・費用・権限境界・認証済みQAを確認。承認対象main SHA、normal CI成功、同一main SHAからのsource候補/prebuilt候補と独立hash、環境差分、既知正常版、公開ドメイン、DB schemaと復旧手順を揃える。現在の04-2候補はfeature branchの静的試験用であり本番承認対象にしない。
2. 本人が独立端末に候補ZIP、manifest SHA256、ZIP SHA256、lockfile、承認記録を取得し検証。公開repoからのスクリプトは信頼済みSHAをレビューしてから実行。scripts/release-gate.py は static-only の手渡しガード（ネットワークはgh APIによるreadのみ）。approval JSONの必須キーはschema/repository/target/purpose/mainSha/qaRun/sourceRun/sourceArtifact/packageRun/packageArtifact/zipSha256/manifestSha256/lockSha256/approvedAt/expiresAt。purpose=production-static-only、schema=1、期限最大24h。本人がGitHubのrun/artifactと照合しrepo外で作成。これは署名・本人認証の代替ではなく、手続き上の承認記録。未承認なら実行しない。
3. python3 scripts/release-gate.py --archive <ZIP> --approval <本人管理JSON> --lockfile <固定lock>。ZIPは展開前にサイズ/パス/重複/symlink/全SHAと設定allowlistを検証。ghでmain最新SHA・3run success/path/branch/SHA・artifact run ID/期限/ZIP digestを確認。テストは合成データであり実本番候補は未生成。現在のstatic-only guardはDB bindingを拒否、05/06の動的候補にそのまま適用不可。07で動的schema・binding・main用build workflow・承認契約を拡張。
4. 承認後の独立端末で既存prod Worker/DB/Access/DNS設定とcandidateの一致を照合（まだ未作成）。公開前静的互換版を先に保持、計測OFF。CLI固定版をnpm ci、ZIPの検証済み出力だけを .cloudflare/output/v1 に安全展開。main/承認期限を直前再照合。本人が明示承認した時のみ cf deploy --mode prod --prebuilt --no-provision。--forceなし、予期しない競合は停止。CLIの本番実行と端末操作は未実証。mainの再確認はTOCTOUの完全防止ではない。
5. version ID・配信SHA・artifact digest・設定差分・schema version・時刻・実行者を記録。worker.dev/preview無効、custom domain公開は別の08承認で実施。既存Pages維持。異常なら計測停止・旧正常version 100% rollback、DB/DNS/WAF/Accessは別復旧。version保持に依存せず承認済み静的互換版・最新正常版を非公開保管（本人の独立保管先を08までに確定）。
## C01〜C07
| gate | 現在 | 未完了 |
| --- | --- | --- |
| C01 | 通常CIにCF deploy credentialなし、prod workflowなし | 秘密・権限設定の独立棚卸し、Private後再確認 |
| C02 | static-only guard合成19/19 PASS | 実main候補のlive verify、動的候補用契約 |
| C03 | Staging個別tokenで正の操作成功 | prod/D1負試験（05/07）、未完了中は常設token禁止 |
| C04 | 固定prebuilt生成・CLI Staging配信成功 | 認証済み全資材hash、通常forceなしupload、prodは08 |
| C05 | 匿名保護40/40、秘密の出力抑止 | Access service tokenを使った認証済みQAと漏洩確認（07） |
| C06 | API rollback/restore、実際の失敗復帰成功 | D1復旧、asset skew、prod復旧（07/08） |
| C07 | 公式Free制約確認 | 本人の契約・実残量・Private後CI実測（08d/09） |
## 費用・保管
GitHub Free private: compute $12/月（標準Linux $0.006/minなら約2000分）、artifact storage 500MB、アカウント共有。QA evidence 84MB/run級のため通常CIの詳細証跡は3日、candidate 7日、容量/回数を監視。証跡の永続保管は要約/manifest/承認記録、正常版ZIPは非公開の別保管先。実際のプラン・残量・課金上限は未確認、追加課金設定変更なし。3日保管でも多重runでは500MBを超え得るため08までに試算・抑制。Cloudflare versionは30日、直近100と現行配信は例外。rollbackは直近100に限定。公式資料2026-12-06確認。
- https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
- https://docs.github.com/en/actions/reference/limits
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/cf/projects/
## 境界
この工程は本番実行ではない。04の作業完了と公開前の受入gateを区別。D1/prod/DNS/Pages/mainの変更なし。05に進める条件は現行Staging保全、公開・計測禁止、未検証gateの台帳引継ぎ。保持365日は提案のまま。

## 実装・検証結果
run47644581024/job146066455368 success、合成19/19（正常1・拒否18）。ZIP/manifest/file改変、余剰/パストラバーサル、別環境/preview/binding混入、承認期限、main移動、CI失敗/別branch、artifact期限/別run/digest不整合を拒否。承認記録の本人性は独立端末管理による。テストは合成であり実main候補/動的候補の承認・本番deployを実証していない。現repo public/default mainをreadback、Private化なし。通常CI保持3/7日をfeature上変更（main未変更）。別run47644580904/47644580953は確認時進行中、合格未主張。04の作業としては終了、05のBE/DB詳細設計へ進行可能。03/04の短期credential失効、永続の非公開保全先、通常CLI昇格、認証済みQA、権限境界、main向け候補workflow、費用/Private実測を公開前の未完了gateとして維持。01-7のドメイン記載/公式version保持根拠を訂正した。
