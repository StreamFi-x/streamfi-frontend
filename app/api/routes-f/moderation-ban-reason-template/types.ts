export interface BanReasonTemplate {
  id: string;
  creator_id: string;
  label: string;
  message: string;
  created_at: string;
  updated_at: string;
}

export interface CreateBanReasonTemplateBody {
  creator_id: string;
  label: string;
  message: string;
}
