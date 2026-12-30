import { describe, expect, test } from 'vitest';
import { parseCsvGuests, parsePastedGuests } from '../src/parse';

describe('parsePastedGuests', () => {
  test('reads one guest name per line', () => {
    const guests = parsePastedGuests('Ada Lovelace\nAlan Turing\n');
    expect(guests.map((g) => g.name)).toEqual(['Ada Lovelace', 'Alan Turing']);
    expect(guests[0].group).toBe('');
  });

  test('reads pipe-separated name, group, meal, and notes', () => {
    const guests = parsePastedGuests('Maya Chen | Chen family | vegetarian | nut allergy');
    expect(guests).toHaveLength(1);
    expect(guests[0]).toMatchObject({
      name: 'Maya Chen',
      group: 'Chen family',
      meal: 'vegetarian',
      notes: 'nut allergy',
    });
  });

  test('skips blank lines and trims names', () => {
    const guests = parsePastedGuests('  \n  Sam  \n\n');
    expect(guests.map((g) => g.name)).toEqual(['Sam']);
  });

  test('keeps comma names intact when the line is not pipe-separated', () => {
    const guests = parsePastedGuests('Smith, John\nМария Иванова');
    expect(guests.map((g) => g.name)).toEqual(['Smith, John', 'Мария Иванова']);
    expect(guests[0].group).toBe('');
  });
});

describe('parseCsvGuests', () => {
  test('imports a header row with group, meal, notes, and rules', () => {
    const csv = [
      'name,group,meal,notes,must_sit_with,must_not_sit_with',
      'Ada Lovelace,Byron,fish,,"Alan Turing","Charles Babbage"',
      'Alan Turing,Turing,chicken,,Ada Lovelace,',
      'Charles Babbage,Babbage,beef,,,Ada Lovelace',
    ].join('\n');

    const result = parseCsvGuests(csv);
    expect(result.guests.map((g) => g.name)).toEqual([
      'Ada Lovelace',
      'Alan Turing',
      'Charles Babbage',
    ]);
    expect(result.guests[0].group).toBe('Byron');
    expect(result.guests[0].meal).toBe('fish');
    expect(result.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'together',
          names: ['Ada Lovelace', 'Alan Turing'],
        }),
        expect.objectContaining({
          kind: 'apart',
          names: ['Ada Lovelace', 'Charles Babbage'],
        }),
      ]),
    );
  });

  test('accepts family and diet header aliases', () => {
    const csv = 'Name,Family,Diet\nPriya Shah,Shah,vegan\n';
    const result = parseCsvGuests(csv);
    expect(result.guests[0]).toMatchObject({
      name: 'Priya Shah',
      group: 'Shah',
      meal: 'vegan',
    });
  });

  test('strips a UTF-8 BOM and reads table assignments', () => {
    const csv = '\ufeffname,group,table\nAda Lovelace,Byron,Garden\n';
    const result = parseCsvGuests(csv);
    expect(result.guests[0]).toMatchObject({
      name: 'Ada Lovelace',
      group: 'Byron',
      table: 'Garden',
    });
  });

  test('accepts semicolon-separated CSV from spreadsheet exports', () => {
    const csv = 'name;group;meal\nAda Lovelace;Byron;fish\n';
    const result = parseCsvGuests(csv);
    expect(result.guests[0]).toMatchObject({
      name: 'Ada Lovelace',
      group: 'Byron',
      meal: 'fish',
    });
  });
});
