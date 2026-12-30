import type { Locale } from './languages';

export type { Locale };
export type TableShape = 'round' | 'rect';
export type RuleKind = 'together' | 'apart';
export type ViolationKind = 'together' | 'apart' | 'capacity' | 'unseated' | 'family';

export interface Guest {
  id: string;
  name: string;
  group: string;
  meal: string;
  notes: string;
  tableId: string | null;
}

export interface Table {
  id: string;
  name: string;
  shape: TableShape;
  capacity: number;
  x: number;
  y: number;
}

export interface SeatRule {
  id: string;
  kind: RuleKind;
  guestIds: [string, string];
}

export interface ChartState {
  version: 1;
  eventName: string;
  locale: Locale;
  guests: Guest[];
  tables: Table[];
  rules: SeatRule[];
}

export interface ParsedGuest {
  name: string;
  group: string;
  meal: string;
  notes: string;
  table?: string;
}

export interface ParsedRule {
  kind: RuleKind;
  names: [string, string];
}

export interface Violation {
  kind: ViolationKind;
  guestIds: string[];
  tableId?: string;
}
