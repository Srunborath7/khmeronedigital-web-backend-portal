'use client';

import { Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  roleApi,
  type PermissionResponse,
  type RoleWithPermissionsResponse,
} from '@/services/role';
import { ApiError } from '@/types/api.types';

const BADGE_COLORS = [
  '#2563EB',
  '#06B6D4',
  '#d97706',
  '#9333ea',
  '#ef4444',
  '#3b82f6',
  '#4f46e5',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6B7280',
];

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function RoleDetailContent() {
  const params = useParams<{ uuid: string }>();
  const router = useRouter();
  const roleId = params.uuid;

  const [role, setRole] = useState<RoleWithPermissionsResponse | null>(null);
  const [permissions, setPermissions] = useState<PermissionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Editable fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [badgeColor, setBadgeColor] = useState('#2563EB');
  const [draftPermissionIds, setDraftPermissionIds] = useState<Set<string>>(new Set());

  // Accordion state & new permission form
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [showPermForm, setShowPermForm] = useState(false);
  const [permResource, setPermResource] = useState('');
  const [permAction, setPermAction] = useState('');
  const [permDescription, setPermDescription] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([roleApi.getRole(roleId), roleApi.listPermissions()])
      .then(([roleData, permsData]) => {
        if (!active) return;
        setRole(roleData);
        setName(roleData.name);
        setDescription(roleData.description ?? '');
        setIsActive(roleData.is_active);
        setBadgeColor(roleData.badge_color ?? '#2563EB');
        setDraftPermissionIds(
          new Set(roleData.role_permissions.map((rp) => rp.permission_id))
        );
        setPermissions(permsData);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load role details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [roleId]);

  const savedPermissionIds = useMemo(
    () => new Set((role?.role_permissions ?? []).map((rp) => rp.permission_id)),
    [role]
  );

  const hasChanges = useMemo(() => {
    if (!role) return false;
    if (name.trim() !== role.name) return true;
    if ((description.trim() || '') !== (role.description ?? '')) return true;
    if (badgeColor !== (role.badge_color ?? '#2563EB')) return true;
    if (isActive !== role.is_active) return true;
    if (draftPermissionIds.size !== savedPermissionIds.size) return true;
    for (const id of draftPermissionIds) {
      if (!savedPermissionIds.has(id)) return true;
    }
    return false;
  }, [role, name, description, badgeColor, isActive, draftPermissionIds, savedPermissionIds]);

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PermissionResponse[]> = {};
    for (const perm of permissions) {
      const key = perm.resource || 'general';
      groups[key] = groups[key] ?? [];
      groups[key].push(perm);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  function togglePermission(permissionId: string) {
    setSavedNotice(false);
    setDraftPermissionIds((prev) => {
      const next = new Set(prev);
      if (next.has(permissionId)) next.delete(permissionId);
      else next.add(permissionId);
      return next;
    });
  }

  function toggleGroup(perms: PermissionResponse[]) {
    setSavedNotice(false);
    const allSelected = perms.every((p) => draftPermissionIds.has(p.id));
    setDraftPermissionIds((prev) => {
      const next = new Set(prev);
      for (const p of perms) {
        if (allSelected) next.delete(p.id);
        else next.add(p.id);
      }
      return next;
    });
  }

  function selectAllPermissions() {
    setSavedNotice(false);
    setDraftPermissionIds(new Set(permissions.map((p) => p.id)));
  }

  function clearAllPermissions() {
    setSavedNotice(false);
    setDraftPermissionIds(new Set());
  }

  function toggleAccordion(resource: string) {
    setExpandedGroups((prev) => ({ ...prev, [resource]: !prev[resource] }));
  }

  async function handleSaveAll(e: FormEvent) {
    e.preventDefault();
    if (!role || !name.trim()) return;

    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const detailsChanged =
        name.trim() !== role.name ||
        (description.trim() || null) !== (role.description || null) ||
        badgeColor !== (role.badge_color ?? '#2563EB') ||
        isActive !== role.is_active;

      if (detailsChanged) {
        await roleApi.updateRole(role.id, {
          name: name.trim(),
          description: description.trim() || null,
          badge_color: badgeColor,
          is_active: isActive,
        });
      }

      const toAdd = [...draftPermissionIds].filter((id) => !savedPermissionIds.has(id));
      const toRemove = [...savedPermissionIds].filter((id) => !draftPermissionIds.has(id));

      if (toAdd.length > 0) {
        await roleApi.assignPermissions(role.id, toAdd);
      }
      for (const permId of toRemove) {
        await roleApi.removePermission(role.id, permId);
      }

      const refreshed = await roleApi.getRole(role.id);
      setRole(refreshed);
      setName(refreshed.name);
      setDescription(refreshed.description ?? '');
      setBadgeColor(refreshed.badge_color ?? '#2563EB');
      setIsActive(refreshed.is_active);
      setDraftPermissionIds(
        new Set(refreshed.role_permissions.map((rp) => rp.permission_id))
      );
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save role changes.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRole() {
    if (!role || role.is_system) return;
    setSaving(true);
    setError(null);
    try {
      await roleApi.deleteRole(role.id);
      router.push('/setting/roles-permissions');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete role.');
      setSaving(false);
    }
  }

  async function handleCreatePermission() {
    const resource = permResource.trim().toLowerCase();
    const action = permAction.trim().toLowerCase();
    if (!resource || !action) return;

    setSaving(true);
    setError(null);
    try {
      const created = await roleApi.createPermission({
        code: `${resource}.${action}`,
        resource,
        action,
        description: permDescription.trim() || null,
      });
      setPermissions((prev) => [...prev, created]);
      setExpandedGroups((prev) => ({ ...prev, [resource]: true }));
      setPermResource('');
      setPermAction('');
      setPermDescription('');
      setShowPermForm(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create permission.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
        Loading role details...
      </div>
    );
  }

  if (!role) {
    return (
      <div className="space-y-4 rounded-xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
        <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
          {error ?? 'Role not found.'}
        </p>
        <Link
          href="/setting/roles-permissions"
          className="inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Roles
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/setting/roles-permissions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-primary dark:text-slate-400 dark:hover:text-[#22D3EE]"
        >
          ← Back to Roles & Permissions
        </Link>

        <div className="flex items-center gap-2">
          {!role.is_system && (
            <button
              type="button"
              onClick={handleDeleteRole}
              disabled={saving}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              Delete
            </button>
          )}
          <button
            type="submit"
            disabled={saving || !hasChanges}
            className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          Role and permissions saved successfully.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Main Role Card */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Card Header: Shield + Inline Editable Role Name + Badge */}
        <div className="flex items-start gap-4 border-b border-slate-100 px-6 pb-5 pt-6 dark:border-white/[0.08]">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full shadow-sm transition-colors"
            style={{ backgroundColor: badgeColor }}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-white"
              aria-hidden="true"
            >
              <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <input
              type="text"
              required
              placeholder="Role name"
              aria-label="Role name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSavedNotice(false);
              }}
              className="w-full bg-transparent text-xl font-bold text-slate-900 outline-none placeholder:text-slate-300 dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
            />
            <p className="mt-0.5 text-sm text-slate-400">
              {draftPermissionIds.size} of {permissions.length} permissions granted
            </p>
          </div>

          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 dark:bg-white/10 dark:text-slate-300">
            {role.is_system ? 'System' : 'Custom'}
          </span>
        </div>

        {/* Card Body */}
        <div className="space-y-6 px-6 py-6">
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            {/* Description */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-600 dark:text-slate-300">
                Description
              </label>
              <input
                type="text"
                placeholder="What this role is for…"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setSavedNotice(false);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary focus:ring-1 focus:ring-primary dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              />
            </div>

            {/* Badge Color Swatches */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-600 dark:text-slate-300">
                Badge color
              </label>
              <div className="flex flex-wrap gap-2">
                {BADGE_COLORS.map((color) => {
                  const selected = badgeColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Colour ${color}`}
                      aria-pressed={selected}
                      onClick={() => setBadgeColor(color)}
                      className={`h-7 w-7 rounded-lg transition-all ${
                        selected
                          ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-[#22D3EE] dark:ring-offset-[#111C35]'
                          : 'opacity-70 hover:scale-105 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Permissions Accordion */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Permissions
              </p>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={selectAllPermissions}
                  className="text-primary hover:underline dark:text-[#22D3EE]"
                >
                  Select all
                </button>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <button
                  type="button"
                  onClick={clearAllPermissions}
                  className="text-slate-400 hover:underline dark:text-slate-400"
                >
                  Clear all
                </button>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <button
                  type="button"
                  onClick={() => setShowPermForm((v) => !v)}
                  className="font-medium text-primary hover:underline dark:text-[#22D3EE]"
                >
                  {showPermForm ? 'Cancel' : '+ New Permission'}
                </button>
              </div>
            </div>

            {showPermForm && (
              <div className="mb-3 grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-4 dark:border-white/[0.08] dark:bg-[#080F1F]">
                <input
                  type="text"
                  value={permResource}
                  onChange={(e) => setPermResource(e.target.value)}
                  placeholder="Resource (e.g. employee)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-primary dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={permAction}
                  onChange={(e) => setPermAction(e.target.value)}
                  placeholder="Action (e.g. read)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-primary dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={permDescription}
                  onChange={(e) => setPermDescription(e.target.value)}
                  placeholder="Description (optional)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-primary dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9]"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleCreatePermission}
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
                >
                  Add Permission
                </button>
              </div>
            )}

            {groupedPermissions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No permissions defined yet.
              </p>
            ) : (
              <div className="space-y-2">
                {groupedPermissions.map(([resource, perms]) => {
                  const selectedCount = perms.filter((p) =>
                    draftPermissionIds.has(p.id)
                  ).length;
                  const allSelected = selectedCount === perms.length && perms.length > 0;
                  const isExpanded = Boolean(expandedGroups[resource]);

                  return (
                    <div
                      key={resource}
                      className="overflow-hidden rounded-xl border border-slate-100 dark:border-white/[0.08]"
                    >
                      <div
                        onClick={() => toggleAccordion(resource)}
                        className="flex cursor-pointer select-none items-center gap-3 bg-slate-50 px-4 py-2.5 dark:bg-[#080F1F]/70"
                      >
                        <button
                          type="button"
                          aria-label={`Toggle all ${resource} permissions`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleGroup(perms);
                          }}
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            allSelected
                              ? 'border-primary bg-primary text-white'
                              : 'border-slate-300 bg-white dark:border-white/20 dark:bg-[#111C35]'
                          }`}
                        >
                          {allSelected && (
                            <svg
                              width="10"
                              height="10"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          )}
                        </button>

                        <span className="flex-1 text-sm font-semibold capitalize text-slate-800 dark:text-[#F1F5F9]">
                          {resource.replace(/_/g, ' ')}
                        </span>

                        <span className="text-xs tabular-nums text-slate-400">
                          {selectedCount}/{perms.length}
                        </span>

                        <svg
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </div>

                      {isExpanded && (
                        <div className="grid gap-2 border-t border-slate-100 bg-white p-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/[0.06] dark:bg-[#111C35]">
                          {perms.map((perm) => {
                            const checked = draftPermissionIds.has(perm.id);
                            return (
                              <label
                                key={perm.id}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition ${
                                  checked
                                    ? 'border-primary/40 bg-primary/5 dark:border-[#22D3EE]/35 dark:bg-[#080F1F]'
                                    : 'border-slate-100 hover:border-slate-200 dark:border-white/[0.06] dark:hover:border-white/15'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(perm.id)}
                                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                />
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-medium text-slate-900 dark:text-[#F1F5F9]">
                                    {perm.code}
                                  </p>
                                  {perm.description && (
                                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                      {perm.description}
                                    </p>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Card Footer */}
        <div className="flex flex-wrap gap-x-8 gap-y-1 border-t border-slate-100 px-6 py-3 text-xs text-slate-400 dark:border-white/[0.08]">
          <span>
            Created at{' '}
            <time dateTime={role.created_at} className="tabular-nums text-slate-600 dark:text-slate-300">
              {formatTimestamp(role.created_at)}
            </time>
          </span>
          <span>
            Updated at{' '}
            <time dateTime={role.updated_at} className="tabular-nums text-slate-600 dark:text-slate-300">
              {formatTimestamp(role.updated_at)}
            </time>
          </span>
        </div>
      </div>
    </form>
  );
}

export default function RoleDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading role details...
        </div>
      }
    >
      <RoleDetailContent />
    </Suspense>
  );
}
