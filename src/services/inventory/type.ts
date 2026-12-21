export type CostingMethod = "fifo" | "lifo" | "average";

export interface InventorySettingResponse {
  id: string;
  branch_id: string | null;
  allow_negative_stock: boolean;
  costing_method: CostingMethod;
  default_low_stock_threshold: number;
  low_stock_alert_enabled: boolean;
  auto_generate_sku: boolean;
  sku_prefix: string;
  auto_generate_barcode: boolean;
  barcode_prefix: string;
  require_batch_tracking: boolean;
  require_expiry_date: boolean;
  require_serial_number: boolean;
  require_adjustment_approval: boolean;
  require_transfer_approval: boolean;
  default_warehouse_id: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventorySettingCreateRequest {
  branch_id?: string | null;
  allow_negative_stock?: boolean;
  costing_method?: CostingMethod;
  default_low_stock_threshold?: number;
  low_stock_alert_enabled?: boolean;
  auto_generate_sku?: boolean;
  sku_prefix?: string;
  auto_generate_barcode?: boolean;
  barcode_prefix?: string;
  require_batch_tracking?: boolean;
  require_expiry_date?: boolean;
  require_serial_number?: boolean;
  require_adjustment_approval?: boolean;
  require_transfer_approval?: boolean;
  default_warehouse_id?: string | null;
  is_active?: boolean;
}

export type InventorySettingUpdateRequest = InventorySettingCreateRequest;

export interface CategoryResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface CategoryUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface CategoryListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface BrandResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BrandCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface BrandUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface BrandListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

