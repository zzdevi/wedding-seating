import { describe, expect, test } from 'vitest';
import { parseCapacity } from '../src/chart';

describe('parseCapacity', () => {
  test('rejects empty or out-of-range values', () => {
    expect(parseCapacity('')).toBeNull();
    expect(parseCapacity('0')).toBeNull();
    expect(parseCapacity('99')).toBeNull();
    expect(parseCapacity('2.5')).toBeNull();
  });

  test('accepts whole numbers from 1 to 20', () => {
    expect(parseCapacity('8')).toBe(8);
    expect(parseCapacity(1)).toBe(1);
  });
});
