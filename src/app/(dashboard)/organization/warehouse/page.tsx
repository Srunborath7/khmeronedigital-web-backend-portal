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
  branchApi,
  companyApi,
  warehouseApi,
  type BranchResponse,
  type CompanyResponse,
  type WarehouseCreateRequest,
  type WarehouseResponse,
  type WarehouseType,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const TYPE_OPTIONS: { value: WarehouseType; label: string }[] = [
  { value: 'main', label: 'Main' },
  { value: 'branch', label: 'Branch' },
  { value: 'transit', label: 'Transit' },
  { value: 'cold_storage', label: 'Cold Storage' },
  { value: 'virtual', label: 'Virtual' },
];

const TYPE_BADGE: Record<WarehouseType, string> = {
  main: 'bg-primary/10 text-primary border border-primary/20 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE] dark:border-[#22D3EE]/30',
  branch: 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  transit: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  cold_storage: 'bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30',
  virtual: 'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

const SORT_LABELS = {
  default: 'Default',
  name_asc: 'Name (A–Z)',
  code_asc: 'Code (A–Z)',
} as const;

export default function OrganizationWarehousePage() {
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilters, setTypeFilters] = useState<WarehouseType[]>([]);
  const [branchFilters, setBranchFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'name' | 'code' | 'branch' | 'manager' | 'address'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'type' | 'branch' | 'status'>('none');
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
    'warehouse',
    'type',
    'branch',
    'manager',
    'contact',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<WarehouseResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [warehouseType, setWarehouseType] = useState<WarehouseType>('main');
  const [branchId, setBranchId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    phone?: string;
    email?: string;
  }>({});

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
    const [whRes, branchRes, compRes, empRes] = await Promise.all([
      warehouseApi.list({ limit: 200 }),
      branchApi.list({ limit: 100, is_active: true }).catch(() => ({ data: [] })),
      companyApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      warehouses: whRes.data ?? [],
      branches: branchRes.data ?? [],
      companies: compRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchData();
      setWarehouses(data.warehouses);
      setBranches(data.branches);
      setCompanies(data.companies);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load warehouses.'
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
        setWarehouses(data.warehouses);
        setBranches(data.branches);
        setCompanies(data.companies);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load warehouses.'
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

  const branchMap = useMemo(() => {
    const map = new Map<string, BranchResponse>();
    for (const b of branches) map.set(b.id, b);
    return map;
  }, [branches]);

  const stats = useMemo(() => {
    let active = 0;
    let mainOrBranch = 0;
    for (const wh of warehouses) {
      if (wh.is_active) active += 1;
      if (wh.warehouse_type === 'main' || wh.warehouse_type === 'branch') {
        mainOrBranch += 1;
      }
    }
    return {
      total: warehouses.length,
      active,
      mainOrBranch,
      specialized: warehouses.length - mainOrBranch,
    };
  }, [warehouses]);

  const getManagerName = useCallback(
    (wh: WarehouseResponse) => {
      if (!wh.manager_id) return '';
      const emp = employeeMap.get(wh.manager_id);
      return emp ? `${emp.first_name} ${emp.last_name}` : wh.manager_id.slice(0, 8);
    },
    [employeeMap]
  );

  const getBranchName = useCallback(
    (wh: WarehouseResponse) => {
      if (!wh.branch_id) return '';
      return branchMap.get(wh.branch_id)?.name ?? wh.branch_id.slice(0, 8);
    },
    [branchMap]
  );

  const filteredWarehouses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = warehouses.filter((wh) => {
      if (typeFilters.length > 0 && !typeFilters.includes(wh.warehouse_type)) {
        return false;
      }
      if (branchFilters.length > 0) {
        if (!wh.branch_id || !branchFilters.includes(wh.branch_id)) return false;
      }
      if (statusFilters.length > 0) {
        const matchesStatus = statusFilters.some((st) =>
          st === 'active' ? wh.is_active : !wh.is_active
        );
        if (!matchesStatus) return false;
      }
      const bName = getBranchName(wh).toLowerCase();
      const mName = getManagerName(wh).toLowerCase();
      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'name' && !wh.name.toLowerCase().includes(tv)) return false;
        if (tok.field === 'code' && !wh.code.toLowerCase().includes(tv)) return false;
        if (tok.field === 'branch' && !bName.includes(tv)) return false;
        if (tok.field === 'manager' && !mName.includes(tv)) return false;
        if (tok.field === 'address' && !(wh.address ?? '').toLowerCase().includes(tv)) return false;
        if (
          tok.field === 'all' &&
          !(
            wh.name.toLowerCase().includes(tv) ||
            wh.code.toLowerCase().includes(tv) ||
            bName.includes(tv) ||
            mName.includes(tv) ||
            (wh.address ?? '').toLowerCase().includes(tv) ||
            (wh.email ?? '').toLowerCase().includes(tv) ||
            (wh.description ?? '').toLowerCase().includes(tv)
          )
        ) {
          return false;
        }
      }
      if (q) {
        const matchQ =
          wh.name.toLowerCase().includes(q) ||
          wh.code.toLowerCase().includes(q) ||
          bName.includes(q) ||
          mName.includes(q) ||
          (wh.address ?? '').toLowerCase().includes(q) ||
          (wh.email ?? '').toLowerCase().includes(q) ||
          (wh.description ?? '').toLowerCase().includes(q);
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
    warehouses,
    search,
    typeFilters,
    branchFilters,
    statusFilters,
    searchTokens,
    sortBy,
    getBranchName,
    getManagerName,
  ]);

  const groupedWarehouses = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filteredWarehouses }];
    }
    const groups = new Map<string, { label: string; items: WarehouseResponse[] }>();
    for (const wh of filteredWarehouses) {
      let key = 'other';
      let label = 'Other';
      if (groupBy === 'type') {
        key = wh.warehouse_type;
        label =
          TYPE_OPTIONS.find((t) => t.value === wh.warehouse_type)?.label ??
          wh.warehouse_type.replace('_', ' ');
      } else if (groupBy === 'branch') {
        key = wh.branch_id || 'unassigned';
        label = wh.branch_id
          ? (branchMap.get(wh.branch_id)?.name ?? 'Unknown Branch')
          : 'No Branch';
      } else if (groupBy === 'status') {
        key = wh.is_active ? 'active' : 'inactive';
        label = wh.is_active ? 'Active' : 'Inactive';
      }
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(wh);
      } else {
        groups.set(key, { label, items: [wh] });
      }
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      items: val.items,
    }));
  }, [filteredWarehouses, groupBy, branchMap]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const tf of typeFilters) {
      list.push({
        id: `type-${tf}`,
        category: 'Type',
        label: TYPE_OPTIONS.find((o) => o.value === tf)?.label ?? tf,
        group: 'filter',
        onRemove: () => setTypeFilters((prev) => prev.filter((x) => x !== tf)),
      });
    }
    for (const bid of branchFilters) {
      list.push({
        id: `branch-${bid}`,
        category: 'Branch',
        label: branchMap.get(bid)?.name ?? bid,
        group: 'filter',
        onRemove: () => setBranchFilters((prev) => prev.filter((x) => x !== bid)),
      });
    }
    for (const st of statusFilters) {
      list.push({
        id: `status-${st}`,
        category: 'Status',
        label: st === 'active' ? 'Active' : 'Inactive',
        group: 'filter',
        onRemove: () => setStatusFilters((prev) => prev.filter((x) => x !== st)),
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
        label:
          groupBy === 'type'
            ? 'Warehouse Type'
            : groupBy === 'branch'
              ? 'Branch'
              : 'Status',
        group: 'groupby',
        onRemove: () => {
          setGroupBy('none');
          setCollapsedGroups([]);
        },
      });
    }
    return list;
  }, [typeFilters, branchFilters, branchMap, statusFilters, searchTokens, groupBy]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Warehouse Type',
        options: TYPE_OPTIONS.map((opt) => ({
          id: opt.value,
          label: opt.label,
          active: typeFilters.includes(opt.value),
          onToggle: () =>
            setTypeFilters((prev) =>
              prev.includes(opt.value)
                ? prev.filter((x) => x !== opt.value)
                : [...prev, opt.value]
            ),
        })),
      },
      ...(branches.length > 0
        ? [
            {
              title: 'Branch',
              options: branches.map((b) => ({
                id: b.id,
                label: b.name,
                active: branchFilters.includes(b.id),
                onToggle: () =>
                  setBranchFilters((prev) =>
                    prev.includes(b.id)
                      ? prev.filter((x) => x !== b.id)
                      : [...prev, b.id]
                  ),
              })),
            },
          ]
        : []),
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
    ],
    [typeFilters, branches, branchFilters, statusFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'name' | 'code' | 'branch' | 'manager' | 'address') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'name', label: 'Warehouse Name', onSelect: () => addToken('name') },
      { key: 'code', label: 'Code', onSelect: () => addToken('code') },
      { key: 'branch', label: 'Branch', onSelect: () => addToken('branch') },
      { key: 'manager', label: 'Manager', onSelect: () => addToken('manager') },
      { key: 'address', label: 'Address', onSelect: () => addToken('address') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setTypeFilters([]);
    setBranchFilters([]);
    setStatusFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const allSelected =
    filteredWarehouses.length > 0 &&
    filteredWarehouses.every((wh) => selectedIds.includes(wh.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredWarehouses.map((wh) => wh.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setWarehouses((prev) => {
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
    setWarehouseType('main');
    setBranchId('');
    setCompanyId(companies[0]?.id ?? '');
    setManagerId('');
    setPhone('');
    setEmail('');
    setAddress('');
    setDescription('');
    setIsActive(true);
    setFieldErrors({});
    setShowForm(true);
  }

  function openEdit(wh: WarehouseResponse) {
    setEditing(wh);
    setName(wh.name);
    setWarehouseType(wh.warehouse_type);
    setBranchId(wh.branch_id ?? '');
    setCompanyId(wh.company_id ?? '');
    setManagerId(wh.manager_id ?? '');
    setPhone(wh.phone ?? '');
    setEmail(wh.email ?? '');
    setAddress(wh.address ?? '');
    setDescription(wh.description ?? '');
    setIsActive(wh.is_active);
    setFieldErrors({});
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (name.trim().length < 2) {
      errs.name = 'Minimum 2 characters';
    }
    if (phone.trim() && !/^\+?[1-9]\d{6,14}$/.test(phone.trim())) {
      errs.phone = 'Invalid phone format';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Invalid email address';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    const payload: WarehouseCreateRequest = {
      name: name.trim(),
      warehouse_type: warehouseType,
      branch_id: branchId || null,
      company_id: companyId || null,
      manager_id: managerId || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      description: description.trim() || null,
      is_active: isActive,
    };

    try {
      if (editing) {
        await warehouseApi.update(editing.id, payload);
        toast.success('Warehouse updated', payload.name);
      } else {
        await warehouseApi.create(payload);
        toast.success('Warehouse created', payload.name);
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save warehouse.'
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
        selectedIds.map((id) => warehouseApi.update(id, { is_active: nextActive }))
      );
      toast.success(
        nextActive ? 'Warehouses activated' : 'Warehouses deactivated',
        `${selectedIds.length} warehouse${selectedIds.length > 1 ? 's' : ''} updated.`
      );
      await reload();
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update warehouses.'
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
        selectedIds.map((id) => warehouseApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Warehouses deleted',
          `${succeeded} warehouse${succeeded > 1 ? 's' : ''} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} warehouse${failed > 1 ? 's' : ''} could not be deleted.`
        );
      }
      await reload();
    } finally {
      setActing(false);
    }
  }

  function handleExportCsv() {
    if (filteredWarehouses.length === 0) return;
    const headers = ['Code', 'Name', 'Type', 'Branch', 'Manager', 'Phone', 'Email', 'Address', 'Status'];
    const rows = filteredWarehouses.map((wh) => [
      wh.code,
      wh.name,
      wh.warehouse_type.replace('_', ' '),
      getBranchName(wh),
      getManagerName(wh),
      wh.phone ?? '',
      wh.email ?? '',
      wh.address ?? '',
      wh.is_active ? 'Active' : 'Inactive',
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
    a.download = 'warehouses.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleColCount =
    1 +
    ['warehouse', 'type', 'branch', 'manager', 'contact', 'status'].filter((k) =>
      showCol(k)
    ).length;

  function renderWarehouseRow(wh: WarehouseResponse) {
    const isSelected = selectedIds.includes(wh.id);
    const isDragged = draggedId === wh.id;
    const isDragOver = dragOverId === wh.id && draggedId !== wh.id;
    const bName = getBranchName(wh);
    const mName = getManagerName(wh);

    return (
      <tr
        key={wh.id}
        draggable
        onDragStart={() => setDraggedId(wh.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== wh.id) setDragOverId(wh.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, wh.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => openEdit(wh)}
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
              aria-label={`Select warehouse ${wh.name}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(wh.id)}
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
        {showCol('warehouse') && (
          <td className="px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                {wh.code}
              </span>
              <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                {wh.name}
              </span>
            </div>
            {(wh.address || wh.description) && (
              <div className="mt-0.5 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                {wh.address || wh.description}
              </div>
            )}
          </td>
        )}
        {showCol('type') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                TYPE_BADGE[wh.warehouse_type]
              }`}
            >
              {wh.warehouse_type.replace('_', ' ')}
            </span>
          </td>
        )}
        {showCol('branch') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {bName || '—'}
          </td>
        )}
        {showCol('manager') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {mName || '—'}
          </td>
        )}
        {showCol('contact') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            <div>{wh.phone ?? '—'}</div>
            {wh.email && (
              <div className="text-[11px] text-slate-400">{wh.email}</div>
            )}
          </td>
        )}
        {showCol('status') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                wh.is_active
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
              }`}
            >
              {wh.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
        )}
      </tr>
    );
  }

  function renderWarehouseCard(wh: WarehouseResponse) {
    const isSelected = selectedIds.includes(wh.id);
    const isDragged = draggedId === wh.id;
    const isDragOver = dragOverId === wh.id && draggedId !== wh.id;
    const bName = getBranchName(wh);
    const mName = getManagerName(wh);

    return (
      <div
        key={wh.id}
        draggable
        onDragStart={() => setDraggedId(wh.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== wh.id) setDragOverId(wh.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, wh.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => openEdit(wh)}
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
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                {wh.code}
              </span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                  TYPE_BADGE[wh.warehouse_type]
                }`}
              >
                {wh.warehouse_type.replace('_', ' ')}
              </span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  wh.is_active
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                }`}
              >
                {wh.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <h3 className="mt-2 truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {wh.name}
            </h3>
            {(wh.address || wh.description) && (
              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                {wh.address || wh.description}
              </p>
            )}
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              aria-label={`Select warehouse ${wh.name}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(wh.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
          <span className="truncate">{bName || 'No branch'}</span>
          <span className="truncate">{mName || 'Unassigned'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Warehouses
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Manage main, branch, transit, cold storage, and virtual warehouses.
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
            + Add Warehouse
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
                        const target = warehouses.find((w) => w.id === selectedIds[0]);
                        if (target) openEdit(target);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Edit Warehouse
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
                id: 'type',
                label: 'Warehouse Type',
                active: groupBy === 'type',
                onToggle: () => {
                  setGroupBy((g) => (g === 'type' ? 'none' : 'type'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'branch',
                label: 'Branch',
                active: groupBy === 'branch',
                onToggle: () => {
                  setGroupBy((g) => (g === 'branch' ? 'none' : 'branch'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'status',
                label: 'Status',
                active: groupBy === 'status',
                onToggle: () => {
                  setGroupBy((g) => (g === 'status' ? 'none' : 'status'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by code, name, branch, manager, or address..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredWarehouses.length === 0}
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Warehouses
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
            Main &amp; Branch
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {stats.mainOrBranch}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Transit / Cold / Virtual
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
            {stats.specialized}
          </p>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          Loading warehouses...
        </div>
      ) : filteredWarehouses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          No warehouses found. Click &quot;+ Add Warehouse&quot; to create one.
        </div>
      ) : (
        <>
          {viewMode === 'list' && (
            <div className="hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                  <th className="w-16 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label="Select all warehouses"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                      <ColumnVisibilityMenu
                        columns={[
                          { key: 'warehouse', label: 'Warehouse' },
                          { key: 'type', label: 'Type' },
                          { key: 'branch', label: 'Branch' },
                          { key: 'manager', label: 'Manager' },
                          { key: 'contact', label: 'Contact' },
                          { key: 'status', label: 'Status' },
                        ]}
                        visibleKeys={visibleCols}
                        onChange={setVisibleCols}
                      />
                    </div>
                  </th>
                  {showCol('warehouse') && <th className="px-5 py-3.5">Warehouse</th>}
                  {showCol('type') && <th className="px-5 py-3.5">Type</th>}
                  {showCol('branch') && <th className="px-5 py-3.5">Branch</th>}
                  {showCol('manager') && <th className="px-5 py-3.5">Manager</th>}
                  {showCol('contact') && <th className="px-5 py-3.5">Contact</th>}
                  {showCol('status') && <th className="px-5 py-3.5">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {groupBy === 'none'
                  ? filteredWarehouses.map((wh) => renderWarehouseRow(wh))
                  : groupedWarehouses.map((group) => {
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
                            group.items.map((wh) => renderWarehouseRow(wh))}
                        </Fragment>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
          )}
          <div className={viewMode === 'kanban' ? 'space-y-6' : 'space-y-6 lg:hidden'}>
            {groupedWarehouses.map((group) => (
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
                {group.items.map((wh) => renderWarehouseCard(wh))}
              </div>
            </div>
          ))}
          </div>
        </>
      )}

      {/* Create / Edit Warehouse Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {editing ? `Edit Warehouse (${editing.code})` : 'Add Warehouse'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Warehouse code is generated automatically when created.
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
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Warehouse'}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.name
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Warehouse Name *
                  {fieldErrors.name && (
                    <span className="ml-1.5 font-normal">({fieldErrors.name})</span>
                  )}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((p) => ({ ...p, name: undefined }));
                    }
                  }}
                  placeholder="e.g. Phnom Penh Main Warehouse"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Warehouse Type *
                </label>
                <Select
                  ariaLabel="Warehouse Type"
                  value={warehouseType}
                  onChange={(val) => setWarehouseType(val as WarehouseType)}
                  options={TYPE_OPTIONS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Branch
                </label>
                <Select
                  ariaLabel="Branch"
                  value={branchId}
                  onChange={setBranchId}
                  placeholder="Select branch (optional)"
                  options={[
                    { value: '', label: 'None' },
                    ...branches.map((b) => ({
                      value: b.id,
                      label: `${b.code} — ${b.name}`,
                    })),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Company
                </label>
                <Select
                  ariaLabel="Company"
                  value={companyId}
                  onChange={setCompanyId}
                  placeholder="Select company (optional)"
                  options={[
                    { value: '', label: 'None' },
                    ...companies.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Warehouse Manager
                </label>
                <Select
                  ariaLabel="Warehouse Manager"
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
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.phone
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Phone
                  {fieldErrors.phone && (
                    <span className="ml-1.5 font-normal">({fieldErrors.phone})</span>
                  )}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (fieldErrors.phone) {
                      setFieldErrors((p) => ({ ...p, phone: undefined }));
                    }
                  }}
                  placeholder="+85512345678"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.email
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Email
                  {fieldErrors.email && (
                    <span className="ml-1.5 font-normal">({fieldErrors.email})</span>
                  )}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((p) => ({ ...p, email: undefined }));
                    }
                  }}
                  placeholder="warehouse@company.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Sangkat, Khan, City..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes about this warehouse..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active warehouse
                </label>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
