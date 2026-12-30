import { describe, expect, test } from 'vitest';
import { guestMatchesQuery } from '../src/search';
import type { Guest } from '../src/types';

const maya: Guest = {
  id: 'g1',
  name: 'Maya Chen',
  group: 'Couple',
  meal: 'fish',
  notes: 'nut allergy',
  tableId: 't_head',
};

describe('guestMatchesQuery', () => {
  test('finds a seated guest by name, including Cyrillic', () => {
    expect(guestMatchesQuery(maya, 'Maya')).toBe(true);
    expect(
      guestMatchesQuery(
        { ...maya, name: 'Иван Петров', tableId: 't1' },
        'Иван Петров',
      ),
    ).toBe(true);
  });

  test('matches meal and notes as well as name', () => {
    expect(guestMatchesQuery(maya, 'allergy')).toBe(true);
    expect(guestMatchesQuery(maya, 'zzz')).toBe(false);
  });
});
