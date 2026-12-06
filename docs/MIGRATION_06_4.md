# SET06-4 — 承認済みUIの製品統合
Status: SET06-4a GUIDE CANDIDATE / QA PENDING / REAL COLLECTION BLOCKED
## 06-4a
06-0改訂3・4の本人受入済み案内を実製品welcome.ts/welcome.css/public-site.jsonに反映。全幅下側固定（通常PC28px・中間/縦12px・低高横8px、safe-area優先）、背面自動scroll退避を廃止、spotlight位置のみ再計算。展示カードとの重複許容。コンパクトの2文は指定通り、既存5step/PC文言/step3〜5不変。SVG塗り三角12px、#244761、3px nudge/1.8s、reduced motion停止。native button全体tap/aria/focus/skip/Escape/最長文高さ維持。原稿の承認参照・content hash更新（30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2 → 26b49dbe9dda20b1c21f76fa126c061d47e5edf59b3af767d17a0724fa9b76a0）、registry ID全て不変。公開承認とは区別。
既存E2E/public/compat/visualの旧上側退避・遮蔽なし・短文高さ上限を新仕様に合わせる。旧原本は変更せずvisual referenceに承認差分を独立指定、入口/その他画面の比較基準は維持。連続resize中のstep/底位置、実animationと軽減を追加。実機未検証。counter/Privacy/runtimeは06-4b/c/d。実環境・収集・main未変更。

初回Cloudflare static candidate run47663597718は原稿のv1.1.0凍結digest比較で停止（公開原稿自身のSHA照合・buildはPASS）。既存凍結gateを緩めず、no-deploy候補だけ明示--v2-guideで承認済み新digestを固定。旧asset inventory/全画像hash・同一ソースのPages/Cloudflare正規化比較は維持。旧凍結modeとprebuilt公開gateは不変。isolated release testの旧▷判定もSVGへ更新。

初回通常CI run47663597758のE2Eは37/38、低高横向き844×390の対象がviewport外でスポットライトがhiddenになるため旧always-visible前提が失敗。背面自動scrollを復活させず、対象＋5pxがviewportと交差する場合のみ照射、完全に外なら暗幕のみという既存drawの挙動を受入条件に明示。E2E/public/compatは実対象座標と照射の一致を検証。案内カードは全条件で下側固定・操作継続。対象が画面外にある場合の照射は保証しない。
