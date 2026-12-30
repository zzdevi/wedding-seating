import type { Guest } from './types';

export function guestMatchesQuery(guest: Guest, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [guest.name, guest.group, guest.meal, guest.notes].some((value) => value.toLowerCase().includes(needle));
}
