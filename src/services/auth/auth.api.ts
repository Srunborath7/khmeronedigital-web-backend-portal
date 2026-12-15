import { http } from '@/services/http';
import type {
  AuthAccountResponse,
  AuthAccountUpdateRequest,
  AuthLoginRequest,
  AuthRegisterRequest,
  PlanRegisterRequest,
  PlanRegisterResponse,
  RefreshTokenRequest,
  ResendOtpRequest,
  ResendOtpResponse,
  TokenResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
} from './type';

const AUTH_PREFIX = '/api/v1/auth';

export const authApi = {
  /** Step 1: Register workspace plan with email to receive an OTP. */
  planRegister(payload: PlanRegisterRequest): Promise<PlanRegisterResponse> {
    return http.post<PlanRegisterResponse>(`${AUTH_PREFIX}/plan-register`, payload, {
      auth: false,
    });
  },

  /** Step 2: Verify 6-digit OTP and receive generated company_code. */
  verifyOtp(payload: VerifyOtpRequest): Promise<VerifyOtpResponse> {
    return http.post<VerifyOtpResponse>(`${AUTH_PREFIX}/verify-otp`, payload, {
      auth: false,
    });
  },

  /** Resend verification OTP to email. */
  resendOtp(payload: ResendOtpRequest): Promise<ResendOtpResponse> {
    return http.post<ResendOtpResponse>(`${AUTH_PREFIX}/resend-otp`, payload, {
      auth: false,
    });
  },

  /** Step 3: Create an auth account using the verified company_code. */
  register(payload: AuthRegisterRequest): Promise<AuthAccountResponse> {
    return http.post<AuthAccountResponse>(`${AUTH_PREFIX}/register`, payload, {
      auth: false,
    });
  },

  /** Authenticate an existing account and obtain JWT tokens. */
  login(payload: AuthLoginRequest): Promise<TokenResponse> {
    return http.post<TokenResponse>(`${AUTH_PREFIX}/login`, payload, {
      auth: false,
      skipRefresh: true,
    });
  },

  /** Exchange a refresh token for a new token pair. */
  refresh(payload: RefreshTokenRequest): Promise<TokenResponse> {
    return http.post<TokenResponse>(`${AUTH_PREFIX}/refresh`, payload, {
      auth: false,
      skipRefresh: true,
    });
  },

  /** Revoke a refresh token session. */
  logout(payload: RefreshTokenRequest): Promise<void> {
    return http.post<void>(`${AUTH_PREFIX}/logout`, payload, {
      skipRefresh: true,
    });
  },

  /** Fetch the currently authenticated account profile. */
  me(): Promise<AuthAccountResponse> {
    return http.get<AuthAccountResponse>(`${AUTH_PREFIX}/me`);
  },

  /** List accounts visible to the current admin. */
  listAccounts(): Promise<AuthAccountResponse[]> {
    return http.get<AuthAccountResponse[]>(`${AUTH_PREFIX}/accounts`);
  },

  /** Fetch a single account by ID. */
  getAccount(accountId: string): Promise<AuthAccountResponse> {
    return http.get<AuthAccountResponse>(`${AUTH_PREFIX}/accounts/${accountId}`);
  },

  /** Update an account's role, status, or active state. */
  updateAccount(
    accountId: string,
    payload: AuthAccountUpdateRequest
  ): Promise<AuthAccountResponse> {
    return http.patch<AuthAccountResponse>(`${AUTH_PREFIX}/accounts/${accountId}`, payload);
  },
};
