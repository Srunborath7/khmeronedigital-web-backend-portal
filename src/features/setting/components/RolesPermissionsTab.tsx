'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRolesPermissions } from '../hooks/useRolesPermissions';

export function RolesPermissionsTab() {
  const router = useRouter();
  const {
    roles,
    permissions,
    loading,
    saving,
    error,
    createRole,
    deleteRole,
  } = useRolesPermissions();

  const [search, setSearch] = useState('');
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q)
    );
  }, [roles, search]);

  async function handleCreateRole(e: FormEvent) {
    e.preventDefault();
    if (!roleName.trim()) return;
    const ok = await createRole({
      name: roleName.trim(),
      description: roleDescription.trim() || null,
    });
    if (ok) {
      setRoleName('');
      setRoleDescription('');
      setShowRoleForm(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search roles by name or description..."
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {roles.length} roles · {permissions.length} permissions
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowRoleForm((v) => !v)}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
        >
          {showRoleForm ? 'Cancel' : '+ New Role'}
        </button>
      </div>

      {showRoleForm && (
        <form
          onSubmit={handleCreateRole}
          className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:grid-cols-3 dark:border-cyan-500/15 dark:bg-[#111C35]"
        >
          <input
            type="text"
            required
            value={roleName}
            onChange={(e) => setRoleName(e.target.value)}
            placeholder="Role name (e.g. hr_manager)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <input
            type="text"
            value={roleDescription}
            onChange={(e) => setRoleDescription(e.target.value)}
            placeholder="Description (optional)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? 'Creating...' : 'Create Role'}
          </button>
        </form>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Roles Card Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-cyan-500/15 dark:bg-[#111C35]"
            />
          ))}
        </div>
      ) : filteredRoles.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          No roles found.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRoles.map((role) => (
            <div
              key={role.id}
              onClick={() => router.push(`/setting/roles-permissions/${role.id}`)}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-primary/50 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      role.is_system
                        ? 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                        : 'bg-primary/10 text-primary dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]'
                    }`}
                  >
                    {role.is_system ? 'System' : 'Custom'}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      role.is_active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        role.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {role.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-3.5 flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: role.badge_color ?? '#2563EB' }}
                  />
                  <h3 className="truncate text-base font-semibold text-slate-900 transition group-hover:text-primary dark:text-[#F1F5F9] dark:group-hover:text-[#22D3EE]">
                    {role.name}
                  </h3>
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {role.description || 'No description provided.'}
                </p>
              </div>

              <div
                className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-white/[0.08]"
                onClick={(e) => e.stopPropagation()}
              >
                <Link
                  href={`/setting/roles-permissions/${role.id}`}
                  className="font-semibold text-primary transition hover:underline dark:text-[#22D3EE]"
                >
                  Edit & Permissions →
                </Link>
                {!role.is_system && (
                  <button
                    type="button"
                    onClick={() => deleteRole(role.id)}
                    disabled={saving}
                    className="rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
