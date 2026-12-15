import { http } from '@/services/http';
import type { ApiResponse } from '@/types/api.types';
import type {
  EmployeeCreateRequest,
  EmployeeListParams,
  EmployeeResponse,
  EmployeeTypeCreateRequest,
  EmployeeTypeListParams,
  EmployeeTypeResponse,
  EmployeeTypeUpdateRequest,
  EmployeeUpdateRequest,
} from './type';

const CORE_BASE_URL = (
  process.env.NEXT_PUBLIC_CORE_API_BASE_URL ?? ''
).replace(/\/+$/, '');

const EMPLOYEE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/employees`
  : '/api/v1/employees';

const EMPLOYEE_TYPE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/employee-types`
  : '/api/v1/employee-types';

function buildListQuery(params?: EmployeeListParams): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  if (params.skip !== undefined) searchParams.set('skip', String(params.skip));
  if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
  if (params.department_id) searchParams.set('department_id', params.department_id);
  if (params.status) searchParams.set('status', params.status);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const employeeApi = {
  /** Create a new employee record. */
  create(payload: EmployeeCreateRequest): Promise<ApiResponse<EmployeeResponse>> {
    return http.post<ApiResponse<EmployeeResponse>>(EMPLOYEE_PREFIX, payload);
  },

  /** List employees with optional pagination and filters. */
  list(params?: EmployeeListParams): Promise<ApiResponse<EmployeeResponse[]>> {
    return http.get<ApiResponse<EmployeeResponse[]>>(
      `${EMPLOYEE_PREFIX}${buildListQuery(params)}`
    );
  },

  /** Fetch the employee profile linked to the current user's account. */
  me(): Promise<ApiResponse<EmployeeResponse>> {
    return http.get<ApiResponse<EmployeeResponse>>(`${EMPLOYEE_PREFIX}/me`);
  },

  /** Fetch a single employee by ID. */
  getById(employeeId: string): Promise<ApiResponse<EmployeeResponse>> {
    return http.get<ApiResponse<EmployeeResponse>>(`${EMPLOYEE_PREFIX}/${employeeId}`);
  },

  /** Partially update an employee record. */
  update(
    employeeId: string,
    payload: EmployeeUpdateRequest
  ): Promise<ApiResponse<EmployeeResponse>> {
    return http.patch<ApiResponse<EmployeeResponse>>(
      `${EMPLOYEE_PREFIX}/${employeeId}`,
      payload
    );
  },

  /** Delete an employee record. */
  remove(employeeId: string): Promise<void> {
    return http.delete<void>(`${EMPLOYEE_PREFIX}/${employeeId}`);
  },
};

function buildTypeQuery(params?: EmployeeTypeListParams): string {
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

export const employeeTypeApi = {
  /** List employee types for the workspace. */
  list(params?: EmployeeTypeListParams): Promise<ApiResponse<EmployeeTypeResponse[]>> {
    return http.get<ApiResponse<EmployeeTypeResponse[]>>(
      `${EMPLOYEE_TYPE_PREFIX}${buildTypeQuery(params)}`
    );
  },

  /** Fetch a single employee type by ID. */
  getById(employeeTypeId: string): Promise<ApiResponse<EmployeeTypeResponse>> {
    return http.get<ApiResponse<EmployeeTypeResponse>>(
      `${EMPLOYEE_TYPE_PREFIX}/${employeeTypeId}`
    );
  },

  /** Create a new employee type. */
  create(payload: EmployeeTypeCreateRequest): Promise<ApiResponse<EmployeeTypeResponse>> {
    return http.post<ApiResponse<EmployeeTypeResponse>>(EMPLOYEE_TYPE_PREFIX, payload);
  },

  /** Update an employee type. */
  update(
    employeeTypeId: string,
    payload: EmployeeTypeUpdateRequest
  ): Promise<ApiResponse<EmployeeTypeResponse>> {
    return http.patch<ApiResponse<EmployeeTypeResponse>>(
      `${EMPLOYEE_TYPE_PREFIX}/${employeeTypeId}`,
      payload
    );
  },

  /** Delete an employee type. */
  remove(employeeTypeId: string): Promise<void> {
    return http.delete<void>(`${EMPLOYEE_TYPE_PREFIX}/${employeeTypeId}`);
  },
};
