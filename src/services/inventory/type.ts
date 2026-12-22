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
  product_type?: ProductType;
  is_active?: boolean;
  search?: string;
}

export interface ProductSummary {
  id: string;
  name: string;
  sku: string;
}

export interface ProductVariantResponse {
  id: string;
  product_id: string;
  product: ProductSummary | null;
  name: string;
  attributes: Record<string, string>;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductVariantCreateRequest {
  product_id: string;
  name: string;
  attributes?: Record<string, string>;
  is_active?: boolean;
}

export interface ProductVariantUpdateRequest {
  name?: string | null;
  attributes?: Record<string, string> | null;
  is_active?: boolean | null;
}

export interface ProductVariantListParams {
  skip?: number;
  limit?: number;
  product_id?: string;
  is_active?: boolean;
  search?: string;
}

export interface StockProductSummary {
  id: string;
  name: string;
  sku: string;
}

export interface StockVariantSummary {
  id: string;
  name: string;
}

export interface StockResponse {
  id: string;
  product_id: string;
  product: StockProductSummary | null;
  variant_id: string | null;
  variant: StockVariantSummary | null;
  warehouse_id: string;
  branch_id: string | null;
  quantity_on_hand: string | number;
  quantity_reserved: string | number;
  quantity_available: string | number;
  batch_number: string | null;
  serial_number: string | null;
  manufacture_date: string | null;
  expiry_date: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StockCreateRequest {
  product_id: string;
  variant_id?: string | null;
  warehouse_id: string;
  branch_id?: string | null;
  quantity_on_hand?: number | string;
  quantity_reserved?: number | string;
  batch_number?: string | null;
  serial_number?: string | null;
  manufacture_date?: string | null;
  expiry_date?: string | null;
  is_active?: boolean;
}

export interface StockUpdateRequest {
  variant_id?: string | null;
  warehouse_id?: string | null;
  branch_id?: string | null;
  quantity_on_hand?: number | string | null;
  quantity_reserved?: number | string | null;
  batch_number?: string | null;
  serial_number?: string | null;
  manufacture_date?: string | null;
  expiry_date?: string | null;
  is_active?: boolean | null;
}

export interface StockListParams {
  skip?: number;
  limit?: number;
  product_id?: string;
  variant_id?: string;
  warehouse_id?: string;
  branch_id?: string;
  is_active?: boolean;
  search?: string;
}

export interface BrandSummary {
  id: string;
  name: string;
}

export interface ProductDetailResponse {
  id: string;
  product_id: string;
  product?: ProductSummary | null;
  brand_id: string | null;
  brand?: BrandSummary | null;
  model_number: string | null;
  manufacturer: string | null;
  origin_country: string | null;
  weight_kg: string | number | null;
  length_cm: string | number | null;
  width_cm: string | number | null;
  height_cm: string | number | null;
  warranty_months: number | null;
  specifications: Record<string, string>;
  notes: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductDetailCreateRequest {
  product_id: string;
  brand_id?: string | null;
  model_number?: string | null;
  manufacturer?: string | null;
  origin_country?: string | null;
  weight_kg?: number | string | null;
  length_cm?: number | string | null;
  width_cm?: number | string | null;
  height_cm?: number | string | null;
  warranty_months?: number | null;
  specifications?: Record<string, string>;
  notes?: string | null;
  is_active?: boolean;
}

export interface ProductDetailUpdateRequest {
  brand_id?: string | null;
  model_number?: string | null;
  manufacturer?: string | null;
  origin_country?: string | null;
  weight_kg?: number | string | null;
  length_cm?: number | string | null;
  width_cm?: number | string | null;
  height_cm?: number | string | null;
  warranty_months?: number | null;
  specifications?: Record<string, string>;
  notes?: string | null;
  is_active?: boolean | null;
}

export interface ProductDetailListParams {
  skip?: number;
  limit?: number;
  product_id?: string;
  brand_id?: string;
  origin_country?: string;
  is_active?: boolean;
  search?: string;
}

