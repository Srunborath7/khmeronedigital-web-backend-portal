'use client';

import { useState, type FormEvent } from 'react';
import { useRolesPermissions } from '../hooks/useRolesPermissions';

export function RolesPermissionsTab() {
  const {
    roles,
    groupedPermissions,
    selectedRoleId,
    selectedRoleDetail,
    assignedPermissionIds,
    loading,
    detailLoading,
    saving,
    error,
    selectRole,
    createRole,
    deleteRole,
    createPermission,
    togglePermission,
  } = useRolesPermissions();

  const [showRoleForm, setShowRoleForm] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');

  const [showPermForm, setShowPermForm] = useState(false);
  const [permResource, setPermResource] = useState('');
  const [permAction, setPermAction] = useState('');
  const [permDescription, setPermDescription] = useState('');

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

  async function handleCreatePermission(e: FormEvent) {
    e.preventDefault();
    const resource = permResource.trim().toLowerCase();
    const action = permAction.trim().toLowerCase();
    if (!resource || !action) return;

    const ok = await createPermission({
      code: `${resource}:${action}`,
      resource,
      action,
      description: permDescription.trim() || null,
    });
    if (ok) {
      setPermResource('');
      setPermAction('');
      setPermDescription('');
      setShowPermForm(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Roles List */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Roles
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Select a role to configure permissions
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRoleForm((v) => !v)}
              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              {showRoleForm ? 'Cancel' : '+ New Role'}
            </button>
          </div>

          {showRoleForm && (
            <form
              onSubmit={handleCreateRole}
              className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <input
                type="text"
                required
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="Role name (e.g. hr_manager)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
              <input
                type="text"
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Description (optional)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-indigo-600 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
              >
                {saving ? 'Creating...' : 'Create Role'}
              </button>
            </form>
          )}

          <div className="mt-4 space-y-2">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
                Loading roles...
              </p>
            ) : roles.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
                No roles configured yet.
              </p>
            ) : (
              roles.map((role) => {
                const active = role.id === selectedRoleId;
                return (
                  <div
                    key={role.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                      active
                        ? 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-500/40 dark:bg-indigo-500/10'
                        : 'border-slate-200/70 bg-slate-50/50 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:bg-zinc-950'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectRole(role.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {role.name}
                        </span>
                        {role.is_system && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                            System
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-zinc-400">
                        {role.description || 'No description'}
                      </p>
                    </button>

                    {!role.is_system && (
                      <button
                        type="button"
                        onClick={() => deleteRole(role.id)}
                        disabled={saving}
                        className="rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Permissions Matrix */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-8 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {selectedRoleDetail
                  ? `Permissions for ${selectedRoleDetail.name}`
                  : 'Role Permissions'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Toggle permissions assigned to the selected role ({assignedPermissionIds.size}{' '}
                active)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPermForm((v) => !v)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {showPermForm ? 'Cancel' : '+ New Permission'}
            </button>
          </div>

          {showPermForm && (
            <form
              onSubmit={handleCreatePermission}
              className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <input
                type="text"
                required
                value={permResource}
                onChange={(e) => setPermResource(e.target.value)}
                placeholder="Resource (e.g. users)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={permAction}
                onChange={(e) => setPermAction(e.target.value)}
                placeholder="Action (e.g. read)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
              <input
                type="text"
                value={permDescription}
                onChange={(e) => setPermDescription(e.target.value)}
                placeholder="Description (optional)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
              >
                Add Permission
              </button>
            </form>
          )}

          {detailLoading ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
              Loading permissions...
            </p>
          ) : !selectedRoleId ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
              Select or create a role on the left to manage its permissions.
            </p>
          ) : groupedPermissions.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
              No permissions exist yet. Click &ldquo;+ New Permission&rdquo; to create one.
            </p>
          ) : (
            <div className="mt-5 space-y-5">
              {groupedPermissions.map(([resource, perms]) => (
                <div key={resource} className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    {resource}
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {perms.map((perm) => {
                      const checked = assignedPermissionIds.has(perm.id);
                      return (
                        <label
                          key={perm.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            checked
                              ? 'border-indigo-300 bg-indigo-50/50 dark:border-indigo-500/40 dark:bg-indigo-500/10'
                              : 'border-slate-200/80 bg-slate-50/40 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:bg-zinc-950'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={saving}
                            onChange={() => togglePermission(perm.id)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {perm.code}
                            </p>
                            {perm.description && (
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                                {perm.description}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
