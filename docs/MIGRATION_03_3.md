# SET03-3 — Static Assets / Access実環境検証
Status: PROBE DEPLOYED / HTTP CI + owner auth pending
Date: 2026-12-06 JST
- 03-2 PASS。対象はatelier-stagingのみ。既存Worker UUID・Access destination一致、whoami email完全一致のallow policy1件、workers.dev enabled=true、previews_enabled=falseを更新前にGET照合。
- 無害な3ファイル(index.html, probe.svg, probe.txt)をStatic Assetsとして作成。HTMLは「Atelier staging probe - Static Assets」及び3リンク。APIはWorkerの/api/healthで固定JSON、その他Worker fallbackは404。asset-first、/api/* worker-first、not_found_handling none、html_handling auto-trailing-slash。全資材no-store/noindex/nosniffを設定。実原稿/画像/個人データなし。
- 公式Direct Upload: manifest hash=SHA256(base64+拡張子)先頭32hex、POST assets-upload-session→upload JWTをBearerとして指定しmultipart base64 upload→completion JWTをPUT Worker metadata.assets.jwtで使用。初回はfetch redirect:error未対応でupload未送信。redirect:manual（3xx拒否）へ修正後成功。JWTはログ/コード/公開repoに記録しない。3assets/3buckets、script upload成功。version 2, 2026-12-06T10:16:46.76828Z。subdomain enabled=true, previews=false、Access worker destination一致を再確認。互換性日付2026-11-26。CLI実配信とは区別。
- infra/poc/check-access.mjsを更新し匿名root/index.html/SVG/txt/APIのAccess redirect又はAccess固有拒否、既知version prefix(eace60bd)の無効化検証を行う。HTTP検査結果は未確定。version URLのDNS/ネットワークエラーもPASSとしない。新しいbranch pushで専用CI起動、既存secret参照、host非出力、権限readのみ。
- 本人はStagingへアクセスし、許可メールでAccess認証後、画面に「Atelier staging probe - Static Assets」と表示されること、SVG/Text/APIリンクそれぞれ閲覧可能であることを確認。未許可ユーザー拒否はpolicy readbackと匿名試験とは別の実測であり未実施。CI Service Authは04で保管経路確定後。実資材配信は匿名試験と本人認証・static asset閲覧が成功してから。prod/DB/Pages/DNS/main未変更。
- 根拠: https://developers.cloudflare.com/workers/static-assets/direct-upload/ ; https://github.com/cloudflare/mcp ; https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/
