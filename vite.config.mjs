// Pagesの配信パスと素材の独立配信を固定。画像をJS/CSSに再埋め込みしない。
export default {
  base: '/profile-terawataru/',
  build: { target: 'es2022', emptyOutDir: true, assetsInlineLimit: 0 },
  server: { host: '127.0.0.1' },
};
