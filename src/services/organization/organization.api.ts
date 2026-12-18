import { http } from '@/services/http';
import type { ApiResponse } from '@/types/api.types';
import type {
  CompanyCreateRequest,
  CompanyListParams,
  CompanyResponse,
  CompanyUpdateRequest,
  WarehouseCreateRequest,
  WarehouseListParams,
  WarehouseResponse,
  WarehouseUpdateRequest,
} from './type';

const CORE_BASE_URL = (
  process.env.NEXT_PUBLIC_CORE_API_BASE_URL ?? ''
).replace(/\/+$/, '');

const COMPANY_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/companies`
  : '/api/v1/companies';

const WAREHOUSE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/warehouses`
  : '/api/v1/warehouses';

function buildCompanyQuery(params?: CompanyListParams): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  if (params.skip !== undefined) searchParams.set('skip', String(params.skip));
  if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
  if (params.is_active !== undefined) {
    searchParams.set('is_active', String(params.is_active));
  }
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const companyApi = {
  /** Create a new company profile. */
  create(payload: CompanyCreateRequest): Promise<ApiResponse<CompanyResponse>> {
    return http.post<ApiResponse<CompanyResponse>>(COMPANY_PREFIX, payload);
  },

  /** List companies with optional pagination and active filter. */
  list(params?: CompanyListParams): Promise<ApiResponse<CompanyResponse[]>> {
    return http.get<ApiResponse<CompanyResponse[]>>(
      `${COMPANY_PREFIX}${buildCompanyQuery(params)}`
    );
  },

  /** Fetch a single company profile by ID. */
  getById(companyId: string): Promise<ApiResponse<CompanyResponse>> {
    return http.get<ApiResponse<CompanyResponse>>(`${COMPANY_PREFIX}/${companyId}`);
  },

  /** Partially update a company profile. */
  update(
    companyId: string,
    payload: CompanyUpdateRequest
  ): Promise<ApiResponse<CompanyResponse>> {
    return http.patch<ApiResponse<CompanyResponse>>(
      `${COMPANY_PREFIX}/${companyId}`,
      payload
    );
  },

  /** Delete a company profile. */
  remove(companyId: string): Promise<void> {
    return http.delete<void>(`${COMPANY_PREFIX}/${companyId}`);
  },
};

function buildWarehouseQuery(params?: WarehouseListParams): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  if (params.skip !== undefined) searchParams.set('skip', String(params.skip));
  if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
  if (params.is_active !== undefined) {
    searchParams.set('is_active', String(params.is_active));
  }
  if (params.branch_id) searchParams.set('branch_id', params.branch_id);
  if (params.company_id) searchParams.set('company_id', params.company_id);
  if (params.warehouse_type) searchParams.set('warehouse_type', params.warehouse_type);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const warehouseApi = {
  /** Create a new warehouse. */
  create(payload: WarehouseCreateRequest): Promise<ApiResponse<WarehouseResponse>> {
    return http.post<ApiResponse<WarehouseResponse>>(WAREHOUSE_PREFIX, payload);
  },

  /** List warehouses with optional filters. */
  list(params?: WarehouseListParams): Promise<ApiResponse<WarehouseResponse[]>> {
    return http.get<ApiResponse<WarehouseResponse[]>>(
      `${WAREHOUSE_PREFIX}${buildWarehouseQuery(params)}`
    );
  },

  /** Fetch a single warehouse by ID. */
  getById(warehouseId: string): Promise<ApiResponse<WarehouseResponse>> {
    return http.get<ApiResponse<WarehouseResponse>>(`${WAREHOUSE_PREFIX}/${warehouseId}`);
  },

  /** Partially update a warehouse. */
  update(
    warehouseId: string,
    payload: WarehouseUpdateRequest
  ): Promise<ApiResponse<WarehouseResponse>> {
    return http.patch<ApiResponse<WarehouseResponse>>(
      `${WAREHOUSE_PREFIX}/${warehouseId}`,
      payload
    );
  },

  /** Delete a warehouse. */
  remove(warehouseId: string): Promise<void> {
    return http.delete<void>(`${WAREHOUSE_PREFIX}/${warehouseId}`);
  },
};

export const organizationApi = {
  company: companyApi,
  warehouse: warehouseApi,
};
