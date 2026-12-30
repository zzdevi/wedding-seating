import { describe, expect, test } from 'vitest';
import { exportChartCsv, parseChartJson, serializeChart } from '../src/storage';
import type { ChartState } from '../src/types';

const sample: ChartState = {
  version: 1,
  eventName: 'Lee wedding',
  locale: 'en',
  guests: [
    { id: 'a', name: 'Ada', group: 'Byron', meal: 'fish', notes: '', tableId: 't1' },
    { id: 'b', name: 'Alan', group: 'Turing', meal: 'chicken', notes: 'plus one', tableId: null },
  ],
  tables: [{ id: 't1', name: 'Table 1', shape: 'round', capacity: 8, x: 30, y: 40 }],
  rules: [{ id: 'r1', kind: 'together', guestIds: ['a', 'b'] }],
};

describe('chart JSON', () => {
  test('round-trips a chart through serialize and parse', () => {
    const json = serializeChart(sample);
    expect(parseChartJson(json)).toEqual(sample);
  });

  test('rejects invalid JSON payloads', () => {
    expect(() => parseChartJson('{"hello":true}')).toThrow(/chart/i);
  });
});

describe('exportChartCsv', () => {
  test('includes table assignment and rule names', () => {
    const csv = exportChartCsv(sample);
    expect(csv.split('\n')[0]).toBe(
      'name,group,meal,notes,table,must_sit_with,must_not_sit_with',
    );
    expect(csv).toContain('Ada,Byron,fish,,Table 1,Alan,');
    expect(csv).toContain('Alan,Turing,chicken,plus one,,Ada,');
  });
});
