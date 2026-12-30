import { describe, expect, test } from 'vitest';
import { autoArrange, findViolations } from '../src/arrange';
import type { ChartState, Guest, Table } from '../src/types';

function guest(partial: Partial<Guest> & Pick<Guest, 'id' | 'name'>): Guest {
  return {
    group: '',
    meal: '',
    notes: '',
    tableId: null,
    ...partial,
  };
}

function table(partial: Partial<Table> & Pick<Table, 'id' | 'name'>): Table {
  return {
    shape: 'round',
    capacity: 4,
    x: 20,
    y: 20,
    ...partial,
  };
}

function chart(overrides: Partial<ChartState> = {}): ChartState {
  return {
    version: 1,
    eventName: 'Test wedding',
    locale: 'en',
    guests: [],
    tables: [],
    rules: [],
    ...overrides,
  };
}

describe('autoArrange', () => {
  test('seats every guest when capacity is enough', () => {
    const state = chart({
      guests: [
        guest({ id: 'a', name: 'Ada' }),
        guest({ id: 'b', name: 'Alan' }),
        guest({ id: 'c', name: 'Grace' }),
      ],
      tables: [table({ id: 't1', name: 'Table 1', capacity: 4 })],
    });

    const next = autoArrange(state);
    expect(next.guests.every((g) => g.tableId === 't1')).toBe(true);
    expect(findViolations(next)).toEqual([]);
  });

  test('keeps a family at the same table when they fit', () => {
    const state = chart({
      guests: [
        guest({ id: 'a', name: 'Ann', group: 'Lee' }),
        guest({ id: 'b', name: 'Ben', group: 'Lee' }),
        guest({ id: 'c', name: 'Cara', group: 'Ng' }),
        guest({ id: 'd', name: 'Dan', group: 'Ng' }),
      ],
      tables: [
        table({ id: 't1', name: 'Table 1', capacity: 2 }),
        table({ id: 't2', name: 'Table 2', capacity: 2 }),
      ],
    });

    const next = autoArrange(state);
    const lee = next.guests.filter((g) => g.group === 'Lee').map((g) => g.tableId);
    const ng = next.guests.filter((g) => g.group === 'Ng').map((g) => g.tableId);
    expect(new Set(lee).size).toBe(1);
    expect(new Set(ng).size).toBe(1);
    expect(lee[0]).not.toBe(ng[0]);
  });

  test('honors must-sit-together rules across groups', () => {
    const state = chart({
      guests: [
        guest({ id: 'a', name: 'Ada', group: 'A' }),
        guest({ id: 'b', name: 'Alan', group: 'B' }),
        guest({ id: 'c', name: 'Cara', group: 'C' }),
      ],
      tables: [
        table({ id: 't1', name: 'Table 1', capacity: 2 }),
        table({ id: 't2', name: 'Table 2', capacity: 2 }),
      ],
      rules: [{ id: 'r1', kind: 'together', guestIds: ['a', 'b'] }],
    });

    const next = autoArrange(state);
    const ada = next.guests.find((g) => g.id === 'a');
    const alan = next.guests.find((g) => g.id === 'b');
    expect(ada?.tableId).toBe(alan?.tableId);
    expect(ada?.tableId).toBeTruthy();
  });

  test('keeps must-not-sit-together guests at different tables', () => {
    const state = chart({
      guests: [
        guest({ id: 'a', name: 'Ada' }),
        guest({ id: 'b', name: 'Alan' }),
        guest({ id: 'c', name: 'Grace' }),
        guest({ id: 'd', name: 'Edsger' }),
      ],
      tables: [
        table({ id: 't1', name: 'Table 1', capacity: 2 }),
        table({ id: 't2', name: 'Table 2', capacity: 2 }),
      ],
      rules: [{ id: 'r1', kind: 'apart', guestIds: ['a', 'b'] }],
    });

    const next = autoArrange(state);
    const ada = next.guests.find((g) => g.id === 'a');
    const alan = next.guests.find((g) => g.id === 'b');
    expect(ada?.tableId).toBeTruthy();
    expect(alan?.tableId).toBeTruthy();
    expect(ada?.tableId).not.toBe(alan?.tableId);
  });

  test('seats the couple at the head table', () => {
    const state = chart({
      guests: [
        guest({ id: 'c1', name: 'Maya Chen', group: 'Couple' }),
        guest({ id: 'c2', name: 'Jordan Lee', group: 'Couple' }),
        guest({ id: 'a', name: 'Ann', group: 'Lee' }),
        guest({ id: 'b', name: 'Ben', group: 'Lee' }),
        guest({ id: 'd', name: 'Dee', group: 'Lee' }),
      ],
      tables: [
        table({ id: 't_head', name: 'Head table', shape: 'rect', capacity: 8 }),
        table({ id: 't_garden', name: 'Garden', capacity: 8 }),
      ],
    });
    const next = autoArrange(state);
    expect(next.guests.find((guest) => guest.id === 'c1')?.tableId).toBe('t_head');
    expect(next.guests.find((guest) => guest.id === 'c2')?.tableId).toBe('t_head');
  });

  test('leaves extra guests unseated when there are no tables', () => {
    const state = chart({
      guests: [guest({ id: 'a', name: 'Ada' }), guest({ id: 'b', name: 'Alan' })],
    });
    const next = autoArrange(state);
    expect(next.guests.every((g) => g.tableId === null)).toBe(true);
    expect(findViolations(next).map((v) => v.kind)).toContain('unseated');
  });

  test('never overfills a table', () => {
    const state = chart({
      guests: [
        guest({ id: 'a', name: 'A' }),
        guest({ id: 'b', name: 'B' }),
        guest({ id: 'c', name: 'C' }),
      ],
      tables: [table({ id: 't1', name: 'Table 1', capacity: 2 })],
    });

    const next = autoArrange(state);
    const seated = next.guests.filter((g) => g.tableId === 't1');
    expect(seated).toHaveLength(2);
    expect(next.guests.filter((g) => !g.tableId)).toHaveLength(1);
  });
});

describe('findViolations', () => {
  test('reports together, apart, capacity, and unseated problems', () => {
    const state = chart({
      guests: [
        guest({ id: 'a', name: 'Ada', tableId: 't1' }),
        guest({ id: 'b', name: 'Alan', tableId: 't2' }),
        guest({ id: 'c', name: 'Grace', tableId: 't1' }),
        guest({ id: 'd', name: 'Edsger', tableId: 't1' }),
        guest({ id: 'e', name: 'Unseated' }),
      ],
      tables: [table({ id: 't1', name: 'Head', capacity: 2 }), table({ id: 't2', name: 'Garden', capacity: 4 })],
      rules: [
        { id: 'r1', kind: 'together', guestIds: ['a', 'b'] },
        { id: 'r2', kind: 'apart', guestIds: ['a', 'c'] },
      ],
    });

    const kinds = findViolations(state).map((v) => v.kind).sort();
    expect(kinds).toEqual(['apart', 'capacity', 'together', 'unseated']);
  });

  test('reports a family split across tables', () => {
    const state = chart({
      guests: [
        guest({ id: 'a', name: 'Ann', group: 'Lee', tableId: 't1' }),
        guest({ id: 'b', name: 'Ben', group: 'Lee', tableId: 't2' }),
      ],
      tables: [table({ id: 't1', name: 'One' }), table({ id: 't2', name: 'Two' })],
    });
    expect(findViolations(state).map((v) => v.kind)).toContain('family');
  });
});
