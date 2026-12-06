# v1.1.0 / 06 — 統合検証・技術査読
Status: COMPLETE (automated QA / self review); release approval and unverified exceptions pending
- 基準: 8cdb9de18e144ddfc00b18a87e01ff27f81dee9a の合格CI 47608480778と追加監査47608480781。main f551e7b6336a705b525138f0720474b335930ec9 は未変更。
- release-candidate 15970457010を取得し、CI/axeジョブの3つのdist-manifestの完全一致、17ファイルの実バイト長とSHA-256、未登録資材がないことを照合。1,919,207 bytes。原稿digest 30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2。
- 初回公開版との差分査読：7展示のartwork属性・全12 URLが一致、画像・OGP・lockfile・公開workflowに変更なし。01〜04/03b/03cに限定したコード差分。配信物は静的17ファイル、DB/外部API/Cloudflare追加なし。公開ゲートはmain・手動・enabled・承認SHA・現main一致、QA成功後のみdist公開。公開権限/設定の現値は07で確認。
- 既存CI: 89単体、37 E2E、27視覚、112実原稿、80案内、49縦スマホ展示、9互換、56文字拡大全合格。追加監査30状態 axe違反0、incomplete49（color-contrast30、label-content-name-mismatch19）。装飾記号▷/×には用途を示すaria-label。手動の対比/支援技術評価は自動検査と別扱い。
- 06自己査読: 追加監査の実レンダー1440×900/390×844/390×660の入口、案内3/4、通常展示、詳細展開、LINKを確認。縦スマホ7条件の案内高112px、caption上部露出最小69.88%、タイトル全可視、nav重複なし、scrollY=0（guide-layout.jsonの実値）。実機は未確認。
- 06追加ハーネス: 既存の追加axe監査はexhibit-01だけだったため、実原稿の全7展示のdetails展開（関連リンクを含む）を3条件で監査し、全7展示×3の再案内完走・位置維持・inert・focus復帰を追加。15案内ラベルを実DOMで確認する。製品ソース変更なし。追加CI/監査の結果待ち。
- ローカル再レンダーは実行環境のブラウザがlocalhostへの遷移をERR_BLOCKED_BY_ADMINISTRATORで拒否したためNOT RUN。GitHub Actions上の実ブラウザ証跡を使用。外部リンク到達、実機iOS/Android・支援技術、別担当独立レビューは未実施。本人の公開判断まで07は保留、公開承認変数・main・環境を変更しない。

## 最終候補の統合結果
- 対象候補: fadc086fcd111bfdcd8a4cf9848b1f6864b98b24。[統合CI 47609246119](https://github.com/airship10may/profile-terawataru/actions/runs/47609246119) success。89単体、37 E2E、27視覚（33比較状態、最大差0px/0.365%）、隔離本番ビルド、実原稿112、案内80、縦スマホ展示49、互換性9、dist棚卸し全合格。artifact release-candidate 15971055093 / qa-evidence 15970882041。
- [追加監査 47609246114](https://github.com/airship10may/profile-terawataru/actions/runs/47609246114) success。axe 48状態/違反0、incomplete85（color-contrast48、label-content-name-mismatch37）。全7展示の詳細展開3条件・関連リンク開閉、案内再表示21/21、ラベル15/15、文字拡大56/56。記録: axe.json、guide-replay.json、symbol-names.json、text-resize.json。accessibility 15970183422 / performance 15970577741。
- Lighthouse 13.7.0 mobile98/97/100（中央値98）、desktop100/100/100（中央値100）、CLS全0。目標90以上。
- 06候補ZIPを取得し、auditのdist-manifest.jsonと完全一致。04候補との17ファイルのSHA-256/bytesも一致。ZIP内の全17実ファイルを再ハッシュして一致、余剰なし（別途manifest1件）。総1,919,207 bytes。候補ZIP SHA-256 487f35b543141e5ecc375d07ddd9e9ecdeea243db27948cf21c0cc2299d15577。最後の記録コミットはdocsのみのため製品候補はこのSHAで固定。
- 390×660の追加実レンダーで全6追加展示の展開状態を自己査読。長文は紙面内部スクロールで閲覧できる。関連リンク本文・共通LINK、閉じる操作が表示契約に従う。
- axeのsymbol関連37件はclose24/advance10/closeLinks3。×/▷は文字ラベルではなく操作を示す図形で、aria-labelは詳細を閉じる/LINKを閉じる/次へ/展示へ。案内15ラベルを実DOM検証済。実読み上げは未検証。
- コントラストの代表サンプル: Chromium 390×660の監査PNGの文字近傍の背景色とCSS前景色を用いた概算最小比。入口ラベル8.89、入室6.99、案内人名5.18、本文9.71、▷7.24、ヘッダー10.99、ナビ番号4.51、解説タイトル9.17、リード6.73、番号5.63、詳細導線6.21、案内再表示7.87。代表サンプルは4.5以上（図形は3以上目安）。背景の全画素・全状態・ズーム/実機での完全測定ではない。全WCAG AA適合は断定しない。

## T01–T18判定
| ID | 結果 | 根拠・未実施 |
| --- | --- | --- |
| T01 | PASS | clean install/build/HTTP/asset |
| T02–03 | PASS | 足跡・フェード・skip/fallback・動き軽減・一度だけ |
| T04–05 | PASS | 80案内、21再案内、保存・復帰 |
| T06–08 | PASS | 全展示/操作/詳細/関連リンク/キーボード |
| T09 | PARTIAL | 12 URL/安全属性/リンク表示PASS、外部実疎通NOT RUN |
| T10 | PASS | validation/負例/fixture除外 |
| T11 | PARTIAL | 16画面/49縦持ち/56拡大PASS、実機safe area・可変ツールバーNOT RUN |
| T12 | PARTIAL | キーボード/タッチエミュレーション/48 axe/代表対比PASS、支援技術・全面手動対比NOT RUN |
| T13 | PASS | 視覚回帰・実レンダー自己査読、独立レビュー別記 |
| T14 | PARTIAL | 7展示・承認原稿照合PASS、独立初見ユーザー評価NOT RUN |
| T15 | PARTIAL | 静的HTML/OGP PASS、公開後URLとSNS側反映は07 |
| T16 | PASS | 性能90以上・画像失敗/遅延・外部API不要 |
| T17 | PASS | 型/部品境界/差分自己査読 |
| T18 | PARTIAL | 公開ゲート静的/負例PASS、最終main・承認・公開疎通は07 |

## 公開前の判断
既知のP0/P1は今回実施範囲では検出なし。06の実行可能な検証・自己査読は完了。独立レビューは別担当がいないためBLOCKED、実機iOS/Android・VoiceOver等はNOT RUN、全状態対比手動確認と外部URL実疎通は未完。これらは本人が公開前に確認/例外承認するまで公開不可。公開承認の付与、main統合、version整合、Pages手動公開は07。main・Pages設定・Cloudflareは変更していない。
