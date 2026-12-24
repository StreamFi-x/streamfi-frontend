import type { AddressBookEntry } from "./types";

export const addressBookStore = new Map<string, AddressBookEntry>([
  [
    "entry_seeded_1",
    {
      entry_id: "entry_seeded_1",
      owner_id: "user_seeded_1",
      label: "Main wallet",
      address: "GABCXYZSEEDEDADDRESS0000000000000000000000000000",
      created_at: new Date("2026-01-01T00:00:00Z").toISOString(),
    },
  ],
]);
