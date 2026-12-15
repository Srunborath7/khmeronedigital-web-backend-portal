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