# SET01-4 — CI/CD・構成管理・権限管理
Status: DESIGNED / SET01-5 READY (2026-12-06 JST)
Basis: 01-1〜3。GitHub現行ci.yml/pages.yml/package.jsonを確認済み。実装・設定変更なし。
## 1. 採用方式
GitHub Actions継承、Cloudflare Workers Builds/Git push自動公開は不採用。新規Cloudflare構成は公式cf CLI（cloudflare.config.ts、実際のバージョンは02で固定）、既存Vite/Node22/npm lock維持。Wrangler設定の混在を避ける。cfのprebuilt build output (.cloudflare/output/v1/) のビルド/デプロイ分離を02/04で検証する。Vite8との互換性、CLIのenv/target、asset upload、D1 migration、rollbackの実コマンドは実地検証後に固定し、未検証コマンドを本番に適用しない。
## 2. Pipeline
| 処理 | 起動 | 権限 | 成果 |
| --- | --- | --- | --- |
| CI | feature/PR/main | contents read、CF資格情報なし | 既存qa:release + BE/DBローカル検証、manifest、artifact |
| Staging | 信頼済み候補SHA/CI合格、明示選択 | stagingのみ、条件付き | staging version、Access経由E2E/疎通 |
| Release preparation | main CI成功 | readのみ | 同じSHA/lockの本番候補build output・manifest |
| Production | 本人の明示承認 | 開発repo外の本人管理の実行資格情報 | 承認済みprebuiltの配信、version ID、証跡 |
- 通常CIは従来通りdeployなし。変更パスで軽量CIと全量release gateを区別しても、main候補の全量QAは省略しない。依存lockfile、CLI/Nodeバージョン、OS/ビルド設定を記録。サードパーティActionはSET04でSHA固定を検討。pull_request_targetで未信頼PRコードを実行しない。
- artifactはFE/Worker bundle/設定/manifest/DB migrationの承認対象を含み、秘密、テストfixture、.git、report等は配信対象にしない。全ファイルのSHA256とサイズ、source SHA、CI run、env、lock digest、設定差分、artifact digestを記録。取得/展開時のpath traversal/symlink等を拒否。検証後に再ビルドせずprebuiltを利用。環境別URLやbindingによる差分はallowlist化。実質同じ機能をstagingで試し、本番候補の環境差分は個別検査。artifact保管期限切れ時は再QA・再承認。
- staging更新はconcurrencyで直列化、候補SHA/versionを固定してテストし、上書きによる誤検証を避ける。旧Pages workflowは切替完了までは現状維持（release変数falseを確認）、切替後に無効化。新prodの自動公開経路を作らない。
## 3. 承認と権限の境界
GitHub Free privateではEnvironments/環境secret/branch保護が利用できず、Proでもprivate required reviewersは利用不可（公式）。現行のATELIER_RELEASE_ENABLED/ATELIER_APPROVED_SHA/manual dispatchは運用チェックとして維持できるが、workflowを編集できる主体に対する強制認可ではない。単にrepo secretに本番tokenを置かない。
- 無料前提の推奨設計: GitHub Actionsは本番候補の作成・検証まで。本人管理の端末/承認済みの独立実行経路で本番を昇格する。承認した40桁main SHA・CI成功・artifact digest・現行main・env/targetを再照合。cfのprebuilt deploy又はversion create→deploymentで公開、version IDを記録。本人の操作は最小化する手順を04で確定。スマホだけでの完結や現在のMCPの資材アップロード可否は未検証。必要なら本人管理の独立した実行repo/権限モデルを別途合意。repoに恒久prod資格情報を置かない。
- GitHub側のPR/CI運用、CODEOWNERS等は有効な範囲で維持。Free/privateで強制できないものは明記し、mainへの書込を信頼済み主体に限定。GitHub接続の権限は02/04で確認。無料枠を超えるプラン変更は別承認。
- Cloudflareは個別Worker scoped Editor tokenを優先（公式対応）。初期リソース作成/Access/DNS/設定は本人管理の管理用権限。staging deploy、prod deploy、Access service token、DB管理/DDLを別資格情報・用途にする。prod tokenは開発repoに登録しない。分析は管理者のみ。資格情報はsecret store/端末管理、期限・失効・更新を記録（値はGitやチャット・証跡に記載しない）。
- 個別WorkerのEditorでも、他DBへのBinding付替えを完全に拒否できるとは限らない（公式上はbindingのdeployに対象DBへの直接操作権限が必須ではない）。02で実際のscopeと接続分離を無害な検証用リソースにより確認。staging tokenがprod Worker更新/DBへの直接アクセス/不正なbinding付替えを行えないと確認できるまでは常設自動デプロイ資格情報を開発repoに置かない。確認不能なら信頼済み実行経路で検証済みartifactをstagingへ配信。必要に応じ別アカウント等の強い分離は別判断。設定上の分離と権限境界を混同しない。
- Access CI service tokenはstaging閲覧だけ。非信頼PRへ渡さず、HTTPS対象originのみ、外部redirect/trace/reportへの漏洩防止（01-3）。
## 4. 構成管理
| 管理対象 | 正本 |
| --- | --- |
| アプリ/環境別Worker宣言/compatibility date/assets/binding/limits | Git: cloudflare.config.ts + 環境別非秘密設定 |
| D1 schema/変更 | Git: migrations/ |
| CI/CDとガード | Git: .github/workflows/ scripts/ |
| DNS/Access/WAF/リソース初期化 | Git: 非秘密の宣言・冪等な構築手順/スクリプト・棚卸し。cf/APIで適用 |
| token/secret | Cloudflare/GitHubの保護された保管先・本人端末 |
- 小規模のためTerraform全面導入は今回見送り。CLIによる宣言＋明示的なplan/diff・承認・適用・readbackを採用。将来共通基盤化の際にIaCツールを再評価。管理対象をdashboard手動とコードで二重管理しない。手動必須箇所はrunbookと棚卸し、drift検査。既存アカウントの他アプリ/zoneを操作しない。
- D1 migrationはschemaの前方互換、staging検証後のprod明示承認、バックアップ/復旧別管理。自動の破壊的DDL・データ削除禁止。DB変更なしのリリースではDDL資格情報不要。
## 5. コスト
GitHub Free privateはActionsの月間compute USD12（標準Linux 0.006 USD/minなら約2000min相当）、artifact storage 500MB。現行CIのqa-evidence約84MB/runなので全証跡を長期間残さない。仮に4分/CIで月100回なら400分程度（追加監査/重複runは別）。軽量CIは失敗時証跡中心、全量候補の詳細証跡は保持期間を短縮（初期3日、candidate7日を提案、実運用/回数に応じ調整）、確定release manifest/要約/承認証跡はGitまたは権限管理された保管先。既存artifact/他repo共有利用状況を02/04で確認。上限到達時停止する予算設定、課金変更は本人承認。実際の契約/残量は未確認。
## 6. 受入条件（02/04/07で実地確認）
C01 PR/通常CIでCloudflare prod変更不能。C02 main/approved SHA不一致、失敗CI、改変artifact、期限切れ候補、誤環境で停止。C03 staging資格情報のprod操作/DB誤接続を負の試験で確認、確認不可時は自動化を保留。C04 prebuilt配信のhash/manifestと実配信照合。C05 Access token漏洩なし。C06 別バージョンへのrollback、DBは別手順。C07 Free/private化後の権限・費用・workflow継続を確認。
## 7. 参考と残課題
https://developers.cloudflare.com/cf/projects/
https://developers.cloudflare.com/cf/agents/
https://developers.cloudflare.com/workers/authorization/workers/
https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
https://docs.github.com/en/billing/concepts/product-billing/github-actions
https://docs.github.com/en/actions/reference/limits
SET01-5 行動分析要件。02/04でCLI互換・接続/権限・実際の本番昇格手段を確認。ドメイン購入は02の本番custom domain設定直前に判断。今回設計のみ、実測NOT RUN、main/Cloudflare/公開環境変更なし。
