export interface PositionCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface PositionUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface PositionResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface PositionListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}
