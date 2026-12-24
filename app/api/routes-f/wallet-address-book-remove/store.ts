import { addressBookStore } from "./seedData";
import type { AddressBookEntry } from "./types";

export class AddressBookEntryNotFoundError extends Error {
  constructor(entryId: string) {
    super(`Address book entry not found: ${entryId}`);
    this.name = "AddressBookEntryNotFoundError";
  }
}

export class NotAddressOwnerError extends Error {
  constructor(entryId: string) {
    super(`Caller does not own address book entry: ${entryId}`);
    this.name = "NotAddressOwnerError";
  }
}

export function removeAddress(ownerId: string, entryId: string): AddressBookEntry {
  const entry = addressBookStore.get(entryId);
  if (!entry) {
    throw new AddressBookEntryNotFoundError(entryId);
  }
  if (entry.owner_id !== ownerId) {
    throw new NotAddressOwnerError(entryId);
  }
  addressBookStore.delete(entryId);
  return entry;
}
