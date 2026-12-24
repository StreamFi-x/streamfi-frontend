export interface AddressBookEntry {
  entry_id: string;
  owner_id: string;
  label: string;
  address: string;
  created_at: string;
}

export interface RemoveAddressBody {
  entry_id: string;
}
