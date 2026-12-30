import type { ParsedGuest, ParsedRule, RuleKind } from './types';

const NAME_KEYS = ['name', 'guest', 'guest name', 'full name'];
const GROUP_KEYS = ['group', 'family', 'household', 'party'];
const MEAL_KEYS = ['meal', 'diet', 'dietary', 'menu'];
const NOTES_KEYS = ['notes', 'note', 'comment', 'comments'];
const TABLE_KEYS = ['table', 'table name', 'seating'];
const TOGETHER_KEYS = ['must_sit_with', 'together', 'sit_with', 'must sit with'];
const APART_KEYS = ['must_not_sit_with', 'apart', 'avoid', 'must not sit with'];

export function parsePastedGuests(text: string): ParsedGuest[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parseGuestLine)
    .filter((guest) => guest.name.length > 0);
}

export function parseCsvGuests(text: string): { guests: ParsedGuest[]; rules: ParsedRule[] } {
  const cleaned = text.replace(/^\ufeff/, '');
  const delimiter = detectDelimiter(cleaned);
  const rows = parseCsv(cleaned, delimiter).filter((row) => row.some((cell) => cell.trim()));
  if (rows.length === 0) return { guests: [], rules: [] };

  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const looksLikeHeader = header.some((cell) => NAME_KEYS.includes(cell) || GROUP_KEYS.includes(cell));
  const dataRows = looksLikeHeader ? rows.slice(1) : rows;
  const index = looksLikeHeader
    ? {
        name: findColumn(header, NAME_KEYS, 0),
        group: findColumn(header, GROUP_KEYS, -1),
        meal: findColumn(header, MEAL_KEYS, -1),
        notes: findColumn(header, NOTES_KEYS, -1),
        table: findColumn(header, TABLE_KEYS, -1),
        together: findColumn(header, TOGETHER_KEYS, -1),
        apart: findColumn(header, APART_KEYS, -1),
      }
    : { name: 0, group: 1, meal: 2, notes: 3, table: 4, together: 5, apart: 6 };

  const guests: ParsedGuest[] = [];
  const rules: ParsedRule[] = [];
  const seenRules = new Set<string>();

  for (const row of dataRows) {
    const name = cell(row, index.name);
    if (!name) continue;
    guests.push({
      name,
      group: cell(row, index.group),
      meal: cell(row, index.meal),
      notes: cell(row, index.notes),
      table: cell(row, index.table),
    });
    addNamedRules(rules, seenRules, 'together', name, cell(row, index.together));
    addNamedRules(rules, seenRules, 'apart', name, cell(row, index.apart));
  }

  return { guests, rules };
}

function parseGuestLine(line: string): ParsedGuest {
  const separator = line.includes('|') ? '|' : line.includes('\t') ? '\t' : '';
  if (!separator) {
    return { name: line, group: '', meal: '', notes: '' };
  }
  const parts = line.split(separator).map((part) => part.trim());
  return {
    name: parts[0] ?? '',
    group: parts[1] ?? '',
    meal: parts[2] ?? '',
    notes: parts.slice(3).join(' | '),
  };
}

function detectDelimiter(text: string): ',' | ';' {
  const first = text.split(/\r?\n/).find((line) => line.trim()) ?? '';
  const commas = (first.match(/,/g) ?? []).length;
  const semis = (first.match(/;/g) ?? []).length;
  return semis > commas ? ';' : ',';
}

function addNamedRules(
  rules: ParsedRule[],
  seen: Set<string>,
  kind: RuleKind,
  fromName: string,
  raw: string,
): void {
  if (!raw) return;
  for (const other of raw.split(/[;|]/).map((part) => part.trim()).filter(Boolean)) {
    if (other.toLowerCase() === fromName.toLowerCase()) continue;
    const names = [fromName, other].sort((a, b) => a.localeCompare(b)) as [string, string];
    const key = `${kind}:${names[0].toLowerCase()}|${names[1].toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rules.push({ kind, names });
  }
}

function findColumn(header: string[], keys: string[], fallback: number): number {
  const index = header.findIndex((cell) => keys.includes(cell));
  return index >= 0 ? index : fallback;
}

function cell(row: string[], index: number): string {
  if (index < 0) return '';
  return (row[index] ?? '').trim();
}

function parseCsv(text: string, delimiter: ',' | ';'): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (char === '"' && next === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(current);
      current = '';
    } else if (char === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else if (char !== '\r') {
      current += char;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }
  return rows;
}
