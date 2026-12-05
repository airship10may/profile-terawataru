# Atelier — コンポーネント設計
- Phase: 05
- Status: Draft / Review required
- Version: 0.1
- Date: 2026-12-05
- References: [DESIGN.md](DESIGN.md), [ARCHITECTURE.md](ARCHITECTURE.md)

| 部品 | 入力 | 出力/イベント | 責務と契約 |
| --- | --- | --- | --- |
| EntranceOverlay / FootprintTrail | motion設定、表示状態 | enter | 10歩・不規則な間隔・順次消失、有限の入室、スキップ。解除時タイマー停止 |
| WelcomeDialog | portrait、welcomeSteps、現在step | next、skip、complete | 左下の案内、背景非活性、フォーカス制御。保存はstorageに委譲 |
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
