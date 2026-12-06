# SET06-4 — 承認済みUIの製品統合
Status: SET06-4c PRIVACY QA PASS / SET06-4d.1 DOM/RUNTIME QA PASS / SET06-4d.2 BROWSER-D1 QA PASS / SET06-4 COMPLETE (LOCAL) / SET06-5 READY / REAL COLLECTION BLOCKED
## 06-4a
06-0改訂3・4の本人受入済み案内を実製品welcome.ts/welcome.css/public-site.jsonに反映。全幅下側固定（通常PC28px・中間/縦12px・低高横8px、safe-area優先）、背面自動scroll退避を廃止、spotlight位置のみ再計算。展示カードとの重複許容。コンパクトの2文は指定通り、既存5step/PC文言/step3〜5不変。SVG塗り三角12px、#244761、3px nudge/1.8s、reduced motion停止。native button全体tap/aria/focus/skip/Escape/最長文高さ維持。原稿の承認参照・content hash更新（30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2 → 26b49dbe9dda20b1c21f76fa126c061d47e5edf59b3af767d17a0724fa9b76a0）、registry ID全て不変。公開承認とは区別。
既存E2E/public/compat/visualの旧上側退避・遮蔽なし・短文高さ上限を新仕様に合わせる。旧原本は変更せずvisual referenceに承認差分を独立指定、入口/その他画面の比較基準は維持。連続resize中のstep/底位置、実animationと軽減を追加。実機未検証。counter/Privacy/runtimeは06-4b/c/d。実環境・収集・main未変更。

初回Cloudflare static candidate run47663597718は原稿のv1.1.0凍結digest比較で停止（公開原稿自身のSHA照合・buildはPASS）。既存凍結gateを緩めず、no-deploy候補だけ明示--v2-guideで承認済み新digestを固定。旧asset inventory/全画像hash・同一ソースのPages/Cloudflare正規化比較は維持。旧凍結modeとprebuilt公開gateは不変。isolated release testの旧▷判定もSVGへ更新。

初回通常CI run47663597758のE2Eは37/38、低高横向き844×390の対象がviewport外でスポットライトがhiddenになるため旧always-visible前提が失敗。背面自動scrollを復活させず、対象＋5pxがviewportと交差する場合のみ照射、完全に外なら暗幕のみという既存drawの挙動を受入条件に明示。E2E/public/compatは実対象座標と照射の一致を検証。案内カードは全条件で下側固定・操作継続。対象が画面外にある場合の照射は保証しない。

