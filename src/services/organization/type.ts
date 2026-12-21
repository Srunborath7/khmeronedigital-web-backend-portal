export type CompanyWebsite = Record<string, unknown> | string[] | string | null;

export interface CompanyCreateRequest {
  name: string;
  legal_name: string;
  business_type: string;
  industry: string;
  registration_no?: string | null;
  tax_id?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: CompanyWebsite;
  owner_name?: string | null;
  owner_phone?: string | null;
  owner_email?: string | null;
  is_active?: boolean;
}

export interface CompanyUpdateRequest {
  name?: string | null;
  legal_name?: string | null;
  business_type?: string | null;
  industry?: string | null;
  registration_no?: string | null;
  tax_id?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: CompanyWebsite;
  owner_name?: string | null;
  owner_phone?: string | null;
  owner_email?: string | null;
  is_active?: boolean | null;
}

export interface CompanyResponse {
  id: string;
  code: string;
  name: string;
  legal_name: string;
  business_type: string;
  industry: string;
  registration_no: string | null;
  tax_id: string | null;
  phone: string | null;
  email: string | null;
  website: CompanyWebsite;
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  create_by: string | null;
  company_code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompanyListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export type WarehouseType =
  | 'main'
  | 'branch'
  | 'transit'
  | 'cold_storage'
  | 'virtual';

export interface WarehouseCreateRequest {
  branch_id?: string | null;
  company_id?: string | null;
  name: string;
  warehouse_type?: WarehouseType;
  address?: string | null;
  manager_id?: string | null;
  phone?: string | null;
  email?: string | null;
  description?: string | null;
  is_active?: boolean;
}

export interface WarehouseUpdateRequest {
  branch_id?: string | null;
  company_id?: string | null;
  name?: string | null;
  warehouse_type?: WarehouseType | null;
  address?: string | null;
  manager_id?: string | null;
  phone?: string | null;
  email?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface WarehouseResponse {
  id: string;
  branch_id: string | null;
  company_id: string | null;
  code: string;
  name: string;
  warehouse_type: WarehouseType;
  address: string | null;
  manager_id: string | null;
  phone: string | null;
  email: string | null;
  description: string | null;
  create_by?: string | null;
  company_code?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WarehouseListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
  branch_id?: string;
  company_id?: string;
  warehouse_type?: WarehouseType;
}

export interface BranchCreateRequest {
  company_id?: string | null;
  name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: CompanyWebsite;
  owner_name?: string | null;
  owner_phone?: string | null;
  owner_email?: string | null;
  is_active?: boolean;
}

export interface BranchUpdateRequest {
  company_id?: string | null;
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: CompanyWebsite;
  owner_name?: string | null;
  owner_phone?: string | null;
  owner_email?: string | null;
  is_active?: boolean | null;
}

export interface BranchResponse {
  id: string;
  company_id: string | null;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: CompanyWebsite;
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  create_by?: string | null;
  company_code?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BranchListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface DepartmentCreateRequest {
  name: string;
  description?: string | null;
  manager_id?: string | null;
  is_active?: boolean;
}

export interface DepartmentUpdateRequest {
  name?: string | null;
  description?: string | null;
  manager_id?: string | null;
  is_active?: boolean | null;
}

export interface DepartmentResponse {
  id: string;
  code: string;
  name: string;
  description: string | null;
  manager_id: string | null;
  create_by?: string | null;
  company_code?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DepartmentListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface SupplierTypeSummary {
  id: string;
  name: string;
}

export interface SupplierTypeResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupplierTypeCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface SupplierTypeUpdateRequest {
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface SupplierTypeListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface SupplierResponse {
  id: string;
  code: string | null;
  name: string;
  supplier_type_id: string | null;
  supplier_type: SupplierTypeSummary | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  tax_id: string | null;
  notes: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupplierCreateRequest {
  code?: string | null;
  name: string;
  supplier_type_id?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  tax_id?: string | null;
  notes?: string | null;
  is_active?: boolean;
}

export interface SupplierUpdateRequest {
  code?: string | null;
  name?: string | null;
  supplier_type_id?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  tax_id?: string | null;
  notes?: string | null;
  is_active?: boolean | null;
}

export interface SupplierListParams {
  skip?: number;
  limit?: number;
  supplier_type_id?: string;
  is_active?: boolean;
  search?: string;
}



