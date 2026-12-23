export interface ContentCalendarEntry {
  id: string;
  creator_id: string;
  title: string;
  scheduled_for: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CreateContentCalendarEntryBody {
  title: string;
  scheduled_for: string;
  notes?: string;
}
