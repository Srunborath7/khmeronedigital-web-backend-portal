import { http } from '@/services/http';
import type {
  PermissionCreateRequest,
  PermissionResponse,
  RoleCreateRequest,
  RoleResponse,
  RoleUpdateRequest,
  RoleWithPermissionsResponse,
} from './type';

const ROLES_PREFIX = '/api/v1/roles';
const PERMISSIONS_PREFIX = '/api/v1/permissions';

export const roleApi = {
  listRoles(): Promise<RoleResponse[]> {
    return http.get<RoleResponse[]>(ROLES_PREFIX);
  },

  getRole(roleId: string): Promise<RoleWithPermissionsResponse> {
    return http.get<RoleWithPermissionsResponse>(`${ROLES_PREFIX}/${roleId}`);
  },

  createRole(payload: RoleCreateRequest): Promise<RoleResponse> {
    return http.post<RoleResponse>(ROLES_PREFIX, payload);
  },

  updateRole(roleId: string, payload: RoleUpdateRequest): Promise<RoleResponse> {
    return http.patch<RoleResponse>(`${ROLES_PREFIX}/${roleId}`, payload);
  },

  deleteRole(roleId: string): Promise<void> {
    return http.delete<void>(`${ROLES_PREFIX}/${roleId}`);
  },

  assignPermissions(
    roleId: string,
    permissionIds: string[]
  ): Promise<RoleWithPermissionsResponse> {
    return http.post<RoleWithPermissionsResponse>(`${ROLES_PREFIX}/${roleId}/permissions`, {
      permission_ids: permissionIds,
    });
  },

  removePermission(roleId: string, permissionId: string): Promise<void> {
    return http.delete<void>(`${ROLES_PREFIX}/${roleId}/permissions/${permissionId}`);
  },

  listPermissions(): Promise<PermissionResponse[]> {
    return http.get<PermissionResponse[]>(PERMISSIONS_PREFIX);
  },

  createPermission(payload: PermissionCreateRequest): Promise<PermissionResponse> {
    return http.post<PermissionResponse>(PERMISSIONS_PREFIX, payload);
  },

  deletePermission(permissionId: string): Promise<void> {
    return http.delete<void>(`${PERMISSIONS_PREFIX}/${permissionId}`);
  },
};
