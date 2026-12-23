export interface AnonymousPreference {
  viewer_id: string;
  creator_id: string;
  anonymous: boolean;
  updated_at: string;
}

export interface SetAnonymousRequest {
  viewer_id: string;
  creator_id: string;
  anonymous: boolean;
}
