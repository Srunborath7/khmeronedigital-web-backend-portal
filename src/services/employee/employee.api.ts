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
  ResignCreateRequest,
  ResignListParams,
  ResignResponse,
  ResignReviewRequest,
  ResignStatusCreateRequest,
  ResignStatusListParams,
  ResignStatusResponse,
  ResignStatusUpdateRequest,
  ResignTypeCreateRequest,
  ResignTypeListParams,
  ResignTypeResponse,
  ResignTypeUpdateRequest,
  ResignUpdateRequest,
  SystemSettingResponse,
  SystemSettingUpsertRequest,
} from './type';

const CORE_BASE_URL = (
  process.env.NEXT_PUBLIC_CORE_API_BASE_URL ?? ''
).replace(/\/+$/, '');

const EMPLOYEE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/employees`
  : '/api/v1/employees';

const EMPLOYEE_TYPE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/settings/employee-types`
  : '/api/v1/settings/employee-types';

const RESIGN_TYPE_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/settings/resign-types`
  : '/api/v1/settings/resign-types';

const RESIGN_STATUS_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/settings/resign-statuses`
  : '/api/v1/settings/resign-statuses';

const RESIGN_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/resigns`
  : '/api/v1/resigns';

const SYSTEM_SETTING_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/settings/system`
  : '/api/v1/settings/system';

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

export const resignTypeApi = {
  /** List resign types for the workspace. */
  list(params?: ResignTypeListParams): Promise<ApiResponse<ResignTypeResponse[]>> {
    return http.get<ApiResponse<ResignTypeResponse[]>>(
      `${RESIGN_TYPE_PREFIX}${buildTypeQuery(params)}`
    );
  },

  /** Fetch a single resign type by ID. */
  getById(resignTypeId: string): Promise<ApiResponse<ResignTypeResponse>> {
    return http.get<ApiResponse<ResignTypeResponse>>(
      `${RESIGN_TYPE_PREFIX}/${resignTypeId}`
    );
  },

  /** Create a new resign type. */
  create(payload: ResignTypeCreateRequest): Promise<ApiResponse<ResignTypeResponse>> {
    return http.post<ApiResponse<ResignTypeResponse>>(RESIGN_TYPE_PREFIX, payload);
  },

  /** Update a resign type. */
  update(
    resignTypeId: string,
    payload: ResignTypeUpdateRequest
  ): Promise<ApiResponse<ResignTypeResponse>> {
    return http.patch<ApiResponse<ResignTypeResponse>>(
      `${RESIGN_TYPE_PREFIX}/${resignTypeId}`,
      payload
    );
  },

  /** Delete a resign type. */
  remove(resignTypeId: string): Promise<void> {
    return http.delete<void>(`${RESIGN_TYPE_PREFIX}/${resignTypeId}`);
  },
};

export const resignStatusApi = {
  /** List resign statuses for the workspace. */
  list(params?: ResignStatusListParams): Promise<ApiResponse<ResignStatusResponse[]>> {
    return http.get<ApiResponse<ResignStatusResponse[]>>(
      `${RESIGN_STATUS_PREFIX}${buildTypeQuery(params)}`
    );
  },

  /** Fetch a single resign status by ID. */
  getById(resignStatusId: string): Promise<ApiResponse<ResignStatusResponse>> {
    return http.get<ApiResponse<ResignStatusResponse>>(
      `${RESIGN_STATUS_PREFIX}/${resignStatusId}`
    );
  },

  /** Create a new resign status. */
  create(
    payload: ResignStatusCreateRequest
  ): Promise<ApiResponse<ResignStatusResponse>> {
    return http.post<ApiResponse<ResignStatusResponse>>(
      RESIGN_STATUS_PREFIX,
      payload
    );
  },

  /** Update a resign status. */
  update(
    resignStatusId: string,
    payload: ResignStatusUpdateRequest
  ): Promise<ApiResponse<ResignStatusResponse>> {
    return http.patch<ApiResponse<ResignStatusResponse>>(
      `${RESIGN_STATUS_PREFIX}/${resignStatusId}`,
      payload
    );
  },

  /** Delete a resign status. */
  remove(resignStatusId: string): Promise<void> {
    return http.delete<void>(`${RESIGN_STATUS_PREFIX}/${resignStatusId}`);
  },
};

function buildResignQuery(params?: ResignListParams): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  if (params.skip !== undefined) searchParams.set('skip', String(params.skip));
  if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
  if (params.employee_id) searchParams.set('employee_id', params.employee_id);
  if (params.resign_type_id) {
    searchParams.set('resign_type_id', params.resign_type_id);
  }
  if (params.resign_status_id) {
    searchParams.set('resign_status_id', params.resign_status_id);
  }
  if (params.blacklist !== undefined) {
    searchParams.set('blacklist', String(params.blacklist));
  }
  if (params.search) searchParams.set('search', params.search);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const resignApi = {
  /** List resignation records with optional filters. */
  list(params?: ResignListParams): Promise<ApiResponse<ResignResponse[]>> {
    return http.get<ApiResponse<ResignResponse[]>>(
      `${RESIGN_PREFIX}${buildResignQuery(params)}`
    );
  },

  /** Fetch a single resignation record by ID. */
  getById(resignId: string): Promise<ApiResponse<ResignResponse>> {
    return http.get<ApiResponse<ResignResponse>>(`${RESIGN_PREFIX}/${resignId}`);
  },

  /** Create a new resignation record. */
  create(payload: ResignCreateRequest): Promise<ApiResponse<ResignResponse>> {
    return http.post<ApiResponse<ResignResponse>>(RESIGN_PREFIX, payload);
  },

  /** Partially update a resignation record. */
  update(
    resignId: string,
    payload: ResignUpdateRequest
  ): Promise<ApiResponse<ResignResponse>> {
    return http.patch<ApiResponse<ResignResponse>>(
      `${RESIGN_PREFIX}/${resignId}`,
      payload
    );
  },

  /** Review/update resignation status and optional blacklist flag. */
  review(
    resignId: string,
    payload: ResignReviewRequest
  ): Promise<ApiResponse<ResignResponse>> {
    return http.post<ApiResponse<ResignResponse>>(
      `${RESIGN_PREFIX}/${resignId}/review`,
      payload
    );
  },

  /** Delete a resignation record. */
  remove(resignId: string): Promise<void> {
    return http.delete<void>(`${RESIGN_PREFIX}/${resignId}`);
  },
};

export const systemSettingApi = {
  /** Fetch active system & branding settings for the current company. */
  get(): Promise<ApiResponse<SystemSettingResponse>> {
    return http.get<ApiResponse<SystemSettingResponse>>(SYSTEM_SETTING_PREFIX);
  },

  /** Save system & branding settings. */
  upsert(
    payload: SystemSettingUpsertRequest
  ): Promise<ApiResponse<SystemSettingResponse>> {
    return http.put<ApiResponse<SystemSettingResponse>>(
      SYSTEM_SETTING_PREFIX,
      payload
    );
  },

  /** Reset system & branding settings to defaults. */
  reset(): Promise<ApiResponse<SystemSettingResponse>> {
    return http.post<ApiResponse<SystemSettingResponse>>(
      `${SYSTEM_SETTING_PREFIX}/reset`,
      {}
    );
  },
};
