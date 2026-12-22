'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import { Select } from '@/components/ui/Select';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import {
  departmentApi,
  type DepartmentCreateRequest,
  type DepartmentResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

const SORT_LABELS = {
  default: 'Default',
  name_asc: 'Name (A–Z)',
  code_asc: 'Code (A–Z)',
} as const;

export default function OrganizationDepartmentPage() {
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [managerFilters, setManagerFilters] = useState<('assigned' | 'unassigned')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'name' | 'code' | 'description' | 'manager'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'status' | 'manager'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('default');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [visibleCols, setVisibleCols] = useState<string[]>([
    'department',
    'manager',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DepartmentResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [managerId, setManagerId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState<string | undefined>(undefined);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
      }
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchData = useCallback(async () => {
    const [deptRes, empRes] = await Promise.all([
      departmentApi.list({ limit: 200 }),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      departments: deptRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchData();
      setDepartments(data.departments);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load departments.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((data) => {
        if (!active) return;
        setDepartments(data.departments);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load departments.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, EmployeeResponse>();
    for (const emp of employees) map.set(emp.id, emp);
    return map;
  }, [employees]);

  const stats = useMemo(() => {
    const active = departments.filter((d) => d.is_active).length;
    const withManager = departments.filter((d) => Boolean(d.manager_id)).length;
    return {
      total: departments.length,
      active,
      withManager,
    };
  }, [departments]);

  const getManagerName = useCallback(
    (d: DepartmentResponse) => {
      if (!d.manager_id) return '';
      const emp = employeeMap.get(d.manager_id);
      return emp ? `${emp.first_name} ${emp.last_name}` : d.manager_id.slice(0, 8);
    },
    [employeeMap]
  );

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = departments.filter((d) => {
      if (statusFilters.length > 0) {
        const matchesStatus = statusFilters.some((st) =>
          st === 'active' ? d.is_active : !d.is_active
        );
        if (!matchesStatus) return false;
      }
      if (managerFilters.length > 0) {
        const hasMgr = Boolean(d.manager_id);
        const matchesMgr = managerFilters.some((mf) =>
          mf === 'assigned' ? hasMgr : !hasMgr
        );
        if (!matchesMgr) return false;
      }
      const mgrName = getManagerName(d).toLowerCase();
      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'name' && !d.name.toLowerCase().includes(tv)) return false;
        if (tok.field === 'code' && !d.code.toLowerCase().includes(tv)) return false;
        if (tok.field === 'description' && !(d.description ?? '').toLowerCase().includes(tv)) return false;
        if (tok.field === 'manager' && !mgrName.includes(tv)) return false;
        if (
          tok.field === 'all' &&
          !(
            d.name.toLowerCase().includes(tv) ||
            d.code.toLowerCase().includes(tv) ||
            (d.description ?? '').toLowerCase().includes(tv) ||
            mgrName.includes(tv)
          )
        ) {
          return false;
        }
      }
      if (q) {
        const matchQ =
          d.name.toLowerCase().includes(q) ||
          d.code.toLowerCase().includes(q) ||
          (d.description ?? '').toLowerCase().includes(q) ||
          mgrName.includes(q);
        if (!matchQ) return false;
      }
      return true;
    });

    if (sortBy === 'name_asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'code_asc') {
      return [...list].sort((a, b) => a.code.localeCompare(b.code));
    }
    return list;
  }, [
    departments,
    search,
    statusFilters,
    managerFilters,
    searchTokens,
    sortBy,
    getManagerName,
  ]);

  const groupedDepartments = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filteredDepartments }];
    }
    const groups = new Map<string, { label: string; items: DepartmentResponse[] }>();
    for (const d of filteredDepartments) {
      let key = 'other';
      let label = 'Other';
      if (groupBy === 'status') {
        key = d.is_active ? 'active' : 'inactive';
        label = d.is_active ? 'Active' : 'Inactive';
      } else if (groupBy === 'manager') {
        key = d.manager_id ? 'assigned' : 'unassigned';
        label = d.manager_id ? 'With Manager' : 'Unassigned';
      }
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(d);
      } else {
        groups.set(key, { label, items: [d] });
      }
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      items: val.items,
    }));
  }, [filteredDepartments, groupBy]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const st of statusFilters) {
      list.push({
        id: `status-${st}`,
        category: 'Status',
        label: st === 'active' ? 'Active' : 'Inactive',
        group: 'filter',
        onRemove: () => setStatusFilters((prev) => prev.filter((x) => x !== st)),
      });
    }
    for (const mf of managerFilters) {
      list.push({
        id: `mgr-${mf}`,
        category: 'Manager',
        label: mf === 'assigned' ? 'Assigned' : 'Unassigned',
        group: 'filter',
        onRemove: () => setManagerFilters((prev) => prev.filter((x) => x !== mf)),
      });
    }
    for (const tok of searchTokens) {
      const fieldLabel =
        tok.field === 'all'
          ? 'Search'
          : tok.field.charAt(0).toUpperCase() + tok.field.slice(1);
      list.push({
        id: tok.id,
        category: fieldLabel,
        label: tok.value,
        group: 'search',
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((x) => x.id !== tok.id)),
      });
    }
    if (groupBy !== 'none') {
      list.push({
        id: 'groupby',
        category: 'Group',
        label: groupBy === 'status' ? 'Status' : 'Manager',
        group: 'groupby',
        onRemove: () => {
          setGroupBy('none');
          setCollapsedGroups([]);
        },
      });
    }
    return list;
  }, [statusFilters, managerFilters, searchTokens, groupBy]);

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
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'name' | 'code' | 'description' | 'manager') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'name', label: 'Department Name', onSelect: () => addToken('name') },
      { key: 'code', label: 'Code', onSelect: () => addToken('code') },
      { key: 'description', label: 'Description', onSelect: () => addToken('description') },
      { key: 'manager', label: 'Manager', onSelect: () => addToken('manager') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setStatusFilters([]);
    setManagerFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const allSelected =
    filteredDepartments.length > 0 &&
    filteredDepartments.every((d) => selectedIds.includes(d.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredDepartments.map((d) => d.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setDepartments((prev) => {
      const fromIndex = prev.findIndex((item) => item.id === fromId);
      const toIndex = prev.findIndex((item) => item.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setManagerId('');
    setIsActive(true);
    setNameError(undefined);
    setShowForm(true);
  }

  function openEdit(dept: DepartmentResponse) {
    setEditing(dept);
    setName(dept.name);
    setDescription(dept.description ?? '');
    setManagerId(dept.manager_id ?? '');
    setIsActive(dept.is_active);
    setNameError(undefined);
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Minimum 2 characters');
      return;
    }

    setSaving(true);
    const payload: DepartmentCreateRequest = {
      name: name.trim(),
      description: description.trim() || null,
      manager_id: managerId || null,
      is_active: isActive,
    };

    try {
      if (editing) {
        await departmentApi.update(editing.id, payload);
        toast.success('Department updated', payload.name);
      } else {
        await departmentApi.create(payload);
        toast.success('Department created', payload.name);
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save department.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      await Promise.all(
        selectedIds.map((id) => departmentApi.update(id, { is_active: nextActive }))
      );
      toast.success(
        nextActive ? 'Departments activated' : 'Departments deactivated',
        `${selectedIds.length} department${selectedIds.length > 1 ? 's' : ''} updated.`
      );
      await reload();
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update departments.'
      );
    } finally {
      setActing(false);
    }
  }

  async function handleDeleteSelected() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => departmentApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Departments deleted',
          `${succeeded} department${succeeded > 1 ? 's' : ''} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} department${failed > 1 ? 's' : ''} could not be deleted.`
        );
      }
      await reload();
    } finally {
      setActing(false);
    }
  }

  function handleExportCsv() {
    if (filteredDepartments.length === 0) return;
    const headers = ['Code', 'Name', 'Description', 'Manager', 'Status'];
    const rows = filteredDepartments.map((d) => [
      d.code,
      d.name,
      d.description ?? '',
      getManagerName(d),
      d.is_active ? 'Active' : 'Inactive',
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'departments.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleColCount =
    1 + ['department', 'manager', 'status'].filter((k) => showCol(k)).length;

  function renderDepartmentRow(d: DepartmentResponse) {
    const isSelected = selectedIds.includes(d.id);
    const isDragged = draggedId === d.id;
    const isDragOver = dragOverId === d.id && draggedId !== d.id;
    const mgrName = getManagerName(d);

    return (
      <tr
        key={d.id}
        draggable
        onDragStart={() => setDraggedId(d.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== d.id) setDragOverId(d.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, d.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => openEdit(d)}
        className={`cursor-pointer transition ${
          isDragged ? 'opacity-50' : ''
        } ${
          isDragOver
            ? 'bg-primary/10 ring-2 ring-inset ring-primary/50 dark:bg-[#22D3EE]/15 dark:ring-[#22D3EE]/50'
            : isSelected
              ? 'bg-primary/5 dark:bg-[#22D3EE]/10'
              : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
        }`}
      >
        <td className="w-16 px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Select department ${d.name}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(d.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <span
              title="Drag to reorder"
              className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="9" cy="6" r="1.5" />
                <circle cx="15" cy="6" r="1.5" />
                <circle cx="9" cy="12" r="1.5" />
                <circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="18" r="1.5" />
                <circle cx="15" cy="18" r="1.5" />
              </svg>
            </span>
          </div>
        </td>
        {showCol('department') && (
          <td className="px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                {d.code}
              </span>
              <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                {d.name}
              </span>
            </div>
            {d.description && (
              <div className="mt-0.5 max-w-md truncate text-xs text-slate-500 dark:text-slate-400">
                {d.description}
              </div>
            )}
          </td>
        )}
        {showCol('manager') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {mgrName || '—'}
          </td>
        )}
        {showCol('status') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                d.is_active
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
              }`}
            >
              {d.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
        )}
      </tr>
    );
  }

  function renderDepartmentCard(d: DepartmentResponse) {
    const isSelected = selectedIds.includes(d.id);
    const isDragged = draggedId === d.id;
    const isDragOver = dragOverId === d.id && draggedId !== d.id;
    const mgrName = getManagerName(d);

    return (
      <div
        key={d.id}
        draggable
        onDragStart={() => setDraggedId(d.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== d.id) setDragOverId(d.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, d.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => openEdit(d)}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-4 shadow-2xs transition hover:shadow-md ${
          isDragged ? 'opacity-50' : ''
        } ${
          isDragOver
            ? 'border-primary ring-2 ring-primary/40 dark:border-[#22D3EE] dark:ring-[#22D3EE]/40'
            : isSelected
              ? 'border-primary bg-primary/5 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10'
              : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-cyan-500/35'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                {d.code}
              </span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  d.is_active
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                }`}
              >
                {d.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <h3 className="mt-2 truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {d.name}
            </h3>
            {d.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                {d.description}
              </p>
            )}
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              aria-label={`Select department ${d.name}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(d.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
          <span>Manager</span>
          <span className="truncate font-medium text-slate-700 dark:text-slate-200">
            {mgrName || 'Unassigned'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Departments
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Organize teams into departments and assign managers.
        </p>
      </div>

      {/* Top Toolbar (Odoo-style) */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: Add + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Department
          </button>

          {selectedIds.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                disabled={acting}
                onClick={() => setActionsOpen((o) => !o)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedIds.length})</span>
                <svg
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    actionsOpen ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {actionsOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
                >
                  {selectedIds.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        const target = departments.find((d) => d.id === selectedIds[0]);
                        if (target) openEdit(target);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Edit Department
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={acting}
                    onClick={() => {
                      setActionsOpen(false);
                      handleBulkStatus(true);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                  >
                    Activate Selected
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={acting}
                    onClick={() => {
                      setActionsOpen(false);
                      handleBulkStatus(false);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                  >
                    Deactivate Selected
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={acting}
                    onClick={() => {
                      setActionsOpen(false);
                      handleDeleteSelected();
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    Delete Selected
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-white/[0.08]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsOpen(false);
                      setSelectedIds([]);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]"
                  >
                    Clear Selection
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Odoo Search Bar */}
        <div className="w-full min-w-[260px] flex-1 lg:max-w-xl">
          <OdooSearchBar
            query={search}
            onQueryChange={setSearch}
            facets={facets}
            filterSections={filterSections}
            groupByOptions={[
              {
                id: 'status',
                label: 'Status',
                active: groupBy === 'status',
                onToggle: () => {
                  setGroupBy((g) => (g === 'status' ? 'none' : 'status'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'manager',
                label: 'Manager Assignment',
                active: groupBy === 'manager',
                onToggle: () => {
                  setGroupBy((g) => (g === 'manager' ? 'none' : 'manager'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by code, name, description, or manager..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredDepartments.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
          >
            <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export</span>
          </button>

          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m3 16 4 4 4-4" />
                <path d="M7 20V4" />
                <path d="m21 8-4-4-4 4" />
                <path d="M17 4v16" />
              </svg>
              <span>Sort: {SORT_LABELS[sortBy]}</span>
            </button>
            {sortOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSortBy(key);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                      sortBy === key
                        ? 'bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{SORT_LABELS[key]}</span>
                    {sortBy === key && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="inline-flex h-9 items-center overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#080F1F]">
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Kanban view"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'kanban'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Departments
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.active}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            With Manager
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {stats.withManager}
          </p>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          Loading departments...
        </div>
      ) : filteredDepartments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          No departments found. Click &quot;+ Add Department&quot; to create one.
        </div>
      ) : (
        <>
          {viewMode === 'list' && (
            <div className="hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                  <th className="w-16 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label="Select all departments"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                      <ColumnVisibilityMenu
                        columns={[
                          { key: 'department', label: 'Department' },
                          { key: 'manager', label: 'Department Manager' },
                          { key: 'status', label: 'Status' },
                        ]}
                        visibleKeys={visibleCols}
                        onChange={setVisibleCols}
                      />
                    </div>
                  </th>
                  {showCol('department') && <th className="px-5 py-3.5">Department</th>}
                  {showCol('manager') && <th className="px-5 py-3.5">Department Manager</th>}
                  {showCol('status') && <th className="px-5 py-3.5">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {groupBy === 'none'
                  ? filteredDepartments.map((d) => renderDepartmentRow(d))
                  : groupedDepartments.map((group) => {
                      const isCollapsed = collapsedGroups.includes(group.key);
                      return (
                        <Fragment key={group.key}>
                          <tr
                            onClick={() => toggleGroupCollapsed(group.key)}
                            className="cursor-pointer bg-slate-50/90 hover:bg-slate-100/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
                          >
                            <td
                              colSpan={visibleColCount}
                              className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400">
                                  {isCollapsed ? '▶' : '▼'}
                                </span>
                                <span>{group.label}</span>
                                <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                  {group.items.length}
                                </span>
                              </div>
                            </td>
                          </tr>
                          {!isCollapsed &&
                            group.items.map((d) => renderDepartmentRow(d))}
                        </Fragment>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
          )}
          <div className={viewMode === 'kanban' ? 'space-y-6' : 'space-y-6 lg:hidden'}>
            {groupedDepartments.map((group) => (
            <div key={group.key} className="space-y-3">
              {groupBy !== 'none' && (
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {group.label}
                  </h2>
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {group.items.length}
                  </span>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((d) => renderDepartmentCard(d))}
              </div>
            </div>
          ))}
          </div>
        </>
      )}

      {/* Create / Edit Department Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {editing ? `Edit Department (${editing.code})` : 'Add Department'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Department code is generated automatically when created.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Department'}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    nameError
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Department Name *
                  {nameError && <span className="ml-1.5 font-normal">({nameError})</span>}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(undefined);
                  }}
                  placeholder="e.g. Engineering"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Department Manager
                </label>
                <Select
                  ariaLabel="Department Manager"
                  value={managerId}
                  onChange={setManagerId}
                  placeholder="Select manager (optional)"
                  options={[
                    { value: '', label: 'Unassigned' },
                    ...employees.map((emp) => ({
                      value: emp.id,
                      label: `${emp.first_name} ${emp.last_name}${emp.employee_code ? ` (${emp.employee_code})` : ''}`,
                    })),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description of department responsibilities..."
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active department
                </label>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
