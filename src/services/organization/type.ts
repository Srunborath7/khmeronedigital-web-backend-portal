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