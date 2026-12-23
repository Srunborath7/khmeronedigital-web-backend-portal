'use client';

import { Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  roleApi,
  type PermissionResponse,
  type RoleWithPermissionsResponse,
} from '@/services/role';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const BADGE_COLORS = [
  '#2563EB',
  '#06B6D4',
  '#10B981',
  '#d97706',
  '#9333ea',
  '#ef4444',
  '#4f46e5',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6B7280',
];

const ACTION_BADGE_STYLE: Record<string, string> = {
  read: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  view: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  create:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  update:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  review:
    'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  assign:
    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  delete:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
};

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

type FilterMode = 'all' | 'granted' | 'unassigned';

function RoleDetailContent() {
  const params = useParams<{ uuid: string }>();
  const router = useRouter();
  const roleId = params.uuid;

  const [role, setRole] = useState<RoleWithPermissionsResponse | null>(null);
  const [permissions, setPermissions] = useState<PermissionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editable fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [badgeColor, setBadgeColor] = useState('#2563EB');
  const [draftPermissionIds, setDraftPermissionIds] = useState<Set<string>>(
    new Set()
  );

  // Search, filter & accordion state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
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
        setError(
          err instanceof ApiError ? err.message : 'Unable to load role details.'
        );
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
  }, [
    role,
    name,
    description,
    badgeColor,
    isActive,
    draftPermissionIds,
    savedPermissionIds,
  ]);

  const groupedPermissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups: Record<string, PermissionResponse[]> = {};
    for (const perm of permissions) {
      const isGranted = draftPermissionIds.has(perm.id);
      if (filterMode === 'granted' && !isGranted) continue;
      if (filterMode === 'unassigned' && isGranted) continue;
      if (q) {
        const match =
          perm.code.toLowerCase().includes(q) ||
          (perm.resource ?? '').toLowerCase().includes(q) ||
          (perm.action ?? '').toLowerCase().includes(q) ||
          (perm.description ?? '').toLowerCase().includes(q);
        if (!match) continue;
      }
      const key = perm.resource || 'general';
      groups[key] = groups[key] ?? [];
      groups[key].push(perm);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [permissions, searchQuery, filterMode, draftPermissionIds]);

  const grantPct = useMemo(() => {
    if (permissions.length === 0) return 0;
    return Math.round((draftPermissionIds.size / permissions.length) * 100);
  }, [draftPermissionIds.size, permissions.length]);

  function handleDiscard() {
    if (!role) return;
    setName(role.name);
    setDescription(role.description ?? '');
    setIsActive(role.is_active);
    setBadgeColor(role.badge_color ?? '#2563EB');
    setDraftPermissionIds(new Set(savedPermissionIds));
  }

  function togglePermission(permissionId: string) {
    setDraftPermissionIds((prev) => {
      const next = new Set(prev);
      if (next.has(permissionId)) next.delete(permissionId);
      else next.add(permissionId);
      return next;
    });
  }

  function toggleGroup(perms: PermissionResponse[]) {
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
    setDraftPermissionIds(new Set(permissions.map((p) => p.id)));
  }

  function clearAllPermissions() {
    setDraftPermissionIds(new Set());
  }

  function expandAllGroups() {
    const next: Record<string, boolean> = {};
    for (const [resource] of groupedPermissions) {
      next[resource] = true;
    }
    setExpandedGroups(next);
  }

  function collapseAllGroups() {
    setExpandedGroups({});
  }

  function toggleAccordion(resource: string) {
    setExpandedGroups((prev) => ({ ...prev, [resource]: !prev[resource] }));
  }

  async function handleSaveAll(e: FormEvent) {
    e.preventDefault();
    if (!role || !name.trim()) return;

    setSaving(true);
    setError(null);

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

      const toAdd = [...draftPermissionIds].filter(
        (id) => !savedPermissionIds.has(id)
      );
      const toRemove = [...savedPermissionIds].filter(
        (id) => !draftPermissionIds.has(id)
      );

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
      toast.success('Role updated', `${refreshed.name} permissions saved.`);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to save role changes.';
      setError(message);
      toast.error('Save failed', message);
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
      toast.success('Role deleted', `${role.name} has been removed.`);
      router.push('/setting/roles-permissions');
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to delete role.';
      setError(message);
      toast.error('Delete failed', message);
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
      toast.success('Permission created', created.code);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to create permission.';
      setError(message);
      toast.error('Create failed', message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="w-full space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.06]" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.06]" />
      </div>
    );
  }

  if (!role) {
    return (
      <div className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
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
    <form onSubmit={handleSaveAll} className="w-full space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/setting/roles-permissions"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Roles &amp; Permissions
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {name || role.name}
          </span>
          {hasChanges && (
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Unsaved changes
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/setting/roles-permissions"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            Back
          </Link>
          {hasChanges && (
            <button
              type="button"
              onClick={handleDiscard}
              disabled={saving}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
            >
              Discard
            </button>
          )}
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

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* 2-Column Modern Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Role Profile */}
        <div className="space-y-5 lg:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            {/* Tinted Banner */}
            <div
              className="h-16 w-full opacity-20"
              style={{
                background: `linear-gradient(135deg, ${badgeColor}, transparent)`,
              }}
            />

            <div className="-mt-8 px-6 pb-6">
              <div className="flex items-end justify-between gap-3">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-4 border-white shadow-md transition-colors dark:border-[#111C35]"
                  style={{ backgroundColor: badgeColor }}
                >
                  <svg
                    width="24"
                    height="24"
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

                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300">
                  {role.is_system ? 'System Role' : 'Custom Role'}
                </span>
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Role Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Role name"
                  aria-label="Role name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-base font-bold text-slate-900 outline-none focus:border-primary focus:bg-white dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                />
              </div>

              {/* Coverage Bar */}
              <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-[#080F1F]/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Permission Coverage
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                    {draftPermissionIds.size} / {permissions.length} ({grantPct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${grantPct}%`,
                      backgroundColor: badgeColor,
                    }}
                  />
                </div>
              </div>

              {/* Description */}
              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="What this role is for…"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-primary focus:bg-white dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                />
              </div>

              {/* Active Switch */}
              <div
                onClick={() => setIsActive((prev) => !prev)}
                className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-[#080F1F]/60"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {isActive ? 'Active Role' : 'Inactive Role'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isActive ? 'Assignable to user accounts' : 'Disabled for assignment'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  aria-label="Toggle active role"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsActive((prev) => !prev);
                  }}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    isActive
                      ? 'bg-primary dark:bg-[#06B6D4]'
                      : 'bg-slate-300 dark:bg-white/[0.15]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      isActive ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Badge Color Swatches */}
              <div className="mt-4">
                <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Badge Color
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
                        className={`h-6 w-6 rounded-lg transition-all ${
                          selected
                            ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-[#22D3EE] dark:ring-offset-[#111C35]'
                            : 'opacity-75 hover:scale-105 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Timestamps */}
              <div className="mt-5 space-y-1 border-t border-slate-100 pt-4 text-[11px] text-slate-400 dark:border-white/[0.08]">
                <div className="flex justify-between">
                  <span>Created</span>
                  <time
                    dateTime={role.created_at}
                    className="tabular-nums text-slate-600 dark:text-slate-300"
                  >
                    {formatTimestamp(role.created_at)}
                  </time>
                </div>
                <div className="flex justify-between">
                  <span>Updated</span>
                  <time
                    dateTime={role.updated_at}
                    className="tabular-nums text-slate-600 dark:text-slate-300"
                  >
                    {formatTimestamp(role.updated_at)}
                  </time>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Permissions Matrix */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Permissions Matrix
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Control module-level access for this role.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={expandAllGroups}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                >
                  Expand all
                </button>
                <button
                  type="button"
                  onClick={collapseAllGroups}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                >
                  Collapse all
                </button>
                <button
                  type="button"
                  onClick={selectAllPermissions}
                  className="rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5 font-semibold text-primary transition hover:bg-primary/10 dark:border-[#22D3EE]/30 dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={clearAllPermissions}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-500 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/[0.05]"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setShowPermForm((v) => !v)}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white transition hover:bg-slate-800 dark:bg-[#22D3EE]/20 dark:text-[#22D3EE] dark:hover:bg-[#22D3EE]/30"
                >
                  {showPermForm ? 'Close' : '+ New Permission'}
                </button>
              </div>
            </div>

            {/* Search & Filter Toolbar */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search permissions by code, resource, or description..."
                className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              />

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-white/[0.08] dark:bg-[#080F1F]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'granted', label: 'Granted' },
                    { id: 'unassigned', label: 'Unassigned' },
                  ] as const
                ).map((tab) => {
                  const active = filterMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-[#111C35] dark:text-[#22D3EE]'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {showPermForm && (
              <div className="mt-4 grid gap-2.5 rounded-xl border border-primary/25 bg-slate-50 p-3.5 sm:grid-cols-4 dark:border-[#22D3EE]/25 dark:bg-[#080F1F]">
                <input
                  type="text"
                  value={permResource}
                  onChange={(e) => setPermResource(e.target.value)}
                  placeholder="Resource (e.g. product)"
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

            {/* Accordion Groups */}
            <div className="mt-5 space-y-2.5">
              {groupedPermissions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400 dark:border-white/10">
                  No permissions match your current search or filter.
                </div>
              ) : (
                groupedPermissions.map(([resource, perms]) => {
                  const selectedCount = perms.filter((p) =>
                    draftPermissionIds.has(p.id)
                  ).length;
                  const allSelected =
                    selectedCount === perms.length && perms.length > 0;
                  const partialSelected =
                    selectedCount > 0 && selectedCount < perms.length;
                  const isExpanded =
                    Boolean(expandedGroups[resource]) ||
                    Boolean(searchQuery.trim());

                  return (
                    <div
                      key={resource}
                      className="overflow-hidden rounded-xl border border-slate-200/80 transition dark:border-white/[0.08]"
                    >
                      <div
                        onClick={() => toggleAccordion(resource)}
                        className="flex cursor-pointer select-none items-center gap-3 bg-slate-50/80 px-4 py-3 transition hover:bg-slate-100/80 dark:bg-[#080F1F]/70 dark:hover:bg-[#080F1F]"
                      >
                        <button
                          type="button"
                          aria-label={`Toggle all ${resource} permissions`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleGroup(perms);
                          }}
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            allSelected || partialSelected
                              ? 'border-primary bg-primary text-white'
                              : 'border-slate-300 bg-white dark:border-white/20 dark:bg-[#111C35]'
                          }`}
                        >
                          {allSelected ? (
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
                          ) : partialSelected ? (
                            <span className="h-0.5 w-2 rounded-full bg-white" />
                          ) : null}
                        </button>

                        <span className="flex-1 text-sm font-semibold capitalize text-slate-800 dark:text-[#F1F5F9]">
                          {resource.replace(/_/g, ' ')}
                        </span>

                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            allSelected
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : partialSelected
                                ? 'bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                                : 'bg-slate-200/70 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                          }`}
                        >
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
                        <div className="grid gap-2.5 border-t border-slate-100 bg-white p-3.5 sm:grid-cols-2 dark:border-white/[0.06] dark:bg-[#111C35]">
                          {perms.map((perm) => {
                            const checked = draftPermissionIds.has(perm.id);
                            const actionKey = (perm.action ?? '').toLowerCase();
                            const badgeStyle =
                              ACTION_BADGE_STYLE[actionKey] ??
                              'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/10';
                            return (
                              <label
                                key={perm.id}
                                className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition ${
                                  checked
                                    ? 'border-primary/40 bg-primary/[0.04] dark:border-[#22D3EE]/35 dark:bg-[#080F1F]'
                                    : 'border-slate-200/70 hover:border-slate-300 dark:border-white/[0.06] dark:hover:border-white/15'
                                }`}
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePermission(perm.id)}
                                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-primary focus:ring-primary"
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                                      {perm.code}
                                    </p>
                                    {perm.description && (
                                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                        {perm.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {perm.action && (
                                  <span
                                    className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyle}`}
                                  >
                                    {perm.action}
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

export default function RoleDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading role details...
        </div>
      }
    >
      <RoleDetailContent />
    </Suspense>
  );
}
