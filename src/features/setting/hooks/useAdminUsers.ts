'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '@/services/auth';
import type {
  AccountRole,
  AccountStatus,
  AuthAccountResponse,
  AuthAccountUpdateRequest,
  AuthRegisterRequest,
} from '@/services/auth/type';
import { roleApi, type RoleResponse } from '@/services/role';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

export function useAdminUsers() {
  const [accounts, setAccounts] = useState<AuthAccountResponse[]>([]);
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accountsData, rolesData] = await Promise.all([
        authApi.listAccounts(),
        roleApi.listRoles().catch(() => [] as RoleResponse[]),
      ]);
      setAccounts(accountsData);
      setRoles(rolesData);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load admin user accounts.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      authApi.listAccounts(),
      roleApi.listRoles().catch(() => [] as RoleResponse[]),
    ])
      .then(([accountsData, rolesData]) => {
        if (!active) return;
        setAccounts(accountsData);
        setRoles(rolesData);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load admin user accounts.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (statusFilter !== 'all' && acc.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (acc.email ?? '').toLowerCase().includes(q) ||
        (acc.username ?? '').toLowerCase().includes(q) ||
        (acc.company_code ?? '').toLowerCase().includes(q) ||
        acc.role.toLowerCase().includes(q)
      );
    });
  }, [accounts, search, statusFilter]);

  async function updateAccount(accountId: string, payload: AuthAccountUpdateRequest) {
    setUpdatingId(accountId);
    setError(null);
    try {
      const updated = await authApi.updateAccount(accountId, payload);
      setAccounts((prev) =>
        prev.map((item) => (item.id === accountId ? updated : item))
      );
      toast.success('Account updated', 'Changes saved.');
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to update account.';
      setError(message);
      toast.error('Update failed', message);
    } finally {
      setUpdatingId(null);
    }
  }

  function changeRole(accountId: string, role: AccountRole, roleId?: string | null) {
    return updateAccount(accountId, {
      role,
      ...(roleId !== undefined ? { role_id: roleId } : {}),
    });
  }

  function changeStatus(accountId: string, status: AccountStatus) {
    return updateAccount(accountId, {
      status,
      is_active: status === 'active',
    });
  }

  async function createAccount(payload: AuthRegisterRequest): Promise<boolean> {
    setUpdatingId('new');
    setError(null);
    try {
      const created = await authApi.register(payload);
      setAccounts((prev) => [created, ...prev]);
      toast.success('Account created', created.email ?? 'Account provisioned.');
      return true;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to create account.';
      setError(message);
      toast.error('Create failed', message);
      return false;
    } finally {
      setUpdatingId(null);
    }
  }

  return {
    accounts: filteredAccounts,
    totalCount: accounts.length,
    roles,
    loading,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    updatingId,
    reload: loadData,
    createAccount,
    changeRole,
    changeStatus,
  };
}
