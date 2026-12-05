import { describe, expect, it } from 'vitest';
import { displayNumber } from '../../src/app/display-number';
describe('displayNumber', () => {
  it.each([[0, '01'], [8, '09'], [9, '10'], [99, '100']] as const)('formats %s', (n, label) => expect(displayNumber(n)).toBe(label));
  it.each([-1, 1.5, NaN, Infinity])('rejects %s', n => expect(() => displayNumber(n)).toThrow(RangeError));
});
