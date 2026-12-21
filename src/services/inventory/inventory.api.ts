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
