'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import {
  branchApi,
  companyApi,
  departmentApi,
  warehouseApi,
  type BranchResponse,
  type CompanyResponse,
  type DepartmentResponse,
  type WarehouseResponse,
} from '@/services/organization';
import { ApiError } from '@/types/api.types';

type ChartScope = 'departments' | 'branches';

function initials(first?: string | null, last?: string | null, fallback = 'CO'): string {
  const f = (first ?? '').trim().charAt(0);
  const l = (last ?? '').trim().charAt(0);
  const combined = `${f}${l}`.toUpperCase();
  return combined || fallback.slice(0, 2).toUpperCase();
}

export default function OrganizationChartPage() {
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [scope, setScope] = useState<ChartScope>('departments');
  const [search, setSearch] = useState('');
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [managerFilters, setManagerFilters] = useState<('assigned' | 'unassigned')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'person' | 'department' | 'branch' | 'position'; value: string }[]
  >([]);
  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [compRes, brRes, deptRes, whRes, empRes] = await Promise.all([
        companyApi.list({ limit: 50 }).catch(() => ({ data: [] })),
        branchApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        departmentApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        warehouseApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        employeeApi.list({ limit: 500 }).catch(() => ({ data: [] })),
      ]);
      setCompanies(compRes.data ?? []);
      setBranches(brRes.data ?? []);
      setDepartments(deptRes.data ?? []);
      setWarehouses(whRes.data ?? []);
      setEmployees(empRes.data ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load organization chart.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const primaryCompany = companies[0] ?? null;

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  // Detect CEO / top executive if any employee has a CEO/Managing Director position, else fallback to company info
  const ceoEmployee = useMemo(() => {
    return (
      employees.find((e) =>
        /\b(ceo|chief executive|founder|managing director|president)\b/i.test(
          e.position ?? ''
        )
      ) ?? null
    );
  }, [employees]);

  const q = search.trim().toLowerCase();

  const departmentNodes = useMemo(() => {
    return departments
      .map((dept) => {
        const manager = dept.manager_id
          ? employeeMap.get(dept.manager_id) ?? null
          : null;
        const members = employees.filter(
          (e) =>
            e.department_id === dept.id &&
            e.id !== manager?.id &&
            e.id !== ceoEmployee?.id
        );

        if (statusFilters.length > 0) {
          const matchesStatus = statusFilters.some((st) =>
            st === 'active' ? dept.is_active : !dept.is_active
          );
          if (!matchesStatus) return null;
        }
        if (managerFilters.length > 0) {
          const hasMgr = Boolean(dept.manager_id);
          const matchesMgr = managerFilters.some((mf) =>
            mf === 'assigned' ? hasMgr : !hasMgr
          );
          if (!matchesMgr) return null;
        }

        const deptText = `${dept.name} ${dept.code}`.toLowerCase();
        const mgrText = manager
          ? `${manager.first_name} ${manager.last_name} ${manager.position ?? ''} ${manager.employee_code}`.toLowerCase()
          : '';

        const matchMember = (m: EmployeeResponse, term: string, field?: string) => {
          const full = `${m.first_name} ${m.last_name} ${m.employee_code}`.toLowerCase();
          const pos = (m.position ?? '').toLowerCase();
          if (field === 'position') return pos.includes(term);
          if (field === 'person') return full.includes(term);
          return full.includes(term) || pos.includes(term);
        };

        for (const tok of searchTokens) {
          const tv = tok.value.toLowerCase();
          if (tok.field === 'department' && !deptText.includes(tv)) return null;
          if (tok.field === 'person') {
            const ok = mgrText.includes(tv) || members.some((m) => matchMember(m, tv, 'person'));
            if (!ok) return null;
          }
          if (tok.field === 'position') {
            const ok =
              (manager?.position ?? '').toLowerCase().includes(tv) ||
              members.some((m) => matchMember(m, tv, 'position'));
            if (!ok) return null;
          }
        }

        const matchesQuery =
          !q ||
          deptText.includes(q) ||
          mgrText.includes(q) ||
          members.some((m) => matchMember(m, q));

        if (!matchesQuery) return null;

        const personOrPosTokens = searchTokens.filter(
          (t) => t.field === 'person' || t.field === 'position'
        );
        const visibleMembers =
          q || personOrPosTokens.length > 0
            ? members.filter((m) => {
                const matchesQ = !q || deptText.includes(q) || matchMember(m, q);
                const matchesTok = personOrPosTokens.every((tok) =>
                  matchMember(m, tok.value.toLowerCase(), tok.field)
                );
                return matchesQ && matchesTok;
              })
            : members;

        return {
          dept,
          manager,
          members: visibleMembers,
          totalMembers: members.length,
        };
      })
      .filter((n): n is NonNullable<typeof n> => n !== null);
  }, [
    departments,
    employees,
    employeeMap,
    ceoEmployee,
    q,
    statusFilters,
    managerFilters,
    searchTokens,
  ]);

  const unassignedEmployees = useMemo(() => {
    if (statusFilters.length > 0 || managerFilters.includes('assigned')) return [];
    if (searchTokens.some((t) => t.field === 'department' || t.field === 'branch')) {
      return [];
    }
    const list = employees.filter(
      (e) => !e.department_id && e.id !== ceoEmployee?.id
    );
    return list.filter((m) => {
      const full = `${m.first_name} ${m.last_name} ${m.employee_code}`.toLowerCase();
      const pos = (m.position ?? '').toLowerCase();
      const matchesQ = !q || full.includes(q) || pos.includes(q);
      const matchesTokens = searchTokens.every((tok) => {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'person') return full.includes(tv);
        if (tok.field === 'position') return pos.includes(tv);
        return true;
      });
      return matchesQ && matchesTokens;
    });
  }, [employees, ceoEmployee, q, statusFilters, managerFilters, searchTokens]);

  const branchNodes = useMemo(() => {
    return branches
      .map((branch) => {
        if (statusFilters.length > 0) {
          const matchesStatus = statusFilters.some((st) =>
            st === 'active' ? branch.is_active : !branch.is_active
          );
          if (!matchesStatus) return null;
        }
        if (managerFilters.length > 0) {
          const hasMgr = Boolean(branch.owner_name);
          const matchesMgr = managerFilters.some((mf) =>
            mf === 'assigned' ? hasMgr : !hasMgr
          );
          if (!matchesMgr) return null;
        }
        const branchWarehouses = warehouses.filter(
          (w) => w.branch_id === branch.id
        );
        const brText = `${branch.name} ${branch.code} ${branch.owner_name ?? ''}`.toLowerCase();
        for (const tok of searchTokens) {
          const tv = tok.value.toLowerCase();
          if (tok.field === 'branch' && !brText.includes(tv)) return null;
          if (tok.field === 'person' && !(branch.owner_name ?? '').toLowerCase().includes(tv)) {
            return null;
          }
        }
        const matchesQuery =
          !q ||
          brText.includes(q) ||
          branchWarehouses.some((w) => w.name.toLowerCase().includes(q));
        if (!matchesQuery) return null;
        return {
          branch,
          warehouses: branchWarehouses,
        };
      })
      .filter((n): n is NonNullable<typeof n> => n !== null);
  }, [branches, warehouses, q, statusFilters, managerFilters, searchTokens]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const st of statusFilters) {
      list.push({
        id: `status-${st}`,
        category: 'Status',
        label: st === 'active' ? 'Active' : 'Inactive',
        group: 'filter',
        onRemove: () =>
          setStatusFilters((prev) => prev.filter((x) => x !== st)),
      });
    }
    for (const mf of managerFilters) {
      list.push({
        id: `mgr-${mf}`,
        category: 'Manager',
        label: mf === 'assigned' ? 'With Manager' : 'Unassigned',
        group: 'filter',
        onRemove: () =>
          setManagerFilters((prev) => prev.filter((x) => x !== mf)),
      });
    }
    for (const tok of searchTokens) {
      const labelMap = {
        person: 'Person',
        department: 'Department',
        branch: 'Branch',
        position: 'Position',
      };
      list.push({
        id: tok.id,
        category: labelMap[tok.field],
        label: tok.value,
        group: 'search',
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((t) => t.id !== tok.id)),
      });
    }
    return list;
  }, [statusFilters, managerFilters, searchTokens]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Status',
        options: [
          {
            id: 'active',
            label: 'Active',
            active: statusFilters.includes('active'),
            onToggle: () =>
              setStatusFilters((prev) =>
                prev.includes('active')
                  ? prev.filter((x) => x !== 'active')
                  : [...prev, 'active']
              ),
          },
          {
            id: 'inactive',
            label: 'Inactive',
            active: statusFilters.includes('inactive'),
            onToggle: () =>
              setStatusFilters((prev) =>
                prev.includes('inactive')
                  ? prev.filter((x) => x !== 'inactive')
                  : [...prev, 'inactive']
              ),
          },
        ],
      },
      {
        title: 'Manager',
        options: [
          {
            id: 'assigned',
            label: 'With Manager',
            active: managerFilters.includes('assigned'),
            onToggle: () =>
              setManagerFilters((prev) =>
                prev.includes('assigned')
                  ? prev.filter((x) => x !== 'assigned')
                  : [...prev, 'assigned']
              ),
          },
          {
            id: 'unassigned',
            label: 'Unassigned',
            active: managerFilters.includes('unassigned'),
            onToggle: () =>
              setManagerFilters((prev) =>
                prev.includes('unassigned')
                  ? prev.filter((x) => x !== 'unassigned')
                  : [...prev, 'unassigned']
              ),
          },
        ],
      },
    ],
    [statusFilters, managerFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const trimmed = search.trim();
    if (!trimmed) return [];
    const addToken = (field: 'person' | 'department' | 'branch' | 'position') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: trimmed },
      ]);
      setSearch('');
    };
    return [
      { key: 'person', label: 'Person', onSelect: () => addToken('person') },
      { key: 'department', label: 'Department', onSelect: () => addToken('department') },
      { key: 'branch', label: 'Branch', onSelect: () => addToken('branch') },
      { key: 'position', label: 'Position', onSelect: () => addToken('position') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setStatusFilters([]);
    setManagerFilters([]);
    setSearchTokens([]);
  }

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function expandAll() {
    setCollapsedIds([]);
  }

  function collapseAll() {
    if (scope === 'departments') {
      setCollapsedIds([
        ...departments.map((d) => d.id),
        'unassigned',
      ]);
    } else {
      setCollapsedIds(branches.map((b) => b.id));
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Company Organization Chart
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Hierarchy from CEO / Executive leadership down to Managers and Team Members.
        </p>
      </div>

      {/* Top Toolbar (Odoo-style) */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-xs sm:px-5 lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="inline-flex h-9 w-full items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 sm:w-auto dark:border-white/[0.08] dark:bg-[#080F1F]">
          <button
            type="button"
            onClick={() => setScope('departments')}
            className={`h-7 flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition sm:flex-none ${
              scope === 'departments'
                ? 'bg-primary text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            CEO → Managers → Staff
          </button>
          <button
            type="button"
            onClick={() => setScope('branches')}
            className={`h-7 flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition sm:flex-none ${
              scope === 'branches'
                ? 'bg-primary text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Branches → Warehouses
          </button>
        </div>

        <div className="w-full min-w-0 flex-1 lg:max-w-xl">
          <OdooSearchBar
            query={search}
            onQueryChange={setSearch}
            facets={facets}
            filterSections={filterSections}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by person, department, branch, or position..."
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:flex-none dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:flex-none dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200"
          >
            Collapse All
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="mx-auto h-28 w-80 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/[0.06]" />
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/[0.06]"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          {/* LEVEL 1: CEO / COMPANY ROOT */}
          <div className="flex flex-col items-center">
            <div className="w-full max-w-md rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/5 via-white to-cyan-50/40 p-5 shadow-sm dark:border-[#22D3EE]/40 dark:from-[#0D162B] dark:via-[#111C35] dark:to-[#06B6D4]/10">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-white shadow-xs dark:bg-[#06B6D4]">
                  {ceoEmployee
                    ? initials(ceoEmployee.first_name, ceoEmployee.last_name)
                    : initials(primaryCompany?.name, '', 'HQ')}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                      {ceoEmployee ? 'CEO / Executive' : 'Company HQ'}
                    </span>
                    {primaryCompany?.code && (
                      <span className="font-mono text-[10px] text-slate-400">
                        {primaryCompany.code}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
                    {ceoEmployee
                      ? `${ceoEmployee.first_name} ${ceoEmployee.last_name}`
                      : primaryCompany?.name ?? 'KhmerOneDigital'}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {ceoEmployee
                      ? `${ceoEmployee.position || 'Chief Executive Officer'} · ${primaryCompany?.name ?? ''}`
                      : `${departments.length} departments · ${branches.length} branches · ${employees.length} staff`}
                  </div>
                </div>
              </div>
            </div>

            {/* Vertical connector down from CEO */}
            <div className="h-7 w-0.5 bg-slate-200 dark:bg-white/[0.15]" />
          </div>

          {/* LEVEL 2 & 3 */}
          {scope === 'departments' ? (
            <div className="space-y-6">
              {departmentNodes.length === 0 && unassignedEmployees.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-xs text-slate-500 dark:border-white/[0.1] dark:text-slate-400">
                  No matching departments or employees found.
                </div>
              ) : (
                <div className="relative border-t-2 border-slate-200 pt-6 dark:border-white/[0.12]">
                  <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {departmentNodes.map(({ dept, manager, members, totalMembers }) => {
                      const isCollapsed = collapsedIds.includes(dept.id);
                      return (
                        <div key={dept.id} className="relative flex flex-col">
                          {/* Connector stem to top bar */}
                          <div className="mx-auto -mt-6 mb-2 h-4 w-0.5 bg-slate-200 dark:bg-white/[0.12]" />

                          {/* Department + Manager Card */}
                          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-white/[0.1] dark:bg-[#080F1F]/70">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={`/organization/department/${dept.id}`}
                                className="group min-w-0 flex-1"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                                    {dept.code}
                                  </span>
                                  <span
                                    className={`h-2 w-2 rounded-full ${
                                      dept.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                                    }`}
                                  />
                                </div>
                                <h2 className="mt-1 truncate text-sm font-bold text-slate-900 group-hover:text-primary dark:text-[#F1F5F9] dark:group-hover:text-[#22D3EE]">
                                  {dept.name}
                                </h2>
                              </Link>

                              <button
                                type="button"
                                onClick={() => toggleCollapse(dept.id)}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-slate-300"
                              >
                                <span>{totalMembers}</span>
                                <span>{isCollapsed ? '▸' : '▾'}</span>
                              </button>
                            </div>

                            {/* Manager Node */}
                            <div className="mt-3 rounded-xl border border-sky-200/80 bg-white p-3 dark:border-cyan-500/20 dark:bg-[#111C35]">
                              {manager ? (
                                <Link
                                  href={`/employee/${manager.id}`}
                                  className="flex items-center gap-2.5"
                                >
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-xs font-bold text-sky-700 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                                    {initials(manager.first_name, manager.last_name)}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                                        {manager.first_name} {manager.last_name}
                                      </span>
                                      <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                        Manager
                                      </span>
                                    </div>
                                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                      {manager.position || 'Department Manager'} ·{' '}
                                      {manager.employee_code}
                                    </div>
                                  </div>
                                </Link>
                              ) : (
                                <div className="text-xs text-slate-400">
                                  No manager assigned
                                </div>
                              )}
                            </div>

                            {/* Team Members */}
                            {!isCollapsed && members.length > 0 && (
                              <div className="mt-3 space-y-2 border-l-2 border-slate-200 pl-3 dark:border-white/[0.1]">
                                {members.map((member) => (
                                  <Link
                                    key={member.id}
                                    href={`/employee/${member.id}`}
                                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2 transition hover:border-primary/40 dark:border-white/[0.06] dark:bg-[#111C35] dark:hover:border-[#22D3EE]/40"
                                  >
                                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                                      {initials(member.first_name, member.last_name)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                                        {member.first_name} {member.last_name}
                                      </div>
                                      <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                        {member.position || 'Staff'} · {member.employee_code}
                                      </div>
                                    </div>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Unassigned Employees Group */}
                    {unassignedEmployees.length > 0 && (
                      <div className="relative flex flex-col">
                        <div className="mx-auto -mt-6 mb-2 h-4 w-0.5 bg-slate-200 dark:bg-white/[0.12]" />
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-4 dark:border-white/[0.12] dark:bg-[#080F1F]/50">
                          <div className="flex items-center justify-between">
                            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200">
                              No Department ({unassignedEmployees.length})
                            </h2>
                            <button
                              type="button"
                              onClick={() => toggleCollapse('unassigned')}
                              className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-slate-300"
                            >
                              {collapsedIds.includes('unassigned') ? '▸' : '▾'}
                            </button>
                          </div>

                          {!collapsedIds.includes('unassigned') && (
                            <div className="mt-3 space-y-2 border-l-2 border-slate-200 pl-3 dark:border-white/[0.1]">
                              {unassignedEmployees.map((member) => (
                                <Link
                                  key={member.id}
                                  href={`/employee/${member.id}`}
                                  className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2 transition hover:border-primary/40 dark:border-white/[0.06] dark:bg-[#111C35]"
                                >
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                                    {initials(member.first_name, member.last_name)}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                                      {member.first_name} {member.last_name}
                                    </div>
                                    <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                      {member.position || 'Staff'} · {member.employee_code}
                                    </div>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="relative border-t-2 border-slate-200 pt-6 dark:border-white/[0.12]">
              {branchNodes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-xs text-slate-500 dark:border-white/[0.1] dark:text-slate-400">
                  No branches found.
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {branchNodes.map(({ branch, warehouses: brWarehouses }) => {
                    const isCollapsed = collapsedIds.includes(branch.id);
                    return (
                      <div key={branch.id} className="relative flex flex-col">
                        <div className="mx-auto -mt-6 mb-2 h-4 w-0.5 bg-slate-200 dark:bg-white/[0.12]" />
                        <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-white/[0.1] dark:bg-[#080F1F]/70">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/organization/branch/${branch.id}`}
                              className="min-w-0 flex-1"
                            >
                              <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                                {branch.code}
                              </span>
                              <h2 className="mt-1 truncate text-sm font-bold text-slate-900 hover:text-primary dark:text-[#F1F5F9]">
                                {branch.name}
                              </h2>
                            </Link>
                            <button
                              type="button"
                              onClick={() => toggleCollapse(branch.id)}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-slate-300"
                            >
                              <span>{brWarehouses.length}</span>
                              <span>{isCollapsed ? '▸' : '▾'}</span>
                            </button>
                          </div>

                          <div className="mt-3 rounded-xl border border-sky-200/80 bg-white p-3 dark:border-cyan-500/20 dark:bg-[#111C35]">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Branch Manager
                            </div>
                            <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                              {branch.owner_name || 'Unassigned'}
                            </div>
                            {branch.address && (
                              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {branch.address}
                              </div>
                            )}
                          </div>

                          {!isCollapsed && brWarehouses.length > 0 && (
                            <div className="mt-3 space-y-2 border-l-2 border-slate-200 pl-3 dark:border-white/[0.1]">
                              {brWarehouses.map((wh) => (
                                <Link
                                  key={wh.id}
                                  href={`/organization/warehouse/${wh.id}`}
                                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-xs transition hover:border-primary/40 dark:border-white/[0.06] dark:bg-[#111C35]"
                                >
                                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                    {wh.name}
                                  </span>
                                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium capitalize text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                                    {wh.warehouse_type.replace('_', ' ')}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
