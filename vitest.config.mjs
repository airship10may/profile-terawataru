// 単体検査はViteの公開ビルド設定から分離し、公開承認を迂回しない。
export default { test: { environment: 'node' } };
