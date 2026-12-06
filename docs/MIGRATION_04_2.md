# SET04-2 — 環境別prebuilt資材・昇格ガード
Status: SUBMITTED / CI pending
Date: 2026-12-06 JST
- 04-1 fixed lock replay PASS。cf 1.0.0-rc.7、plugin 2.0.0-rc.3、Vite8.4.1、Node22.23.5、compatibilityDate 2026-11-26。RCリスクあり。
- 03-2で検証されたrun47636919978 artifact15982267847を固定指定。manifest SHA / source commit f3f97a5... / content digest / 全17ファイルのSHA/サイズを再照合。FE再buildなし。期限切れ時は新候補の全QA・再承認。03-4配信済みのFEと同一。
- infra/releaseでcf buildが生成したv1 skeletonに対し、厳密なschema/ファイル一覧とsentinelを検査し、assets directoryだけを承認済みFEに置換するアダプタを採用。標準cf buildのみでFEが再生成されることを避ける判断。_headersを追加、staging no-store/noindex/nosniff、prod nosniff。Workerは固定health JSON/404、DB未接続。bundle/mapは非公開Worker資材。staging/prod別名、staging workersDev true、prod false、preview両方false、custom domainなし。未知mode拒否。設定の厳密一致と全出力hash/size、packaging SHA、source SHA/run/artifact、lock/toolchainをmanifest化。
- negative test: asset/Worker/target/preview/binding/headers/extra fileの改変を拒否。ローカルpreviewで全17実資材HTTP byte hash、ヘッダー、API/404/内部ファイル非公開を試験。結果未確定。アダプタの構造と実CLI利用可否を区別し、remote prebuilt deployは04-3。cf deploy --prebuilt --no-provision、API由来versionとのconflict時はforceを自動指定せず差分・承認を確認する。
- no credentials, no deploy, branch限定。artifactはstaging/prod別、3日、manifest付き。前段03成果物とpackaging sourceを区別する。main/Pages/DNS/既存staging変更なし。今後の汎用リリース選定は04-3/4、DB binding追加は05以降。

## Attempt 1
run47641857614/job146057814465 failure。staging assembly 22entries・7負試験・HTTP17assets/API/4rejects PASS。prod assembly 22entries・7負試験 PASS、prod HTTP初回で期待nullのX-Robots-Tagがnoindex,nofollow。prod起動直後にreadiness成功、job cleanupが残存node/workerdを終了した事実から前のstaging preview残存を原因候補とする（未確定）。期待値変更なし。修正: mode別ポート4181/4182、起動前と停止後listener検査、npx wrapperを避けnode直接起動/setsidプロセスグループ停止、readiness順序修正。再試験で切り分ける。実Cloudflare変更なし。
