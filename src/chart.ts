import { createId } from './ids';
import type { ChartState, Locale, ParsedGuest, ParsedRule, RuleKind, TableShape } from './types';

export function createEmptyChart(locale: Locale = 'en'): ChartState {
  return {
    version: 1,
    eventName: locale === 'ru' ? 'Наша свадьба' : 'Our wedding',
    locale,
    guests: [],
    tables: [],
    rules: [],
  };
}

export function addParsedGuests(state: ChartState, parsed: ParsedGuest[], namedRules: ParsedRule[] = []): ChartState {
  const guests = [...state.guests];
  for (const item of parsed) {
    guests.push({
      id: createId('g'),
      name: item.name,
      group: item.group,
      meal: item.meal,
      notes: item.notes,
      tableId: null,
    });
  }

  const rules = [...state.rules];
  const byName = new Map(guests.map((guest) => [guest.name.trim().toLowerCase(), guest.id]));
  for (const named of namedRules) {
    const a = byName.get(named.names[0].trim().toLowerCase());
    const b = byName.get(named.names[1].trim().toLowerCase());
    if (!a || !b || a === b) continue;
    if (hasRule(rules, named.kind, a, b)) continue;
    rules.push({ id: createId('r'), kind: named.kind, guestIds: [a, b] });
  }

  return { ...state, guests, rules };
}

export function addTable(state: ChartState, name: string, shape: TableShape, capacity: number): ChartState {
  const index = state.tables.length;
  const table = {
    id: createId('t'),
    name: name.trim() || `Table ${index + 1}`,
    shape,
    capacity: Math.max(1, Math.min(20, Math.round(capacity) || 8)),
    x: 3 + (index % 2) * 48,
    y: 3 + Math.floor(index / 2) * 47,
  };
  return { ...state, tables: [...state.tables, table] };
}

export function addRule(state: ChartState, kind: RuleKind, guestA: string, guestB: string): ChartState | null {
  if (!guestA || !guestB || guestA === guestB) return null;
  if (hasRule(state.rules, kind, guestA, guestB)) return null;
  return {
    ...state,
    rules: [...state.rules, { id: createId('r'), kind, guestIds: [guestA, guestB] }],
  };
}

export function guestName(state: ChartState, id: string): string {
  return state.guests.find((guest) => guest.id === id)?.name ?? id;
}

function hasRule(rules: ChartState['rules'], kind: RuleKind, a: string, b: string): boolean {
  return rules.some(
    (rule) =>
      rule.kind === kind &&
      ((rule.guestIds[0] === a && rule.guestIds[1] === b) || (rule.guestIds[0] === b && rule.guestIds[1] === a)),
  );
}
