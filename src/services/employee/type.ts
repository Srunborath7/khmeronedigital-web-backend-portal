export type Gender = 'male' | 'female' | 'other';

export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern';

export type EmployeeStatus =
  | 'active'
  | 'on_leave'
  | 'probation'
  | 'terminated'
  | 'resigned';

export interface EmployeeCreateRequest {
  auth_account_id?: string | null;
  first_name: string;
  last_name: string;
  email: string;
  phone_number?: string | null;
  gender?: Gender | null;
  date_of_birth?: string | null;
  hire_date: string;
  department_id?: string | null;
  position_id?: string | null;
  employee_type_id?: string | null;
  employment_type?: EmploymentType;
  status?: EmployeeStatus;
  address?: string | null;
}

export interface EmployeeUpdateRequest {
  auth_account_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  gender?: Gender | null;
  date_of_birth?: string | null;
  hire_date?: string | null;
  department_id?: string | null;
  position_id?: string | null;
  employee_type_id?: string | null;
  employment_type?: EmploymentType | null;
  status?: EmployeeStatus | null;
  address?: string | null;
  is_active?: boolean | null;
}

export interface EmployeeResponse {
  id: string;
  auth_account_id: string | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string | null;
  gender: Gender | null;
  date_of_birth: string | null;
  hire_date: string;
  department_id: string | null;
  position_id: string | null;
  employee_type_id: string | null;
  employee_type?: { id: string; name: string } | null;
  position: string | null;
  employment_type: EmploymentType;
  status: EmployeeStatus;
  address: string | null;
  create_by: string | null;
  company_code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmployeeListParams {
  skip?: number;
  limit?: number;
  department_id?: string;
  status?: EmployeeStatus;
}

export interface EmployeeTypeCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface EmployeeTypeUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface EmployeeTypeResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignTypeCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface ResignTypeUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface ResignTypeResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignTypeListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface ResignStatusCreateRequest {
  name: string;
  description?: string | null;
  color?: string | null;
  is_default?: boolean;
  is_active?: boolean;
}

export interface ResignStatusUpdateRequest {
  name?: string | null;
  description?: string | null;
  color?: string | null;
  is_default?: boolean | null;
  is_active?: boolean | null;
}

export interface ResignStatusResponse {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  is_default: boolean;
  is_active: boolean;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignStatusListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface ResignEmployeeSummary {
  id: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  position: string | null;
}

export interface ResignCreateRequest {
  employee_id: string;
  resign_type_id?: string | null;
  resign_status_id?: string | null;
  resign_date: string;
  last_working_day: string;
  notice_period_days?: number | null;
  reason: string;
  notes?: string | null;
  blacklist?: boolean;
  blacklist_reason?: string | null;
  handover_completed?: boolean;
  exit_interview_completed?: boolean;
}

export interface ResignUpdateRequest {
  resign_type_id?: string | null;
  resign_status_id?: string | null;
  resign_date?: string | null;
  last_working_day?: string | null;
  notice_period_days?: number | null;
  reason?: string | null;
  notes?: string | null;
  blacklist?: boolean | null;
  blacklist_reason?: string | null;
  handover_completed?: boolean | null;
  exit_interview_completed?: boolean | null;
}

export interface ResignReviewRequest {
  resign_status_id: string;
  review_note?: string | null;
  blacklist?: boolean | null;
  blacklist_reason?: string | null;
}

export interface ResignResponse {
  id: string;
  employee_id: string;
  employee: ResignEmployeeSummary | null;
  resign_type_id: string | null;
  resign_type: { id: string; name: string } | null;
  resign_status_id: string | null;
  resign_status: { id: string; name: string; color: string | null } | null;
  resign_date: string;
  last_working_day: string;
  notice_period_days: number | null;
  reason: string;
  notes: string | null;
  blacklist: boolean;
  blacklist_reason: string | null;
  handover_completed: boolean;
  exit_interview_completed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignListParams {
  skip?: number;
  limit?: number;
  employee_id?: string;
  resign_type_id?: string;
  resign_status_id?: string;
  blacklist?: boolean;
  search?: string;
}

export interface SystemSettingUpsertRequest {
  system_name: string;
  support_email?: string | null;
  support_phone?: string | null;
  time_zone: string;
  date_format: string;
  time_format: string;
  number_format: string;
  currency: string;
  week_starts_on: string;
  logo_url?: string | null;
  favicon_url?: string | null;
  sign_in_bg_url?: string | null;
  primary_color: string;
  email_footer?: string | null;
}

export interface SystemSettingResponse {
  id: string | null;
  company_code: string | null;
  system_name: string;
  support_email: string | null;
  support_phone: string | null;
  time_zone: string;
  date_format: string;
  time_format: string;
  number_format: string;
  currency: string;
  week_starts_on: string;
  logo_url: string | null;
  favicon_url: string | null;
  sign_in_bg_url: string | null;
  primary_color: string;
  email_footer: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface EmployeeTypeListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}


export interface EmployeeUpdateRequest {
  auth_account_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  gender?: Gender | null;
  date_of_birth?: string | null;
  hire_date?: string | null;
  department_id?: string | null;
  position_id?: string | null;
  employee_type_id?: string | null;
  employment_type?: EmploymentType | null;
  status?: EmployeeStatus | null;
  address?: string | null;
  is_active?: boolean | null;
}

export interface EmployeeResponse {
  id: string;
  auth_account_id: string | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string | null;
  gender: Gender | null;
  date_of_birth: string | null;
  hire_date: string;
  department_id: string | null;
  position_id: string | null;
  employee_type_id: string | null;
  employee_type?: { id: string; name: string } | null;
  position: string | null;
  employment_type: EmploymentType;
  status: EmployeeStatus;
  address: string | null;
  create_by: string | null;
  company_code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmployeeListParams {
  skip?: number;
  limit?: number;
  department_id?: string;
  status?: EmployeeStatus;
}

export interface EmployeeTypeCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface EmployeeTypeUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface EmployeeTypeResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignTypeCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface ResignTypeUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface ResignTypeResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignTypeListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface ResignStatusCreateRequest {
  name: string;
  description?: string | null;
  color?: string | null;
  is_default?: boolean;
  is_active?: boolean;
}

export interface ResignStatusUpdateRequest {
  name?: string | null;
  description?: string | null;
  color?: string | null;
  is_default?: boolean | null;
  is_active?: boolean | null;
}

export interface ResignStatusResponse {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  is_default: boolean;
  is_active: boolean;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignStatusListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface ResignEmployeeSummary {
  id: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  position: string | null;
}

export interface ResignCreateRequest {
  employee_id: string;
  resign_type_id?: string | null;
  resign_status_id?: string | null;
  resign_date: string;
  last_working_day: string;
  notice_period_days?: number | null;
  reason: string;
  notes?: string | null;
  blacklist?: boolean;
  blacklist_reason?: string | null;
  handover_completed?: boolean;
  exit_interview_completed?: boolean;
}

export interface ResignUpdateRequest {
  resign_type_id?: string | null;
  resign_status_id?: string | null;
  resign_date?: string | null;
  last_working_day?: string | null;
  notice_period_days?: number | null;
  reason?: string | null;
  notes?: string | null;
  blacklist?: boolean | null;
  blacklist_reason?: string | null;
  handover_completed?: boolean | null;
  exit_interview_completed?: boolean | null;
}

export interface ResignReviewRequest {
  resign_status_id: string;
  review_note?: string | null;
  blacklist?: boolean | null;
  blacklist_reason?: string | null;
}

export interface ResignResponse {
  id: string;
  employee_id: string;
  employee: ResignEmployeeSummary | null;
  resign_type_id: string | null;
  resign_type: { id: string; name: string } | null;
  resign_status_id: string | null;
  resign_status: { id: string; name: string; color: string | null } | null;
  resign_date: string;
  last_working_day: string;
  notice_period_days: number | null;
  reason: string;
  notes: string | null;
  blacklist: boolean;
  blacklist_reason: string | null;
  handover_completed: boolean;
  exit_interview_completed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  create_by: string | null;
  company_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResignListParams {
  skip?: number;
  limit?: number;
  employee_id?: string;
  resign_type_id?: string;
  resign_status_id?: string;
  blacklist?: boolean;
  search?: string;
}

export interface SystemSettingUpsertRequest {
  system_name: string;
  support_email?: string | null;
  support_phone?: string | null;
  time_zone: string;
  date_format: string;
  time_format: string;
  number_format: string;
  currency: string;
  week_starts_on: string;
  logo_url?: string | null;
  favicon_url?: string | null;
  sign_in_bg_url?: string | null;
  primary_color: string;
  email_footer?: string | null;
}

export interface SystemSettingResponse {
  id: string | null;
  company_code: string | null;
  system_name: string;
  support_email: string | null;
  support_phone: string | null;
  time_zone: string;
  date_format: string;
  time_format: string;
  number_format: string;
  currency: string;
  week_starts_on: string;
  logo_url: string | null;
  favicon_url: string | null;
  sign_in_bg_url: string | null;
  primary_color: string;
  email_footer: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface EmployeeTypeListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}