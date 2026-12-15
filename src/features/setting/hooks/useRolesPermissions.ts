'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  roleApi,
  type PermissionCreateRequest,
  type PermissionResponse,
  type RoleCreateRequest,
  type RoleResponse,
  type RoleWithPermissionsResponse,
} from '@/services/role';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

export function useRolesPermissions() {
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [permissions, setPermissions] = useState<PermissionResponse[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [selectedRoleDetail, setSelectedRoleDetail] =
    useState<RoleWithPermissionsResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRoleDetail = useCallback(async (roleId: string) => {
    setDetailLoading(true);
    try {
      const detail = await roleApi.getRole(roleId);
      setSelectedRoleDetail(detail);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load role permissions.'
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rolesData, permsData] = await Promise.all([
        roleApi.listRoles(),
        roleApi.listPermissions(),
      ]);
      setRoles(rolesData);
      setPermissions(permsData);

      const initialId =
        rolesData.find((r) => r.id === selectedRoleId)?.id ??
        rolesData[0]?.id ??
        null;
      setSelectedRoleId(initialId);
      if (initialId) {
        await loadRoleDetail(initialId);
      } else {
        setSelectedRoleDetail(null);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load roles and permissions.'
      );
    } finally {
      setLoading(false);
    }
  }, [loadRoleDetail, selectedRoleId]);

  useEffect(() => {
    let active = true;
    Promise.all([roleApi.listRoles(), roleApi.listPermissions()])
      .then(async ([rolesData, permsData]) => {
        if (!active) return;
        setRoles(rolesData);
        setPermissions(permsData);
        const firstId = rolesData[0]?.id ?? null;
        setSelectedRoleId(firstId);
        if (firstId) {
          const detail = await roleApi.getRole(firstId);
          if (active) setSelectedRoleDetail(detail);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load roles and permissions.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function selectRole(roleId: string) {
    setSelectedRoleId(roleId);
    setError(null);
    await loadRoleDetail(roleId);
  }

  async function createRole(payload: RoleCreateRequest): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      const created = await roleApi.createRole(payload);
      setRoles((prev) => [...prev, created]);
      setSelectedRoleId(created.id);
      await loadRoleDetail(created.id);
      toast.success('Role created', created.name);
      return true;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to create role.';
      setError(message);
      toast.error('Create failed', message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function deleteRole(roleId: string) {
    setSaving(true);
    setError(null);
    try {
      await roleApi.deleteRole(roleId);
      const nextRoles = roles.filter((r) => r.id !== roleId);
      setRoles(nextRoles);
      if (selectedRoleId === roleId) {
        const nextId = nextRoles[0]?.id ?? null;
        setSelectedRoleId(nextId);
        if (nextId) await loadRoleDetail(nextId);
        else setSelectedRoleDetail(null);
      }
      toast.success('Role deleted', 'The role has been removed.');
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to delete role.';
      setError(message);
      toast.error('Delete failed', message);
    } finally {
      setSaving(false);
    }
  }

  async function createPermission(payload: PermissionCreateRequest): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      const created = await roleApi.createPermission(payload);
      setPermissions((prev) => [...prev, created]);
      toast.success('Permission created', created.code);
      return true;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to create permission.';
      setError(message);
      toast.error('Create failed', message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  const assignedPermissionIds = useMemo(() => {
    return new Set(
      (selectedRoleDetail?.role_permissions ?? []).map((rp) => rp.permission_id)
    );
  }, [selectedRoleDetail]);

  async function togglePermission(permissionId: string) {
    if (!selectedRoleId) return;
    setSaving(true);
    setError(null);
    try {
      if (assignedPermissionIds.has(permissionId)) {
        await roleApi.removePermission(selectedRoleId, permissionId);
        setSelectedRoleDetail((prev) =>
          prev
            ? {
                ...prev,
                role_permissions: prev.role_permissions.filter(
                  (rp) => rp.permission_id !== permissionId
                ),
              }
            : null
        );
      } else {
        const updated = await roleApi.assignPermissions(selectedRoleId, [
          permissionId,
        ]);
        setSelectedRoleDetail(updated);
      }
      toast.success('Permission updated');
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Failed to update role permissions.';
      setError(message);
      toast.error('Update failed', message);
    } finally {
      setSaving(false);
    }
  }

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PermissionResponse[]> = {};
    for (const perm of permissions) {
      const key = perm.resource || 'general';
      groups[key] = groups[key] ?? [];
      groups[key].push(perm);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  return {
    roles,
    permissions,
    groupedPermissions,
    selectedRoleId,
    selectedRoleDetail,
    assignedPermissionIds,
    loading,
    detailLoading,
    saving,
    error,
    reload: loadAll,
    selectRole,
    createRole,
    deleteRole,
    createPermission,
    togglePermission,
  };
}
