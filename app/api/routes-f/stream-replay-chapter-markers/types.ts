export interface ChapterMarker {
  id: string;
  stream_id: string;
  creator_id: string;
  label: string;
  offset_seconds: number;
  created_at: string;
}

export interface CreateChapterMarkerBody {
  stream_id: string;
  label: string;
  offset_seconds: number;
}
