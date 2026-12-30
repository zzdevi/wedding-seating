import { isLocale } from './languages';
import type { ChartState, Guest, SeatRule, Table } from './types';

export const STORAGE_KEY = 'wedding-seating-chart-v1';

export function serializeChart(state: ChartState): string {
  return JSON.stringify(state, null, 2);
}

export function parseChartJson(raw: string): ChartState {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('This file is not a valid seating chart.');
  }
  if (!isChartState(data)) {
    throw new Error('This file is not a valid seating chart.');
  }
  return data;
}

export function exportChartCsv(state: ChartState): string {
  const header = 'name,group,meal,notes,table,must_sit_with,must_not_sit_with';
  const tableName = new Map(state.tables.map((table) => [table.id, table.name]));
  const guestName = new Map(state.guests.map((guest) => [guest.id, guest.name]));
  const lines = state.guests.map((guest) => {
    const together = relatedNames(state.rules, guest.id, 'together', guestName);
    const apart = relatedNames(state.rules, guest.id, 'apart', guestName);
    return [
      guest.name,
      guest.group,
      guest.meal,
      guest.notes,
      guest.tableId ? (tableName.get(guest.tableId) ?? '') : '',
      together.join('; '),
      apart.join('; '),
    ]
      .map(csvEscape)
      .join(',');
  });
  return [header, ...lines].join('\n');
}

export function loadChart(): ChartState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseChartJson(raw) : null;
  } catch {
    return null;
  }
}

export function saveChart(state: ChartState): void {
  localStorage.setItem(STORAGE_KEY, serializeChart(state));
}

function relatedNames(
  rules: SeatRule[],
  guestId: string,
  kind: SeatRule['kind'],
  guestName: Map<string, string>,
): string[] {
  return rules
    .filter((rule) => rule.kind === kind && rule.guestIds.includes(guestId))
    .map((rule) => {
      const otherId = rule.guestIds[0] === guestId ? rule.guestIds[1] : rule.guestIds[0];
      return guestName.get(otherId) ?? '';
    })
    .filter(Boolean);
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function isChartState(value: unknown): value is ChartState {
  if (!value || typeof value !== 'object') return false;
  const chart = value as Partial<ChartState>;
  return (
    chart.version === 1 &&
    typeof chart.eventName === 'string' &&
    isLocale(chart.locale) &&
    Array.isArray(chart.guests) &&
    chart.guests.every(isGuest) &&
    Array.isArray(chart.tables) &&
    chart.tables.every(isTable) &&
    Array.isArray(chart.rules) &&
    chart.rules.every(isRule)
  );
}

function isGuest(value: unknown): value is Guest {
  if (!value || typeof value !== 'object') return false;
  const guest = value as Partial<Guest>;
  return (
    typeof guest.id === 'string' &&
    typeof guest.name === 'string' &&
    typeof guest.group === 'string' &&
    typeof guest.meal === 'string' &&
    typeof guest.notes === 'string' &&
    (guest.tableId === null || typeof guest.tableId === 'string')
  );
}

function isTable(value: unknown): value is Table {
  if (!value || typeof value !== 'object') return false;
  const table = value as Partial<Table>;
  return (
    typeof table.id === 'string' &&
    typeof table.name === 'string' &&
    (table.shape === 'round' || table.shape === 'rect') &&
    typeof table.capacity === 'number' &&
    typeof table.x === 'number' &&
    typeof table.y === 'number'
  );
}

function isRule(value: unknown): value is SeatRule {
  if (!value || typeof value !== 'object') return false;
  const rule = value as Partial<SeatRule>;
  return (
    typeof rule.id === 'string' &&
    (rule.kind === 'together' || rule.kind === 'apart') &&
    Array.isArray(rule.guestIds) &&
    rule.guestIds.length === 2 &&
    typeof rule.guestIds[0] === 'string' &&
    typeof rule.guestIds[1] === 'string'
  );
}
