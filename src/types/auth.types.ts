export type Permission = string;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  /** Role display name, e.g. "Super Admin". */
  role: string;
  roleId?: number;
  /** Permission codenames granted to this user (from the JWT). */
  permissions: string[];
  /** Workspace this account belongs to, e.g. "TC355459". */
  CompanyCode?: string | null;
  /**
   * The Company's company name, shown in the sidebar header. Comes from
   * `/auths/me` (sourced from Company_service). Undefined until /me resolves;
   * null for platform staff who belong to no Company.
   */
  CompanyName?: string | null;
  /**
   * Module keys the Company's plan grants, e.g. ["attendance", "leave"]. Comes
   * from `/auths/me`, which reads it from Company_service. Undefined means "not
   * loaded yet" and is treated as unrestricted, so the menu never flickers
   * empty while /me is in flight; an empty array means the plan grants nothing.
   */
  features?: string[];
  /** The plan the Company is on, e.g. "Starter". From `/auths/me`. */
  plan?: string | null;
  /**
   * When the subscription lapses (ISO 8601), and how close that is:
   * `active` | `expiring_soon` | `expired` | `none` (no expiry recorded).
   *
   * Undefined means /me has not answered yet — treated as unrestricted, so the
   * portal never flashes a lockdown at a paid-up customer while the profile
   * loads. `expired` puts the whole portal into read-only: core_service refuses
   * every write with a 402, and hiding the buttons is how a user is told why
   * rather than being handed a control the API will reject.
   */
  expiresAt?: string | null;
  subscriptionStatus?: SubscriptionStatus;
}

export type SubscriptionStatus = 'active' | 'expiring_soon' | 'expired' | 'none';
