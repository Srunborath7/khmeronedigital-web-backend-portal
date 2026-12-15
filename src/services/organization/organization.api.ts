import { http } from '@/services/http';
import type { ApiResponse } from '@/types/api.types';
import type {
  CompanyCreateRequest,
  CompanyListParams,
  CompanyResponse,
  CompanyUpdateRequest,
} from './type';

const CORE_BASE_URL = (
  process.env.NEXT_PUBLIC_CORE_API_BASE_URL ?? ''
).replace(/\/+$/, '');

const COMPANY_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/companies`
  : '/api/v1/companies';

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

export const organizationApi = {
  company: companyApi,
};
