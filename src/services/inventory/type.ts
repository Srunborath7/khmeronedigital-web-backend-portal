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

export interface UnitResponse {
  id: string;
  name: string;
  symbol: string;
  description: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UnitCreateRequest {
  name: string;
  symbol: string;
  description?: string | null;
  is_active?: boolean;
}

export interface UnitUpdateRequest {
  name?: string | null;
  symbol?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface UnitListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export type ProductType = 'storable' | 'consumable' | 'service';

export interface CategorySummary {
  id: string;
  name: string;
}

export interface UnitSummary {
  id: string;
  name: string;
  symbol: string;
}

export interface ProductResponse {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  description: string | null;
  product_type: ProductType;
  image_url: string | null;
  category_id: string | null;
  category: CategorySummary | null;
  unit_id: string | null;
  unit: UnitSummary | null;
  branch_id: string | null;
  cost_price: string | number;
  sale_price: string | number;
  low_stock_threshold: number | null;
  track_batch: boolean;
  track_expiry: boolean;
  track_serial: boolean;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductCreateRequest {
  sku?: string | null;
  barcode?: string | null;
  name: string;
  description?: string | null;
  product_type?: ProductType;
  image_url?: string | null;
  category_id?: string | null;
  unit_id?: string | null;
  branch_id?: string | null;
  cost_price?: number | string;
  sale_price?: number | string;
  low_stock_threshold?: number | null;
  track_batch?: boolean;
  track_expiry?: boolean;
  track_serial?: boolean;
  is_active?: boolean;
}

export interface ProductUpdateRequest {
  sku?: string | null;
  barcode?: string | null;
  name?: string | null;
  description?: string | null;
  product_type?: ProductType | null;
  image_url?: string | null;
  category_id?: string | null;
  unit_id?: string | null;
  branch_id?: string | null;
  cost_price?: number | string | null;
  sale_price?: number | string | null;
  low_stock_threshold?: number | null;
  track_batch?: boolean | null;
  track_expiry?: boolean | null;
  track_serial?: boolean | null;
  is_active?: boolean | null;
}

export interface ProductListParams {
  skip?: number;
  limit?: number;
  category_id?: string;
  unit_id?: string;
  branch_id?: string;
  product_type?: ProductType;
  is_active?: boolean;
  search?: string;
}

