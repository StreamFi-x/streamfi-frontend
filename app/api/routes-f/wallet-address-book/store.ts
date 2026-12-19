export interface AddressEntry {
  entryId: string;
  label: string;
  address: string;
}

export const MAX_ENTRIES_PER_USER = 100;

const books = new Map<string, AddressEntry[]>();

export function listEntries(userId: string): AddressEntry[] {
  return books.get(userId) ?? [];
}

export function addEntry(userId: string, entry: AddressEntry): void {
  books.set(userId, [...listEntries(userId), entry]);
}

export function clearBooks(): void {
  books.clear();
}
