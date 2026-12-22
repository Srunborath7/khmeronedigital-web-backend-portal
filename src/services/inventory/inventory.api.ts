import { http } from '@/services/http';
import type { ApiResponse } from '@/types/api.types';
import type {
  BrandCreateRequest,
  BrandListParams,
  BrandResponse,
  BrandUpdateRequest,
  CategoryCreateRequest,
  CategoryListParams,
  CategoryResponse,
  CategoryUpdateRequest,
  InventorySettingCreateRequest,
  InventorySettingResponse,
  InventorySettingUpdateRequest,
  ProductCreateRequest,
  ProductDetailCreateRequest,
  ProductDetailListParams,
  ProductDetailResponse,
  ProductDetailUpdateRequest,
  ProductListParams,
  ProductResponse,
  ProductUpdateRequest,
  ProductVariantCreateRequest,
  ProductVariantListParams,
  ProductVariantResponse,
  ProductVariantUpdateRequest,
  StockCreateRequest,
  StockListParams,
  StockResponse,
  StockUpdateRequest,
  UnitCreateRequest,
  UnitListParams,
  UnitResponse,
  UnitUpdateRequest,
} from './type';

const INVENTORY_BASE_URL = (
  process.env.NEXT_PUBLIC_INVENTORY_API_BASE_URL ?? 'http://localhost:8014'
).replace(/\/+$/, '');

const INVENTORY_SETTING_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/inventory-settings`
  : '/api/v1/inventory-settings';

const CATEGORY_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/categories`
  : '/api/v1/categories';

const BRAND_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/brands`
  : '/api/v1/brands';

const UNIT_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/units`
  : '/api/v1/units';

const PRODUCT_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/products`
  : '/api/v1/products';

const PRODUCT_DETAIL_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/product-details`
  : '/api/v1/product-details';

const PRODUCT_VARIANT_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/product-variants`
  : '/api/v1/product-variants';

const STOCK_PREFIX = INVENTORY_BASE_URL
  ? `${INVENTORY_BASE_URL}/api/v1/stocks`
  : '/api/v1/stocks';

function buildQuery(
  params?: Record<string, string | number | boolean | undefined>
): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '') {
      searchParams.set(key, String(val));
    }
  }
  const q = searchParams.toString();
  return q ? `?${q}` : '';
}

export const inventorySettingApi = {
  list(params?: {
    skip?: number;
    limit?: number;
    branch_id?: string;
    is_active?: boolean;
  }): Promise<ApiResponse<InventorySettingResponse[]>> {
    return http.get<ApiResponse<InventorySettingResponse[]>>(
      `${INVENTORY_SETTING_PREFIX}${buildQuery(params)}`
    );
  },

  getEffective(branchId?: string): Promise<ApiResponse<InventorySettingResponse>> {
    return http.get<ApiResponse<InventorySettingResponse>>(
      `${INVENTORY_SETTING_PREFIX}/effective${buildQuery({ branch_id: branchId })}`
    );
  },

  create(
    payload: InventorySettingCreateRequest
  ): Promise<ApiResponse<InventorySettingResponse>> {
    return http.post<ApiResponse<InventorySettingResponse>>(
      INVENTORY_SETTING_PREFIX,
      payload
    );
  },

  update(
    settingId: string,
    payload: InventorySettingUpdateRequest
  ): Promise<ApiResponse<InventorySettingResponse>> {
    return http.patch<ApiResponse<InventorySettingResponse>>(
      `${INVENTORY_SETTING_PREFIX}/${settingId}`,
      payload
    );
  },

  remove(settingId: string): Promise<void> {
    return http.delete<void>(`${INVENTORY_SETTING_PREFIX}/${settingId}`);
  },
};

export const categoryApi = {
  list(params?: CategoryListParams): Promise<ApiResponse<CategoryResponse[]>> {
    return http.get<ApiResponse<CategoryResponse[]>>(
      `${CATEGORY_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(categoryId: string): Promise<ApiResponse<CategoryResponse>> {
    return http.get<ApiResponse<CategoryResponse>>(
      `${CATEGORY_PREFIX}/${categoryId}`
    );
  },

  create(payload: CategoryCreateRequest): Promise<ApiResponse<CategoryResponse>> {
    return http.post<ApiResponse<CategoryResponse>>(CATEGORY_PREFIX, payload);
  },

  update(
    categoryId: string,
    payload: CategoryUpdateRequest
  ): Promise<ApiResponse<CategoryResponse>> {
    return http.patch<ApiResponse<CategoryResponse>>(
      `${CATEGORY_PREFIX}/${categoryId}`,
      payload
    );
  },

  remove(categoryId: string): Promise<void> {
    return http.delete<void>(`${CATEGORY_PREFIX}/${categoryId}`);
  },
};

