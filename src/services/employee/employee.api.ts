import { http } from '@/services/http';
import type { ApiResponse } from '@/types/api.types';
import type {
  EmployeeCreateRequest,
  EmployeeListParams,
  EmployeeResponse,
  EmployeeUpdateRequest,
} from './type';

const CORE_BASE_URL = (
  process.env.NEXT_PUBLIC_CORE_API_BASE_URL ?? ''
).replace(/\/+$/, '');

const EMPLOYEE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/employees`
  : '/api/v1/employees';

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
