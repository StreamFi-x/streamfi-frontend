export interface TipGoalTemplate {
  template_id: string;
  creator_id: string;
  title: string;
  goal_usdc: number;
  created_at: string;
  updated_at: string;
}

export interface SaveTemplateRequest {
  creator_id: string;
  title: string;
  goal_usdc: number;
}
