export interface PermissionResponse {
  id: string;
  code: string;
  resource: string;
  action: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface PermissionCreateRequest {
  code: string;
  resource: string;
  action: string;
  description?: string | null;
}

export interface RoleResponse {
  id: string;
  name: string;
  description: string | null;
  badge_color: string | null;
  is_system: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RoleCreateRequest {
  name: string;
  description?: string | null;
  badge_color?: string | null;
  is_system?: boolean;
  is_active?: boolean;
}

export interface RoleUpdateRequest {
  name?: string | null;
  description?: string | null;
  badge_color?: string | null;
  is_active?: boolean | null;
}

export interface RolePermissionResponse {
  id: string;
  role_id: string;
  permission_id: string;
  permission: PermissionResponse | null;
  created_at: string;
}

export interface RoleWithPermissionsResponse extends RoleResponse {
  role_permissions: RolePermissionResponse[];
}