export const brandApi = {
  list(params?: BrandListParams): Promise<ApiResponse<BrandResponse[]>> {
    return http.get<ApiResponse<BrandResponse[]>>(
      `${BRAND_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(brandId: string): Promise<ApiResponse<BrandResponse>> {
    return http.get<ApiResponse<BrandResponse>>(`${BRAND_PREFIX}/${brandId}`);
  },

  create(payload: BrandCreateRequest): Promise<ApiResponse<BrandResponse>> {
    return http.post<ApiResponse<BrandResponse>>(BRAND_PREFIX, payload);
  },

  update(
    brandId: string,
    payload: BrandUpdateRequest
  ): Promise<ApiResponse<BrandResponse>> {
    return http.patch<ApiResponse<BrandResponse>>(
      `${BRAND_PREFIX}/${brandId}`,
      payload
    );
  },

  remove(brandId: string): Promise<void> {
    return http.delete<void>(`${BRAND_PREFIX}/${brandId}`);
  },
};

export const unitApi = {
  list(params?: UnitListParams): Promise<ApiResponse<UnitResponse[]>> {
    return http.get<ApiResponse<UnitResponse[]>>(
      `${UNIT_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(unitId: string): Promise<ApiResponse<UnitResponse>> {
    return http.get<ApiResponse<UnitResponse>>(`${UNIT_PREFIX}/${unitId}`);
  },

  create(payload: UnitCreateRequest): Promise<ApiResponse<UnitResponse>> {
    return http.post<ApiResponse<UnitResponse>>(UNIT_PREFIX, payload);
  },

  update(
    unitId: string,
    payload: UnitUpdateRequest
  ): Promise<ApiResponse<UnitResponse>> {
    return http.patch<ApiResponse<UnitResponse>>(
      `${UNIT_PREFIX}/${unitId}`,
      payload
    );
  },

  remove(unitId: string): Promise<void> {
    return http.delete<void>(`${UNIT_PREFIX}/${unitId}`);
  },
};

export const productApi = {
  list(params?: ProductListParams): Promise<ApiResponse<ProductResponse[]>> {
    return http.get<ApiResponse<ProductResponse[]>>(
      `${PRODUCT_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(productId: string): Promise<ApiResponse<ProductResponse>> {
    return http.get<ApiResponse<ProductResponse>>(
      `${PRODUCT_PREFIX}/${productId}`
    );
  },

  create(payload: ProductCreateRequest): Promise<ApiResponse<ProductResponse>> {
    return http.post<ApiResponse<ProductResponse>>(PRODUCT_PREFIX, payload);
  },

  update(
    productId: string,
    payload: ProductUpdateRequest
  ): Promise<ApiResponse<ProductResponse>> {
    return http.patch<ApiResponse<ProductResponse>>(
      `${PRODUCT_PREFIX}/${productId}`,
      payload
    );
  },

  remove(productId: string): Promise<void> {
    return http.delete<void>(`${PRODUCT_PREFIX}/${productId}`);
  },

  uploadImage(file: File): Promise<ApiResponse<{ url: string }>> {
    const formData = new FormData();
    formData.append('file', file);
    return http.post<ApiResponse<{ url: string }>>(
      `${PRODUCT_PREFIX}/upload-image`,
      formData
    );
  },
};

export const productVariantApi = {
  list(
    params?: ProductVariantListParams
  ): Promise<ApiResponse<ProductVariantResponse[]>> {
    return http.get<ApiResponse<ProductVariantResponse[]>>(
      `${PRODUCT_VARIANT_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(variantId: string): Promise<ApiResponse<ProductVariantResponse>> {
    return http.get<ApiResponse<ProductVariantResponse>>(
      `${PRODUCT_VARIANT_PREFIX}/${variantId}`
    );
  },

  create(
    payload: ProductVariantCreateRequest
  ): Promise<ApiResponse<ProductVariantResponse>> {
    return http.post<ApiResponse<ProductVariantResponse>>(
      PRODUCT_VARIANT_PREFIX,
      payload
    );
  },

  update(
    variantId: string,
    payload: ProductVariantUpdateRequest
  ): Promise<ApiResponse<ProductVariantResponse>> {
    return http.patch<ApiResponse<ProductVariantResponse>>(
      `${PRODUCT_VARIANT_PREFIX}/${variantId}`,
      payload
    );
  },

  remove(variantId: string): Promise<void> {
    return http.delete<void>(`${PRODUCT_VARIANT_PREFIX}/${variantId}`);
  },
};

export const stockApi = {
  list(params?: StockListParams): Promise<ApiResponse<StockResponse[]>> {
    return http.get<ApiResponse<StockResponse[]>>(
      `${STOCK_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(stockId: string): Promise<ApiResponse<StockResponse>> {
    return http.get<ApiResponse<StockResponse>>(`${STOCK_PREFIX}/${stockId}`);
  },

  create(payload: StockCreateRequest): Promise<ApiResponse<StockResponse>> {
    return http.post<ApiResponse<StockResponse>>(STOCK_PREFIX, payload);
  },

  update(
    stockId: string,
    payload: StockUpdateRequest
  ): Promise<ApiResponse<StockResponse>> {
    return http.patch<ApiResponse<StockResponse>>(
      `${STOCK_PREFIX}/${stockId}`,
      payload
    );
  },

  remove(stockId: string): Promise<void> {
    return http.delete<void>(`${STOCK_PREFIX}/${stockId}`);
  },
};

export const productDetailApi = {
  list(
    params?: ProductDetailListParams
  ): Promise<ApiResponse<ProductDetailResponse[]>> {
    return http.get<ApiResponse<ProductDetailResponse[]>>(
      `${PRODUCT_DETAIL_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(detailId: string): Promise<ApiResponse<ProductDetailResponse>> {
    return http.get<ApiResponse<ProductDetailResponse>>(
      `${PRODUCT_DETAIL_PREFIX}/${detailId}`
    );
  },

  getByProduct(productId: string): Promise<ApiResponse<ProductDetailResponse>> {
    return http.get<ApiResponse<ProductDetailResponse>>(
      `${PRODUCT_DETAIL_PREFIX}/by-product/${productId}`
    );
  },

  create(
    payload: ProductDetailCreateRequest
  ): Promise<ApiResponse<ProductDetailResponse>> {
    return http.post<ApiResponse<ProductDetailResponse>>(
      PRODUCT_DETAIL_PREFIX,
      payload
    );
  },

  upsertByProduct(
    productId: string,
    payload: ProductDetailUpdateRequest
  ): Promise<ApiResponse<ProductDetailResponse>> {
    return http.put<ApiResponse<ProductDetailResponse>>(
      `${PRODUCT_DETAIL_PREFIX}/by-product/${productId}`,
      payload
    );
  },

  update(
    detailId: string,
    payload: ProductDetailUpdateRequest
  ): Promise<ApiResponse<ProductDetailResponse>> {
    return http.patch<ApiResponse<ProductDetailResponse>>(
      `${PRODUCT_DETAIL_PREFIX}/${detailId}`,
      payload
    );
  },

  remove(detailId: string): Promise<void> {
    return http.delete<void>(`${PRODUCT_DETAIL_PREFIX}/${detailId}`);
  },
};