## 06-4a 最終検証
対象5c45054。通常CI [run47663894847](https://github.com/airship10may/profile-terawataru/actions/runs/47663894847) job146127405141 success: 型検査・242 unit・38 E2E（12 viewport連続切替/step保持、3px動きと軽減含む）・27 visual・隔離release・112展示/viewport・3browser×3画面・17file inventory PASS。Cloudflare static no-deploy [run47663894809](https://github.com/airship10may/profile-terawataru/actions/runs/47663894809) job146127405128 success: 新承認hash/17logical files(13exact/4normalized)/画像不変、112/112展示・16 viewport×5案内80状態・9互換性PASS。旧凍結/実配信gate不変更。06-4a初回のDB design47663597715、HTTP/D147663597717、boundary47663597742成功。公開原稿は指定2 mobileMessage以外不変、registry hash一致・ID全維持。QA artifact15993771665 SHA256 580d63ac3133b1f76287ded354ba8d71187ba2ae91ad7a1ac6df49a3f20c386f取得・照合済み、390×844の1/2step・844×390の3step目視確認。80状態のguide-layout.jsonで390×844高さ112px/下12px、320×568高さ130.88px/下12px、844×390高さ112px/下8px、1440×900下28px、step間高さ不変・scrollY=0を確認。低高横向きでは対象がviewport外の場合暗幕のみ。実機・支援技術の試験は後続。06-4bは入口counterとarrival/期限/roll/fallback。現時点でmain/staging/prod/実DB/実計測変更なし。
## 06-4b 実装候補
入口の既存演出に表示専用カウンターを追加。承認済み改訂4に沿い、既存解説板と紙texture/留め具CSSを共有（独立classで既存展示セレクタ/操作面に干渉しない）。幅112/100、数字高さ21/19、7seg SVG、4桁0埋め・桁増加予約・切捨てなし。未取得/無効は----、成功receiptを受け取った時点で加算直前/再訪値、最後のwalk-in終了または4820ms予備タイマーで一度のみ確定（380msロール、変化桁のみ）。期限後の初回応答拒否、null/不正/矛盾応答で欠測、停止/skipでtimer解除、reduced motion既存入室100msを遅延させない。Coordinatorと到達定数を共有、UIへのsetCounter接続口のみ作成。実runtime・通信・公開設定は06-4d/後続、実公開候補は----。fixture専用hookで合成値検証。本番にfixtureを含めない。旧入口parityは意図的な看板領域のみvisibility hiddenにして旧画面との差を保全し、新看板を別試験で検証。

## 06-4b 検証記録
対象6f03f98。Cloudflare static候補 [run47665016366](https://github.com/airship10may/profile-terawataru/actions/runs/47665016366) success、242 unit/112実製品展示・viewport/3ブラウザ×3画面/17 logical files parity（13 exact/4 normalized）PASS。全既存画像維持、通常配信候補は実収集OFF・欠測----。FE [run47665016389](https://github.com/airship10may/profile-terawataru/actions/runs/47665016389) success、71/71、実Chromium IndexedDB 2tab/24並行回帰PASS。通常CI run47665016344 success、  49 passed (37.1s);   27 passed (36.3s)。通常CIには合成receiptの6画面/桁上がり/ロール実移動/遅延/無効/停止/軽減・既存画面回帰を含む。06-4bのローカル検証完了。06-4cへ引渡す。 実機、実API接続、正式収集/法令承認は未完。main/staging/prod/実DB変更なし。

## 06-4c 実装候補
承認済み改訂4の展示室左下Privacy（盾、#91b7d6、transparent、44px操作面）をfooterに追加。入口に導線なし。排他的state privacy、既存paper dialog/focus trap/Escape/外側閉鎖/操作元復帰を再利用。2 disclosureのみ・再開時閉・削除問い合わせ独立項目なし。内容は承認済みモックの条件付き保持案（予定と明記）、停止と既存記録削除を区別。preference-only adapterで開封時に初めて既存IDBを読み、停止・再許可を実際に保存（ID生成/acquireなし・API通信なし）。計測基盤未接続なので未停止でも「計測できません」、再許可しても許可条件と実装ゲート解除までは計測しない。保存失敗を明示、再操作可能。別tab通知再読込・閉鎖中の遅延結果を無効化。06-4dでruntime-backed portへ置換し、実表示と停止を結合。歴史的visual比較は新規導線だけ一時除外、専用E2E・製品ビルドでPrivacy追加検証。公開収集・実DB・デプロイ未変更。

初回通常CI run47666013785: 243 unit、59 E2E（Privacy10件含む）合格、visual26/27。320×568の旧比較だけ0.936%>0.5%（レイアウト誤差は合格）。fixtureラベルのフォントをモバイルだけ変更した差分を撤回し、左groupをflexで収める。Cloudflare static候補 run47666013826成功（112/112・9互換性）。また06-4a実製品の背景画像をサンプルした結果、青#91b7d6の単純背景比は低い箇所で約2.86:1（390×660）、3.00:1（390×844）、3.53:1（1440×900）。承認色と透明背景を維持し、文字輪郭の1px暗色haloと盾の小さい影を追加。矩形背景なし。halo色との計算比と実画像確認を実施するが、支援技術/全壁面の正式AA適合を宣言しない。07の実機・アクセシビリティgateに残す。

## 06-4c 最終検証・引渡し
対象ae3fa1c。通常CI [run47666429586](https://github.com/airship10may/profile-terawataru/actions/runs/47666429586) success: 型検査、243 unit、59 E2E（Privacy10件: 6 viewport・2collapse/開閉・focus cycle/復帰・別tab同期・IDB保存とreload・再許可IDなし/HTTPなし・storage拒否・排他）、27 visual（320×568再試験: layout差0px、pixel差0.365%）、隔離release、112実製品/viewport、9互換性、17file inventory PASS。Firefox download一時失敗はPlaywrightの再取得で回復。Cloudflare static no-deploy [run47666429605](https://github.com/airship10may/profile-terawataru/actions/runs/47666429605) success。artifact15994033501 SHA256 e1ac003ba27792599b407355168b28b9ee2197cce52d561a9ac923c2f60c4894 取得照合、390×844展示室・Privacy目視確認。文字色とhaloの理論比6.78:1、正式AA/実機確認は後続。実計測はOFF、設定のみ永続化。06-4dはruntimeへのport置換、UI状態/counter/observer hook・visible/pagehide等統合、default disabled、合成HTTP/DBとのブラウザE2E。保持/削除/法適用の最終決定、実環境/本番承認は未了。main/staging/prod/実DB変更なし。

## 06-4d.1 DOM/runtime接続候補 (2026-12-07)
06-4dをd.1 DOM/runtime/模擬HTTP、d.2 実ローカルHTTP/D1通し試験と統合査読に分割。public-entryは明示false固定（URL/環境変数overrideなし）、controllerはenabled時のみbridgeを作成。既存preference-only経路は維持。runtime snapshot→counter・Privacy port、確定state→observer、visibility/pagehide/persisted pageshow/destroy。Privacyは実IDBとruntimeの停止/再許可を同一storageに接続。操作中も停止可能、保存失敗は非成功表示。detail/linkのDOM hookはregistryの厳密なscope+label/title一致、曖昧/未知は拒否、URLや自由文字は送信しない。summaryのtrusted clickとnative toggleの相関のみE05、初期/プログラム開閉は対象外。click/auxclickのtrusted anchorのみE06。公開fixtureなし、d.1では合成fixtureのブラウザHTTPとbackend入力検証。d.2では実D1/Worker local環境とつないで検証。実環境・法令・保持/削除ゲート未変更。

初回通常CI run47667500860はPlaywright Node ESMが直接importしたJSONを読めず、E2E収集時点で停止。実装のbrowser buildとは別問題。実backend validationをVite SSR loaderで読み込む試験構成へ修正。失敗した設定保存表示をIDB再読込例外で上書きしない修正、実製品のAPI request zero assertionも追加。

再試験run47667699423: 243 unit、E2E61/62。全6種DOM→backend DTO、eligibility拒否はPASS。詳細の開封直後にEscapeしたケースで、native toggle通知が画面遷移後に届きE05が欠落する可能性を確認。trusted clickに対応する実際のopen状態を遷移確定前（およびlink操作前）にflushし、未確定・期限超過・非接続は捨てる。native toggleとの二重発火はobserver dedupe、pendingを破棄。元の即時閉鎖試験を弱めず再実行する。

## 06-4d.1 検証記録・引渡し
対象6e9b443。前修正版dfe6eaaのCloudflare static no-deploy [run47667699456](https://github.com/airship10may/profile-terawataru/actions/runs/47667699456) success: 243 unit、112/112製品展示・viewport、3browser×3画面、17file parity、実製品でAPI request 0。通常CI run47667699423は61/62 E2E（全6イベントDTO・eligibility拒否成功、即時閉鎖E05欠落1件）。最新修正のrun: Atelier CI (no deploy) 47668032388 in_progress; Atelier Cloudflare static candidate (no deploy) 47668032390 in_progress。未完了runは合格扱いしない。次の工程前に最新CIの結果/失敗ログを確認し必要な修正を行う。 06-4d.2は実ローカルWorker/D1にブラウザを接続する通し検証、registry/content crosswalk、タブ・pagehide・障害系・停止/再許可・非同期整合の再査読。DOMラベル照合は現在の承認原稿とregistryに依存、短時間の開閉coalesce/離脱で欠測はあり得る。公開版はfalse固定、実計測・main/staging/prod・実D1は未変更。

## 06-4d.1 最終判定 (2026-12-07)
6e9b443の通常CI run47668032388 success: 243 unit、62 E2E（d.1 3/3）、27 visual、隔離release、112製品/viewport、9互換性、17file。Cloudflare static run47668032390 success。同時閉鎖の回帰試験は元条件のままPASS。06-4d.1完了。
## 06-4d.2 ローカル実ブラウザ→D1候補
既存fixture buildをloopback HTTPで配信し、相対APIを実Worker handler＋D1Repository＋Miniflare local D1に中継する独立試験。ブラウザoriginはloopbackで検証してから既存fixtureの固定originに変換、合成IP/時刻/許可、実リクエスト本文と応答、外部通信禁止。実Cloudflare接続/分散rate/実法適用ではない。新規DBに正本DDLを適用し、登録のカウンター表示/IDハッシュ、6イベント種、DB親・link source、2tabの同一ID/session、停止/再読込/再許可、合成persisted pagehide/pageshow、拒否・DB障害503を検証。registry/contentの全件双方向対応とdigestをassert。専用read-only CI追加（公開資材やDBなし）。native離脱到達保証・実端末・法令ゲートは後続。最終結果はCI確認後記録。

## 06-4d.2 最終判定
[browser-D1 run47668776748](https://github.com/airship10may/profile-terawataru/actions/runs/47668776748) success、対象b2e0ff6、job146142765423。REGISTRY_PASS 7 exhibits/13 sections/12 links、承認原稿SHAとregistryの全件双方向対応。BROWSER_D1_PASS 16 HTTP requests、2 visitors、2 sessions、21 events（合成）。実ブラウザ→loopback HTTP→実handler/service/D1Repository→Miniflare D1、初回0000→0001実到達、SHA256 visitor_key、6種記録と親view照合、common/related/inline、2tab同一登録/session、停止後の送信ゼロ/設定永続化、再許可新ID・新規登録、合成persisted lifecycle復帰、eligibility拒否POSTなし/IDなし、counter欠落による503/登録rollback・入口非blockingを確認。fixtureではorigin変換（loopback側の実Origin照合後）、合成IP/許可、ローカル時計・実SQLを使用。実Cloudflareのorigin/region/分散rate/本番運用の保証ではない。ネイティブbfcacheや離脱の到達、実端末・支援技術、法適用と同意/告知は未確認。d.1以降は試験・文書のみで製品ソース変更なし。関連CI: Atelier CI (no deploy) 47668776724 in_progress; Atelier Cloudflare PoC (local only) 47668776726 success; Atelier browser to D1 (local only) 47668776748 success。未完了CIをPASS扱いしない。SET06-4のローカル受入完了。06-5では実運用adapter/config・rate binding/kill switch/release registry、保持/archive/sweep、容量監視、復旧手順と権限/ログ制約を確定・検証（設計上の条件付き方針を維持）。07/08前の現物/法令/公開承認は別。公開版enabled=false、main/staging/prod・実D1・実収集未変更。

06-5の運用実装記録は[MIGRATION_06_5.md](MIGRATION_06_5.md)。
