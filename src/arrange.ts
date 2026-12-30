import type { ChartState, Guest, SeatRule, Table, Violation } from './types';

export function autoArrange(state: ChartState): ChartState {
  const guests = state.guests.map((guest) => ({ ...guest, tableId: null as string | null }));
  const tables = state.tables.map((table) => ({ ...table }));
  const remaining = new Map(tables.map((table) => [table.id, table.capacity]));
  const clusters = buildClusters(guests, state.rules).sort((a, b) => b.length - a.length);
  const couple = clusters.find((cluster) => clusterIsCouple(cluster, guests));
  const head = tables.find((table) => isHeadTable(table));
  if (couple && head && (remaining.get(head.id) ?? 0) >= couple.length) {
    seatGuests(couple, head.id, guests, remaining);
  }

  for (const cluster of clusters) {
    if (cluster === couple && couple.every((id) => guests.find((guest) => guest.id === id)?.tableId)) continue;
    placeCluster(cluster, guests, tables, remaining, state.rules);
  }

  repairApartRules(guests, tables, remaining, state.rules);
  return { ...state, guests };
}

export function findViolations(state: ChartState): Violation[] {
  const violations: Violation[] = [];
  const byId = new Map(state.guests.map((guest) => [guest.id, guest]));

  for (const table of state.tables) {
    const seated = state.guests.filter((guest) => guest.tableId === table.id);
    if (seated.length > table.capacity) {
      violations.push({
        kind: 'capacity',
        tableId: table.id,
        guestIds: seated.map((guest) => guest.id),
      });
    }
  }

  const unseated = state.guests.filter((guest) => !guest.tableId);
  if (unseated.length > 0) {
    violations.push({ kind: 'unseated', guestIds: unseated.map((guest) => guest.id) });
  }

  for (const rule of state.rules) {
    const a = byId.get(rule.guestIds[0]);
    const b = byId.get(rule.guestIds[1]);
    if (!a || !b) continue;
    if (rule.kind === 'together') {
      if (!a.tableId || !b.tableId || a.tableId !== b.tableId) {
        violations.push({ kind: 'together', guestIds: [a.id, b.id] });
      }
    } else if (a.tableId && b.tableId && a.tableId === b.tableId) {
      violations.push({ kind: 'apart', guestIds: [a.id, b.id], tableId: a.tableId });
    }
  }

  const families = new Map<string, Guest[]>();
  for (const guest of state.guests) {
    const key = guest.group.trim().toLowerCase();
    if (!key) continue;
    const list = families.get(key) ?? [];
    list.push(guest);
    families.set(key, list);
  }
  for (const members of families.values()) {
    if (members.length < 2) continue;
    const seatedTables = new Set(members.map((guest) => guest.tableId).filter(Boolean));
    const hasUnseated = members.some((guest) => !guest.tableId);
    if (seatedTables.size > 1 || (seatedTables.size === 1 && hasUnseated)) {
      violations.push({ kind: 'family', guestIds: members.map((guest) => guest.id) });
    }
  }

  return violations;
}

function isHeadTable(table: Table): boolean {
  return /head|молодож/i.test(table.name);
}

function clusterIsCouple(cluster: string[], guests: Guest[]): boolean {
  return cluster.every((id) => /^(couple|молодожёны)$/i.test(guests.find((guest) => guest.id === id)?.group.trim() ?? ''));
}

function buildClusters(guests: Guest[], rules: SeatRule[]): string[][] {
  const parent = new Map(guests.map((guest) => [guest.id, guest.id]));

  const find = (id: string): string => {
    const current = parent.get(id) ?? id;
    if (current !== id) {
      const root = find(current);
      parent.set(id, root);
      return root;
    }
    return id;
  };

  const union = (a: string, b: string) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootA, rootB);
  };

  const groups = new Map<string, string[]>();
  for (const guest of guests) {
    const key = guest.group.trim().toLowerCase();
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(guest.id);
    groups.set(key, list);
  }
  for (const ids of groups.values()) {
    for (let i = 1; i < ids.length; i += 1) union(ids[0], ids[i]);
  }

  for (const rule of rules) {
    if (rule.kind === 'together') union(rule.guestIds[0], rule.guestIds[1]);
  }

  const clusters = new Map<string, string[]>();
  for (const guest of guests) {
    const root = find(guest.id);
    const list = clusters.get(root) ?? [];
    list.push(guest.id);
    clusters.set(root, list);
  }
  return [...clusters.values()];
}

