// 展示番号を0始まりのインデックスから生成する。表示用の純粋関数。
export function displayNumber(index: number): string {
  if (!Number.isSafeInteger(index) || index < 0) throw new RangeError('Invalid exhibit index');
  return String(index + 1).padStart(2, '0');
}
