export type AccountRole = 'user' | 'admin' | 'super_admin';

export type AccountStatus =
  | 'active'
  | 'inactive'
  | 'suspended'
  | 'pending_verification';

export interface PlanRegisterRequest {
  email: string;
  plan_name?: string;
}

export interface PlanRegisterResponse {
  message: string;
  email: string;
  plan_name: string;
}

export interface VerifyOtpRequest {
  email: string;
  otp_code: string;
}

export interface VerifyOtpResponse {
  email: string;
  plan_name: string;
  company_code: string;
  is_verified: boolean;
}

export interface ResendOtpRequest {
  email: string;
}

export interface ResendOtpResponse {
  message: string;
}

export interface AuthRegisterRequest {
  email: string;
  password: string;
  company_code: string;
  username?: string | null;
  phone_number?: string | null;
  role_id?: string | null;
}

export interface AuthLoginRequest {
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface AuthAccountResponse {
  id: string;
  email: string | null;
  username: string | null;
  phone_number: string | null;
  role_id: string | null;
  role: AccountRole;
  status: AccountStatus;
  company_code: string | null;
  is_active: boolean;
  is_verified: boolean;
  permissions?: string[];
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthAccountUpdateRequest {
  username?: string | null;
  phone_number?: string | null;
  role_id?: string | null;
  role?: AccountRole | null;
  status?: AccountStatus | null;
  company_code?: string | null;
  is_active?: boolean | null;
  is_verified?: boolean | null;
  new_password?: string | null;
}