function placeCluster(
  cluster: string[],
  guests: Guest[],
  tables: Table[],
  remaining: Map<string, number>,
  rules: SeatRule[],
): void {
  const fit = tables
    .filter((table) => (remaining.get(table.id) ?? 0) >= cluster.length)
    .sort((a, b) => {
      const apartA = apartPenalty(cluster, a.id, guests, rules);
      const apartB = apartPenalty(cluster, b.id, guests, rules);
      if (apartA !== apartB) return apartA - apartB;
      return (remaining.get(a.id) ?? 0) - (remaining.get(b.id) ?? 0);
    });

  if (fit[0]) {
    seatGuests(cluster, fit[0].id, guests, remaining);
    return;
  }

  const leftover = [...cluster];
  const orderedTables = [...tables].sort(
    (a, b) => (remaining.get(b.id) ?? 0) - (remaining.get(a.id) ?? 0),
  );
  for (const table of orderedTables) {
    const space = remaining.get(table.id) ?? 0;
    if (space <= 0 || leftover.length === 0) continue;
    const batch = leftover.splice(0, space);
    seatGuests(batch, table.id, guests, remaining);
  }
}

function repairApartRules(
  guests: Guest[],
  tables: Table[],
  remaining: Map<string, number>,
  rules: SeatRule[],
): void {
  const apartRules = rules.filter((rule) => rule.kind === 'apart');
  for (let pass = 0; pass < 12; pass += 1) {
    let moved = false;
    for (const rule of apartRules) {
      const a = guests.find((guest) => guest.id === rule.guestIds[0]);
      const b = guests.find((guest) => guest.id === rule.guestIds[1]);
      if (!a?.tableId || !b?.tableId || a.tableId !== b.tableId) continue;
      if (tryMoveGuest(b, guests, tables, remaining, rules) || tryMoveGuest(a, guests, tables, remaining, rules)) {
        moved = true;
      }
    }
    if (!moved) break;
  }
}

function tryMoveGuest(
  guest: Guest,
  guests: Guest[],
  tables: Table[],
  remaining: Map<string, number>,
  rules: SeatRule[],
): boolean {
  const from = guest.tableId;
  if (!from) return false;
  const candidates = tables
    .filter((table) => table.id !== from && (remaining.get(table.id) ?? 0) > 0)
    .sort((a, b) => (remaining.get(b.id) ?? 0) - (remaining.get(a.id) ?? 0));

  for (const table of candidates) {
    if (wouldBreakTogether(guest.id, table.id, guests, rules)) continue;
    if (apartPenalty([guest.id], table.id, guests, rules) > 0) continue;
    remaining.set(from, (remaining.get(from) ?? 0) + 1);
    remaining.set(table.id, (remaining.get(table.id) ?? 0) - 1);
    guest.tableId = table.id;
    return true;
  }
  return false;
}

function wouldBreakTogether(guestId: string, targetTableId: string, guests: Guest[], rules: SeatRule[]): boolean {
  return rules.some((rule) => {
    if (rule.kind !== 'together') return false;
    if (!rule.guestIds.includes(guestId)) return false;
    const otherId = rule.guestIds[0] === guestId ? rule.guestIds[1] : rule.guestIds[0];
    const other = guests.find((guest) => guest.id === otherId);
    return Boolean(other?.tableId && other.tableId !== targetTableId);
  });
}

function apartPenalty(cluster: string[], tableId: string, guests: Guest[], rules: SeatRule[]): number {
  const seated = new Set(guests.filter((guest) => guest.tableId === tableId).map((guest) => guest.id));
  let penalty = 0;
  for (const rule of rules) {
    if (rule.kind !== 'apart') continue;
    const [a, b] = rule.guestIds;
    const clusterHasA = cluster.includes(a);
    const clusterHasB = cluster.includes(b);
    if (clusterHasA && seated.has(b)) penalty += 1;
    if (clusterHasB && seated.has(a)) penalty += 1;
  }
  return penalty;
}

function seatGuests(ids: string[], tableId: string, guests: Guest[], remaining: Map<string, number>): void {
  for (const id of ids) {
    const guest = guests.find((item) => item.id === id);
    if (!guest) continue;
    guest.tableId = tableId;
    remaining.set(tableId, (remaining.get(tableId) ?? 0) - 1);
  }
}
