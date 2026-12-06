# SET06-0 — カウンター・プライバシー UI/UX設計案
Status: REVISION 3 MOCK QA PASS / USER VISUAL REVIEW PENDING / IMPLEMENTATION BLOCKED
Date: 2026-12-06 JST
Basis: DESIGN.md v1.1, COMPONENTS.md, 01-5/01-6, 05-5. 本人の従前指示: 入口右上カウンター、初回来訪ブラウザのみ+1、足跡上端到達と連動、左側アイコン＋「プライバシー」、任意モーダル・停止/再有効化、強制表示なし。既存の絵・壁・額縁・紙面・足跡・展示原稿を使用する。新規画像生成なし。Mockは公開アプリに入れない。
## 1. UI候補
- Entrance右上: 「来訪ブラウザ数」11px、数値Georgia/serif 22〜32px、青灰背景の既存ink色#20394e、右寄せ、囲み/カード/数字ロールなし。PC上端6%・既存左右余白、縦スマホは中央Atelierラベルより下に退避、右側に収める。桁数増加時は文字縮小/折返し（切捨て/虚偽丸めなし）。実人数を表す「人目」「人」は使用しない。仮数値128。新規登録確定時だけ小さな+1を1秒間表示する案、再訪は数値のみ。いずれも表示値はDB応答の累計、旧値の推測/減算や楽観更新なし。
- 時系列: 既存最後の足跡が4.60sに現れ始め、walk-in .22sで4.82sに到達。ここを1回限りの表示決定点とし、成功済みの場合のみ数値を淡く.28sフェードイン。最後の消失6.68s、550msクロスフェード、スキップ・reduced motion・fallbackを変更しない。演出をDBトランザクションのトリガにしない（01/05で合意済みの先行登録＋表示のみ同期）。表示決定点に未取得/拒否/エラーなら当該入口中は非表示。遅着で画面を再表示しない。opt-outで即時非表示。プライバシーを入口から開いた時だけ既存演出/入室タイマーを一時停止、閉じて残り時間から再開。fade中の二重モーダルは避ける（短い退避後roomで開ける）。スキップ・軽減時は数値に拘束されず即時入室。タイマーの延長は明示的モーダル操作時のみ。
- 05-2のsessions応答には初回登録フラグがない。+1の明示表示にはreceiptに安定した初回登録結果を保存し応答にbooleanを追加する必要がある。複数タブ・同一request再送で二重表示/計数しない契約と負試験を06-1で確定する（同一request再送は結果不変、別requestはfalse）。契約変更は本工程では行わない。承認されなければ+1表記は省略して累計のみ。
- Privacy導線は入口左下・展示室footer左端（既存右側案内再表示維持）。盾チェック線画＋「プライバシー」、既存補助操作と同じ色・44px以上タップ領域。320〜480pxでは入口の入室ボタンとの衝突を避け1段上に退避。固定の大きなFABやバッジ/警告色を使わない。案内/Detail/LINK中は背景非活性を維持。
- 既存紙面モーダルを再利用、タイトル明朝23px、本文14px/1.9、境界線、×、内部スクロール、Escape/外側操作、背景inert、フォーカス復帰。入室時強制表示なし。見出し→短い目的→現在の計測状態・操作→取得/目的→保持・処理先→削除/問い合わせ。設定操作は「計測を停止する」「計測を許可する」。状態は文字で「計測中」「停止中」「計測できません」を区別。停止は即時反映、再有効化は法適用/eligibility/kill switch等の条件を再評価、強制許可しない。保存できない場合は安全側に倒し停止。背景の閲覧やリンク利用を妨げない。色だけで状態を区別しない。削除方法・保存期間・問い合わせ先は暫定表示、05-5 P01〜P04未承認。
## 2. Component契約案（未実装）
| Component | input | output/責務 |
| --- | --- | --- |
| VisitorCounter | eligible, status, total, newRegistration, reveal deadline | 表示のみ、DB/IDに非依存 |
| PrivacyTrigger | location, disabled | openPrivacy |
| PrivacyDialog | preference, effectiveStatus, notice, optional approved deletion flow | close, setPreference; API呼出・秘密保存なし |
| EntranceOverlay | pause/resume, arrival once | 既存enter/fadeとarrival通知、timer cleanup |
| Controller | origin layer and focus | privacy排他、入口pause/resume、room位置/scroll保持 |
| Telemetry | eligibility, preference, transport | 許可判定、ID/queue/abort、UIに状態だけ提供 |
既存state screen enumへprivacyを単純追加して入口を破壊しない。overlay元を保存、既存welcome/detail/links排他・モーダルフォーカス契約を維持。Mockはnative dialog、製品では既存createPaperDialog/createLayerFocusの統合設計を06-4で行う。再利用責務のみ共有し製品CSSを変更しない。
## 3. Mock/検証
prototypes/atelier-06-0.html: 既存CSSをコピーして追加差分だけ末尾に配置、既存6素材参照。scripts/build-06-0-mock.mjs: 承認済み画像を埋込したオフライン単一HTMLとレビュー用indexを作る。scripts/check-06-0-mock.mjs: 6画面、18 screenshots、見出し/カウンターと入室/Privacy衝突、44px、focus/escape、停止/許可、失敗/条件不明/再訪/多桁、pause/skip/reduced motion、外部通信なしを検証。既存実製品は一切変更しない。RoomのLINK/案内/詳細・左右はモック非対象（disabled）、展示01のみ、入室先はroom固定で初回案内を再現しない。プライバシー設定はモックのメモリのみ、storage/telemetry APIなし。確認用indexから各scenarioを開く。実際のデータ収集や保持・削除処理はない。
## 4. Gate
本人に確認してもらうのは位置・文字・+1演出・privacy左下と紙面・停止/再許可文言。05-5 P01〜P03、法令/正式noticeは引続き未承認。モックに対する明示承認前にsrc/実UI/API変更しない。06-1はP01〜P03の判断後。mockは独立review artifactのみ、main/staging/prod/DNS/D1/計測変更なし。通常CIと別のread-only mock QA。

