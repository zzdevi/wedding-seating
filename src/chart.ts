import { createId } from './ids';
import { t } from './i18n';
import type { ChartState, Locale, ParsedGuest, ParsedRule, RuleKind, TableShape } from './types';

export function createEmptyChart(locale: Locale = 'en'): ChartState {
  return {
    version: 1,
    eventName: t(locale, 'defaultEvent'),
    locale,
    guests: [],
    tables: [],
    rules: [],
  };
}

/** The default event name in any language, so it can follow the page until the user changes it. */
export function isDefaultEvent(name: string): boolean {
  return __DEFAULT_EVENTS__.includes(name);
}

/** Saved charts keep their data and take the language of the page. */
export function adoptLocale(state: ChartState, locale: Locale): ChartState {
  const eventName = isDefaultEvent(state.eventName) ? t(locale, 'defaultEvent') : state.eventName;
  return { ...state, locale, eventName };
}

export function addParsedGuests(state: ChartState, parsed: ParsedGuest[], namedRules: ParsedRule[] = []): ChartState {
  const guests = [...state.guests];
  const existing = new Set(guests.map((guest) => guest.name.trim().toLowerCase()));
  const tablesByName = new Map(state.tables.map((table) => [table.name.trim().toLowerCase(), table.id]));

  for (const item of parsed) {
    const key = item.name.trim().toLowerCase();
    if (!key || existing.has(key)) continue;
    existing.add(key);
    const tableId = item.table ? (tablesByName.get(item.table.trim().toLowerCase()) ?? null) : null;
    guests.push({
      id: createId('g'),
      name: item.name.trim(),
      group: item.group,
      meal: item.meal,
      notes: item.notes,
      tableId,
    });
  }

  const rules = [...state.rules];
  const byName = new Map(guests.map((guest) => [guest.name.trim().toLowerCase(), guest.id]));
  for (const named of namedRules) {
    const a = byName.get(named.names[0].trim().toLowerCase());
    const b = byName.get(named.names[1].trim().toLowerCase());
    if (!a || !b || a === b) continue;
    if (hasRule(rules, named.kind, a, b) || hasRule(rules, named.kind === 'together' ? 'apart' : 'together', a, b)) {
      continue;
    }
    rules.push({ id: createId('r'), kind: named.kind, guestIds: [a, b] });
  }

  return { ...state, guests, rules };
}

export function addTable(
  state: ChartState,
  name: string,
  shape: TableShape,
  capacity: number,
  locale: Locale = state.locale,
): ChartState {
  const index = state.tables.length;
  const fallback = t(locale, 'defaultTable', { n: index + 1 });
  const base = name.trim() || fallback;
  const table = {
    id: createId('t'),
    name: uniqueTableName(state, base),
    shape,
    capacity: Math.max(1, Math.min(20, Math.round(capacity) || 8)),
    x: 3 + (index % 2) * 48,
    y: 3 + Math.floor(index / 2) * 50,
  };
  return { ...state, tables: [...state.tables, table] };
}

export function addRule(state: ChartState, kind: RuleKind, guestA: string, guestB: string): ChartState | null {
  if (!guestA || !guestB || guestA === guestB) return null;
  if (hasRule(state.rules, kind, guestA, guestB)) return null;
  if (hasRule(state.rules, kind === 'together' ? 'apart' : 'together', guestA, guestB)) return null;
  return {
    ...state,
    rules: [...state.rules, { id: createId('r'), kind, guestIds: [guestA, guestB] }],
  };
}

export function ruleProblem(
  state: ChartState,
  kind: RuleKind,
  guestA: string,
  guestB: string,
): 'needTwoGuests' | 'pickTwoGuests' | 'sameGuest' | 'ruleExists' | 'ruleConflict' | null {
  if (state.guests.length < 2) return 'needTwoGuests';
  if (!guestA || !guestB) return 'pickTwoGuests';
  if (guestA === guestB) return 'sameGuest';
  if (hasRule(state.rules, kind, guestA, guestB)) return 'ruleExists';
  if (hasRule(state.rules, kind === 'together' ? 'apart' : 'together', guestA, guestB)) return 'ruleConflict';
  return null;
}

export function parseCapacity(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const numeric = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 20) return null;
  return numeric;
}

export function guestName(state: ChartState, id: string): string {
  return state.guests.find((guest) => guest.id === id)?.name ?? id;
}

function uniqueTableName(state: ChartState, base: string): string {
  const taken = new Set(state.tables.map((table) => table.name.trim().toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  let n = 2;
  while (taken.has(`${base} ${n}`.toLowerCase())) n += 1;
  return `${base} ${n}`;
}

function hasRule(rules: ChartState['rules'], kind: RuleKind, a: string, b: string): boolean {
  return rules.some(
    (rule) =>
      rule.kind === kind &&
      ((rule.guestIds[0] === a && rule.guestIds[1] === b) || (rule.guestIds[0] === b && rule.guestIds[1] === a)),
  );
}
