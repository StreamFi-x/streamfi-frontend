export interface ProductTag {
  tag_id: string;
  session_id: string;
  product_id: string;
  product_name: string;
  price_usdc: number;
  created_at: string;
}

export interface CreateTagBody {
  session_id: string;
  product_id: string;
  product_name: string;
  price_usdc: number;
}

export interface CreateTagResponse {
  tag_id: string;
  session_id: string;
  product_id: string;
  product_name: string;
  price_usdc: number;
  created_at: string;
}