## 自己査読追記
初回モック試験で正常経路は通過。通信失敗ケースのモーダル状態を「計測できません」に修正し、停止・通信遅延・適用条件不明それぞれの状態表示を追加検証。製品の既存入室先フォーカス契約は維持（mockでは未実装操作をdisabledにしているためprivacy-roomへ仮復帰）。

## 最終検証結果
[run47650464065](https://github.com/airship10may/profile-terawataru/actions/runs/47650464065) success、job146085086260、対象5318093。Chromium 6 viewport・18 screenshot、counter/brand・privacy/enter衝突なし、44px、modal focus/Escape/停止/再許可、遅延・失敗・停止・条件不明の非表示と状態ラベル、再訪・多桁・pause/skip・通常入室/reduced motion、外部通信なし。既存素材6件埋込のstandalone HTML、review index、screenshotsをartifact15987782547に保存、ZIP取得・展開確認済み。初回版もrun47650332397でPASS。PC/縦スマホのスクリーンショットを目視確認。実ブラウザ製品/実機・拡大文字・支援技術・完全コントラスト評価は07で検証、通常CI/静的候補workflowは最終確認時進行中。SET05-5通常CI run47649345882 success確認。本人のモック確認・合意までは06-0未完了、06-1以降開始しない。src/既存UI/main/公開環境/D1/実計測に変更なし。

## 06-0 改訂2（本人指示・方針承認済み、実物確認待ち）
- 前掲の初版外観記述を以下で上書き。入口右上は既存caption-panelの紙素材・留め具・罫線色・影を流用する非操作の小型カード（PC幅112px、スマホ100px）。上段「来訪者数」11px、下段は7セグメントSVG（実描画高さ最大21px、モバイル19px、濃い青灰#304b5b）。外部フォント追加なし。桁数が増えても切り捨てず縮小。読み上げ用に累計数値と登録ブラウザの注記を持つ。+1は従前どおり小さく1秒（新規登録のみ、実装契約は別）。
- 入口・展示室の導線を盾線画＋Privacyへ。入口#173448、展示室#b7cdddの落ち着いた青系。既存44px操作面を維持。モーダルタイトルもPrivacy、本文日本語。記録する情報・利用目的／保存・取り扱いは既存detail-sectionsとnative details/summaryを使用、初期閉、再開時閉。停止・再許可および削除・問い合わせ説明は常時表示。保持期間・文言は従前の承認待ちを維持。
- 案内のコンパクト表示（縦スマホ・低高横向き）で▷を塗り三角のSVGに変更。既存案内操作色#244761、12px、1.8秒周期中の3px右移動のみ、ボタン自体/紙面は固定。reduced motionでは停止。PC通常案内の文字ボタンは変更しない。モックは既存welcome CSS・5ステップの実原稿を再利用し、案内再表示/専用scenarioを追加。既存製品のスポットライト/スクロール復帰は本実装時にそのまま維持する（モックは簡略再現）。
- 6画面×4種類=24画像、カード/数字/折りたたみ/案内の操作・動き軽減を既存試験へ追加。方針に対する承認は受領、改訂モックを本人が確認するまでは06-0の実装移行ゲートを開かない。製品src・環境・データ収集変更なし。

改訂2試験初回（run47652135677）ではcompact案内のSVGがhidden属性のままになり失敗。SVGElementのhiddenプロパティではなくtoggleAttributeで切替えるよう修正。三角の実移動量3pxをアニメーション時刻指定で検証する試験へ強化。

改訂2最終結果: [run47652253591](https://github.com/airship10may/profile-terawataru/actions/runs/47652253591) のmock試験成功、対象1e6360c、job146090745659、artifact15988718291（SHA256 381bff784b0ae8b679bf10380bbb7ce67c0916cbd92bb961c0b9d607eae1a65f）。6 viewport×4画面24 screenshots、既存回帰・紙カード・7セグ数字・折りたたみ2項目の開閉・案内5stepと三角の3px実移動/ボタン不動/動き軽減・外部通信なし。ZIP取得/展開/ハッシュ照合、390×844入口・展示室・Privacy・案内の目視確認済み。実機/実製品統合は未実施、他のCIは別途判定。方針承認済み、修正版モックの確認待ち。保持/削除/法適用など05-5の条件を維持。

## 06-0 改訂3（本人指示）
- Privacyは展示室footer左端だけ。入口DOMから削除し、入口内のPrivacy開閉・一時停止/再開契約は撤回する。既存の入室演出/即時skip/軽減は維持。展示室Privacyは前案より濃く青みのある#91b7d6、背景との可読性確保のため同系暗色#2c4052を操作領域に薄い小面として使用（枠線/強いCTAなし、文字コントラスト4.5以上を検証）。
- モーダルから独立した「記録の削除・お問い合わせ」項目を除去する案。表示していない削除対応を約束しない。既存の「保存・取り扱い」collapseに停止≠既存記録の自動削除、氏名等から特定できない旨を明記。現状はrandom browser IDのみで本人の問い合わせと対応付けられない。独立削除credentialは別案であり未実装・未承認。P02/P03を勝手に廃止しない。法令等によって必要な場合は正式notice/問い合わせ・本人確認手段の確定が必要。入口Privacy撤去によって通知より先に収集する恐れがあるため、初回来訪の入口登録・カウンター表示を許容する通知/同意の適法性を別途検証し、不明なら収集無効・数字非表示。合法かつ通知要件を満たす場合だけ従来の先行登録を採用。入口での実データ収集を新たに承認したとは扱わない。
- compact案内の最初の2文を本人の指定通り差替え。PC通常案内は不変、3〜5文・青三角アニメーション・全文最大高さの共有は維持。正式実装時は承認原稿とcontentSha256を正規手順で更新（現在mockのみ）。6画面×5種類=30 screenshots。入口Privacy不存在、展示室操作と色、2 collapseのみ、指定案内文、長文時の紙面寸法・矢印との干渉、既存回帰を検証。未承認事項は継続。src/実環境は変更しない。

改訂3最終結果: [run47653795324](https://github.com/airship10may/profile-terawataru/actions/runs/47653795324) mock試験成功、対象ccff592、job146095504299、artifact15989147325（SHA256 a74a0f8b99525bcdc2221237b45f317ceae4199008ae2cf31bad96c88d913cb6）。6 viewport×5画面30 screenshots、入口Privacy不存在、展示室のPrivacy開閉・2 collapse・停止/再許可・指定文言2ステップと紙面寸法・既存動作回帰を確認。Privacy色の計算コントラスト約5.07:1。ZIP取得/展開/ハッシュ照合・390×844の5画面目視済み。実製品/実機・正式通知と保持/削除契約は未確定、他CIの完了とは区別する。改訂3の実物確認待ち。src/本番/staging/実収集は未変更。
