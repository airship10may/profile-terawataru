# v1.1.0 / 06 — 統合検証・技術査読
Status: IN PROGRESS
- 基準: 8cdb9de18e144ddfc00b18a87e01ff27f81dee9a の合格CI 47608480778と追加監査47608480781。main f551e7b6336a705b525138f0720474b335930ec9 は未変更。
- release-candidate 15970457010を取得し、CI/axeジョブの3つのdist-manifestの完全一致、17ファイルの実バイト長とSHA-256、未登録資材がないことを照合。1,919,207 bytes。原稿digest 30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2。
- 初回公開版との差分査読：7展示のartwork属性・全12 URLが一致、画像・OGP・lockfile・公開workflowに変更なし。01〜04/03b/03cに限定したコード差分。配信物は静的17ファイル、DB/外部API/Cloudflare追加なし。公開ゲートはmain・手動・enabled・承認SHA・現main一致、QA成功後のみdist公開。公開権限/設定の現値は07で確認。
- 既存CI: 89単体、37 E2E、27視覚、112実原稿、80案内、49縦スマホ展示、9互換、56文字拡大全合格。追加監査30状態 axe違反0、incomplete49（color-contrast30、label-content-name-mismatch19）。装飾記号▷/×には用途を示すaria-label。手動の対比/支援技術評価は自動検査と別扱い。
- 06自己査読: 追加監査の実レンダー1440×900/390×844/390×660の入口、案内3/4、通常展示、詳細展開、LINKを確認。縦スマホ7条件の案内高112px、caption上部露出最小69.88%、タイトル全可視、nav重複なし、scrollY=0（guide-layout.jsonの実値）。実機は未確認。
- 06追加ハーネス: 既存の追加axe監査はexhibit-01だけだったため、実原稿の全7展示のdetails展開（関連リンクを含む）を3条件で監査し、全7展示×3の再案内完走・位置維持・inert・focus復帰を追加。15案内ラベルを実DOMで確認する。製品ソース変更なし。追加CI/監査の結果待ち。
- ローカル再レンダーは実行環境のブラウザがlocalhostへの遷移をERR_BLOCKED_BY_ADMINISTRATORで拒否したためNOT RUN。GitHub Actions上の実ブラウザ証跡を使用。外部リンク到達、実機iOS/Android・支援技術、別担当独立レビューは未実施。本人の公開判断まで07は保留、公開承認変数・main・環境を変更しない。
