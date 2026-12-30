import { describe, expect, test } from 'vitest';
import { addParsedGuests, addRule, createEmptyChart } from '../src/chart';

describe('addParsedGuests', () => {
  test('skips duplicate names and restores table assignments by table name', () => {
    const start = {
      ...createEmptyChart('en'),
      guests: [
        { id: 'g1', name: 'Ada Lovelace', group: 'Byron', meal: '', notes: '', tableId: null },
      ],
      tables: [{ id: 't1', name: 'Garden', shape: 'round' as const, capacity: 8, x: 3, y: 3 }],
    };

    const next = addParsedGuests(start, [
      { name: 'Ada Lovelace', group: 'Byron', meal: 'fish', notes: '', table: 'Garden' },
      { name: 'Alan Turing', group: 'Turing', meal: 'chicken', notes: '', table: 'Garden' },
    ]);

    expect(next.guests.map((guest) => guest.name)).toEqual(['Ada Lovelace', 'Alan Turing']);
    expect(next.guests.find((guest) => guest.name === 'Alan Turing')?.tableId).toBe('t1');
  });
});

describe('addRule', () => {
  test('rejects a together rule when the same pair already must sit apart', () => {
    const start = {
      ...createEmptyChart('en'),
      guests: [
        { id: 'a', name: 'Ada', group: '', meal: '', notes: '', tableId: null },
        { id: 'b', name: 'Alan', group: '', meal: '', notes: '', tableId: null },
      ],
      rules: [{ id: 'r1', kind: 'apart' as const, guestIds: ['a', 'b'] as [string, string] }],
    };
    expect(addRule(start, 'together', 'a', 'b')).toBeNull();
  });
});
