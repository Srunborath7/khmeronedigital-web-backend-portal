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
  BranchCreateRequest,
  BranchListParams,
  BranchResponse,
  BranchUpdateRequest,
  DepartmentCreateRequest,
  DepartmentListParams,
  DepartmentResponse,
  DepartmentUpdateRequest,
  SupplierCreateRequest,
  SupplierListParams,
  SupplierResponse,
  SupplierTypeCreateRequest,
  SupplierTypeListParams,
  SupplierTypeResponse,
  SupplierTypeUpdateRequest,
  SupplierUpdateRequest,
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

const SUPPLIER_TYPE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/supplier-types`
  : '/api/v1/supplier-types';

const SUPPLIER_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/suppliers`
  : '/api/v1/suppliers';

const BRANCH_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/branches`
  : '/api/v1/branches';

const DEPARTMENT_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/departments`
  : '/api/v1/departments';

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

export const branchApi = {
  /** Create a new branch. */
  create(payload: BranchCreateRequest): Promise<ApiResponse<BranchResponse>> {
    return http.post<ApiResponse<BranchResponse>>(BRANCH_PREFIX, payload);
  },

  /** List branches with optional pagination and active filter. */
  list(params?: BranchListParams): Promise<ApiResponse<BranchResponse[]>> {
    return http.get<ApiResponse<BranchResponse[]>>(
      `${BRANCH_PREFIX}${buildCompanyQuery(params)}`
    );
  },

  /** Fetch a single branch by ID. */
  getById(branchId: string): Promise<ApiResponse<BranchResponse>> {
    return http.get<ApiResponse<BranchResponse>>(`${BRANCH_PREFIX}/${branchId}`);
  },

  /** Partially update a branch. */
  update(
    branchId: string,
    payload: BranchUpdateRequest
  ): Promise<ApiResponse<BranchResponse>> {
    return http.patch<ApiResponse<BranchResponse>>(
      `${BRANCH_PREFIX}/${branchId}`,
      payload
    );
  },

  /** Delete a branch. */
  remove(branchId: string): Promise<void> {
    return http.delete<void>(`${BRANCH_PREFIX}/${branchId}`);
  },
};

export const departmentApi = {
  /** Create a new department. */
  create(payload: DepartmentCreateRequest): Promise<ApiResponse<DepartmentResponse>> {
    return http.post<ApiResponse<DepartmentResponse>>(DEPARTMENT_PREFIX, payload);
  },

  /** List departments with optional pagination and active filter. */
  list(params?: DepartmentListParams): Promise<ApiResponse<DepartmentResponse[]>> {
    return http.get<ApiResponse<DepartmentResponse[]>>(
      `${DEPARTMENT_PREFIX}${buildCompanyQuery(params)}`
    );
  },

  /** Fetch a single department by ID. */
  getById(departmentId: string): Promise<ApiResponse<DepartmentResponse>> {
    return http.get<ApiResponse<DepartmentResponse>>(
      `${DEPARTMENT_PREFIX}/${departmentId}`
    );
  },

  /** Partially update a department. */
  update(
    departmentId: string,
    payload: DepartmentUpdateRequest
  ): Promise<ApiResponse<DepartmentResponse>> {
    return http.patch<ApiResponse<DepartmentResponse>>(
      `${DEPARTMENT_PREFIX}/${departmentId}`,
      payload
    );
  },

  /** Delete a department. */
  remove(departmentId: string): Promise<void> {
    return http.delete<void>(`${DEPARTMENT_PREFIX}/${departmentId}`);
  },
};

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

export const supplierTypeApi = {
  list(
    params?: SupplierTypeListParams
  ): Promise<ApiResponse<SupplierTypeResponse[]>> {
    return http.get<ApiResponse<SupplierTypeResponse[]>>(
      `${SUPPLIER_TYPE_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(typeId: string): Promise<ApiResponse<SupplierTypeResponse>> {
    return http.get<ApiResponse<SupplierTypeResponse>>(
      `${SUPPLIER_TYPE_PREFIX}/${typeId}`
    );
  },

  create(
    payload: SupplierTypeCreateRequest
  ): Promise<ApiResponse<SupplierTypeResponse>> {
    return http.post<ApiResponse<SupplierTypeResponse>>(
      SUPPLIER_TYPE_PREFIX,
      payload
    );
  },

  update(
    typeId: string,
    payload: SupplierTypeUpdateRequest
  ): Promise<ApiResponse<SupplierTypeResponse>> {
    return http.patch<ApiResponse<SupplierTypeResponse>>(
      `${SUPPLIER_TYPE_PREFIX}/${typeId}`,
      payload
    );
  },

  remove(typeId: string): Promise<void> {
    return http.delete<void>(`${SUPPLIER_TYPE_PREFIX}/${typeId}`);
  },
};

export const supplierApi = {
  list(params?: SupplierListParams): Promise<ApiResponse<SupplierResponse[]>> {
    return http.get<ApiResponse<SupplierResponse[]>>(
      `${SUPPLIER_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(supplierId: string): Promise<ApiResponse<SupplierResponse>> {
    return http.get<ApiResponse<SupplierResponse>>(
      `${SUPPLIER_PREFIX}/${supplierId}`
    );
  },

  create(
    payload: SupplierCreateRequest
  ): Promise<ApiResponse<SupplierResponse>> {
    return http.post<ApiResponse<SupplierResponse>>(SUPPLIER_PREFIX, payload);
  },

  update(
    supplierId: string,
    payload: SupplierUpdateRequest
  ): Promise<ApiResponse<SupplierResponse>> {
    return http.patch<ApiResponse<SupplierResponse>>(
      `${SUPPLIER_PREFIX}/${supplierId}`,
      payload
    );
  },

  remove(supplierId: string): Promise<void> {
    return http.delete<void>(`${SUPPLIER_PREFIX}/${supplierId}`);
  },
};

export const organizationApi = {
  company: companyApi,
  branch: branchApi,
  department: departmentApi,
  warehouse: warehouseApi,
  supplierType: supplierTypeApi,
  supplier: supplierApi,
};
