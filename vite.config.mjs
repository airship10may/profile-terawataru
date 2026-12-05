// GitHub Pagesの配信パスと開発専用のビルドを明示する。
export default {
  base: '/profile-terawataru/',
  build: { target: 'es2022', emptyOutDir: true },
  server: { host: '127.0.0.1' },
};
