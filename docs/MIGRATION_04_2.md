# SET04-2 — 環境別prebuilt資材・昇格ガード
Status: PASS (local prebuilt assembly / remote deployment pending)
Date: 2026-12-06 JST
- 04-1 fixed lock replay PASS。cf 1.0.0-rc.7、plugin 2.0.0-rc.3、Vite8.4.1、Node22.23.5、compatibilityDate 2026-11-26。RCリスクあり。
- 03-2で検証されたrun47636919978 artifact15982267847を固定指定。manifest SHA / source commit f3f97a5... / content digest / 全17ファイルのSHA/サイズを再照合。FE再buildなし。期限切れ時は新候補の全QA・再承認。03-4配信済みのFEと同一。
- infra/releaseでcf buildが生成したv1 skeletonに対し、厳密なschema/ファイル一覧とsentinelを検査し、assets directoryだけを承認済みFEに置換するアダプタを採用。標準cf buildのみでFEが再生成されることを避ける判断。_headersを追加、staging no-store/noindex/nosniff、prod nosniff。Workerは固定health JSON/404、DB未接続。bundle/mapは非公開Worker資材。staging/prod別名、staging workersDev true、prod false、preview両方false、custom domainなし。未知mode拒否。設定の厳密一致と全出力hash/size、packaging SHA、source SHA/run/artifact、lock/toolchainをmanifest化。
- negative test: asset/Worker/target/preview/binding/headers/extra fileの改変を拒否。ローカルpreviewで全17実資材HTTP byte hash、ヘッダー、API/404/内部ファイル非公開を試験。結果未確定。アダプタの構造と実CLI利用可否を区別し、remote prebuilt deployは04-3。cf deploy --prebuilt --no-provision、API由来versionとのconflict時はforceを自動指定せず差分・承認を確認する。
- no credentials, no deploy, branch限定。artifactはstaging/prod別、3日、manifest付き。前段03成果物とpackaging sourceを区別する。main/Pages/DNS/既存staging変更なし。今後の汎用リリース選定は04-3/4、DB binding追加は05以降。

## Attempt 1
run47641857614/job146057814465 failure。staging assembly 22entries・7負試験・HTTP17assets/API/4rejects PASS。prod assembly 22entries・7負試験 PASS、prod HTTP初回で期待nullのX-Robots-Tagがnoindex,nofollow。prod起動直後にreadiness成功、job cleanupが残存node/workerdを終了した事実から前のstaging preview残存を原因候補とする（未確定）。期待値変更なし。修正: mode別ポート4181/4182、起動前と停止後listener検査、npx wrapperを避けnode直接起動/setsidプロセスグループ停止、readiness順序修正。再試験で切り分ける。実Cloudflare変更なし。

## Attempt 2 — PASS
run47641983782/job146058198248 completed success (packaging commit 451ff100bbf28c8cb094790dd2dd82eb23874042)。環境別port・プロセス終了検査を適用し、期待値を変更せずstaging/prod両方の組立22entries、各7負試験、各17assetsのHTTP byte digest/headers・API・4rejects全PASS。初回の症状は解消、旧preview残存が原因だった可能性が高いが因果は断定しない。
| mode | artifact ID | ZIP bytes | ZIP SHA256 | manifest SHA256 |
| --- | --- | --- | --- | --- |
| staging | 15984287866 | 1887119 | 4b816b3a47416831f8f37e9d7e979b1f57a12d6fbba80cace1f068c8fd15d085 | fc8020d92b13ff50eeb725e310bc6091ccc6b58afc0aac483f7c9b704fb46352 |
| prod | 15983889889 | 1887072 | dd1cd67b8165e5354b412abeb1440bea1f51e47582478f31782ecdf92741dd7c | 9b27d2fb2c11d44672d17c41d44854aa6cf07dcc84903671c7f4448f5fb5a252 |
両ZIPを取得し、ZIP digest、manifest digest、23 entries（manifest＋22files）、各file size/hashを独立照合。両環境の差分はconfig.json、workers/default/worker.config.json、workers/default/assets/_headersの3点のみ。FE17files、Worker bundle/map一致。prod workersDev false、staging true、両preview false、DB bindingなし。artifactは3日で期限切れ、昇格時は外部に固定したmanifest/ZIP digestとrun/source/packaging SHAを再照合（資材とmanifestの同時改変は内部manifestだけでは検出できない）。04-3の実cf prebuilt remote deploy・資格情報境界・Access認証済みE2E・rollback未実証。別runの既存CI結果は未確認。本番/既存Staging/main/Pages/DNS未変更。04-3へ。
