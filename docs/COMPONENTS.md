# Atelier — コンポーネント設計
- Phase: 05
- Status: Approved / implementation details pending
- Version: 1.0
- Date: 2026-12-05
- References: [DESIGN.md](DESIGN.md), [ARCHITECTURE.md](ARCHITECTURE.md)

| 部品 | 入力 | 出力/イベント | 責務と契約 |
| --- | --- | --- | --- |
| EntranceOverlay / FootprintTrail | motion設定、表示状態 | enter | 10歩・不規則な間隔・順次消失、最後の消失後550msフェード、有限の入室、即時スキップ。歩行/フェードの別タイマーと完了イベントを一度だけ処理し解除。背面の準備はcontrollerに委譲 |
| WelcomeDialog | portrait、WelcomeStep[]、現在step、照射対象HTMLElement（任意） | next、skip、complete | PC左下・縦スマホ下部（短文、112px目標、紙面全面タップ、右下▷、ネイティブボタンの操作・読み上げを維持）・中間幅/低高横向き上部の一定寸法の紙面。アイコン中央揃え、対象周囲を暗くする非操作スポット。縦スマホは展示不変・解説板の部分重複可、退避配置時のみ必要な背面スクロールと復帰。背景非活性・フォーカスは親に委譲、保存はstorageに委譲 |
| Header | portrait、サイト名 | openLinks | 円形アイコン、Atelier、LINK。モック操作なし |
| FramedArtwork | artwork、alt、frame | load/error | 額縁と作品の独立配置。失敗時も解説・操作を維持 |
| ExhibitCaption | displayNumber、title、lead | openDetail | 右上のクリックアイコンと詳細、タイトル下の罫線、カード全体の単一操作面。hover/active/focus |
| ExhibitNavigation | index、count | prev/next | 44pxボタン、中央SVG、端無効、現在位置。PC下部中央・モバイル中間 |
| ExhibitDetailDialog | exhibit、sections、links | close | 固定位置・内部スクロール・折りたたみ・外側クリック・Escape・閉じる。操作元へ復帰 |
| ExternalLinksDialog | links | close | 有効な共通外部リンクのみ。展示位置不変 |
| GuideReplay | 表示状態 | openWelcome | 初回案内の再表示 |
| ModalController | activeLayer、opener | open/close | レイヤーの排他、背景非活性、フォーカス制御と復帰。閉じるイベントを統合 |
| StorageAdapter | versioned key | read/save | フラグのみ、例外を吸収、他のサイトや展示データと分離 |

DOM/CSSは04c.6の視覚基準を保持し、必要に応じてネイティブdialog等を採用する。キーボード操作、動き軽減、フォーカス、画像代替テキスト、長文・小型画面を部品契約に含める。カード内に複数の競合操作を追加しない。状態管理・ストレージ・コンテンツ検証は描画から分離し、単体テスト可能にする。最終的なAPIと実装ファイル粒度はPhase 06〜07で確定する。

## 実装規約
- 部品は型付き入力とイベントを通じて連携する。他部品のDOM、内部状態、ストレージを直接操作しない。controllerがイベントを受けて状態遷移と描画の同期を行う。
- DetailとLINKの共通ダイアログ制御、操作ボタン、画像表示等は実際に共有する責務に限って共通化する。表示情報や振る舞いの差分は入力により表現し、巨大な汎用部品にしない。
- イベントリスナー・タイマー・フォーカス制御などの副作用は部品のライフサイクルで解放・復帰する。再描画時に重複登録しない。
- 主要な処理ブロックに日本語の概略コメントを記載する。責務と非自明な設計意図を中心とし、コメントと実装を同期する。
- 変更は部品契約・関連テスト・視覚基準に照らして検証する。未要求の追加機能は本版で導入しない。
