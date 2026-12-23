'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import {
  supplierApi,
  supplierTypeApi,
  type SupplierResponse,
  type SupplierTypeResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const SORT_LABELS = {
  default: 'Default',
  name_asc: 'Name (A–Z)',
  name_desc: 'Name (Z–A)',
  newest: 'Newest',
} as const;

export default function SuppliersListPage() {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [supplierTypes, setSupplierTypes] = useState<SupplierTypeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'name' | 'code' | 'contact' | 'type'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'status' | 'type'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('default');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [visibleCols, setVisibleCols] = useState<string[]>([
    'supplier',
    'type',
    'contact',
    'tax_id',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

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

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [supRes, typeRes] = await Promise.all([
        supplierApi.list({ limit: 200 }),
        supplierTypeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      ]);
      setSuppliers(supRes.data ?? []);
      setSupplierTypes(typeRes.data ?? []);
      setSelectedIds([]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load suppliers.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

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
    for (const tid of typeFilters) {
      const t = supplierTypes.find((x) => x.id === tid);
      list.push({
        id: `type-${tid}`,
        category: 'Supplier Type',
        label: t?.name ?? tid.slice(0, 8),
        group: 'filter',
        onRemove: () =>
          setTypeFilters((prev) => prev.filter((x) => x !== tid)),
      });
    }
    for (const token of searchTokens) {
      const cat =
        token.field === 'name'
          ? 'Name'
          : token.field === 'code'
            ? 'Code'
            : token.field === 'contact'
              ? 'Contact'
              : token.field === 'type'
                ? 'Type'
                : 'Search';
      list.push({
        id: token.id,
        category: cat,
        label: token.value,
        group: 'search',
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((t) => t.id !== token.id)),
      });
    }
    if (groupBy !== 'none') {
      list.push({
        id: `groupby-${groupBy}`,
        category: 'Group By',
        label: groupBy === 'status' ? 'Status' : 'Supplier Type',
        group: 'groupby',
        onRemove: () => setGroupBy('none'),
      });
    }
    return list;
  }, [statusFilters, typeFilters, searchTokens, groupBy, supplierTypes]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Status',
        options: (['active', 'inactive'] as const).map((st) => ({
          id: st,
          label: st === 'active' ? 'Active' : 'Inactive',
          active: statusFilters.includes(st),
          onToggle: () =>
            setStatusFilters((prev) =>
              prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st]
            ),
        })),
      },
      ...(supplierTypes.length > 0
        ? [
            {
              title: 'Supplier Type',
              options: supplierTypes.map((st) => ({
                id: st.id,
                label: st.name,
                active: typeFilters.includes(st.id),
                onToggle: () =>
                  setTypeFilters((prev) =>
                    prev.includes(st.id)
                      ? prev.filter((x) => x !== st.id)
                      : [...prev, st.id]
                  ),
              })),
            },
          ]
        : []),
    ],
    [statusFilters, supplierTypes, typeFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'name' | 'code' | 'contact' | 'type') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      {
        key: 'name',
        label: 'Supplier Name',
        value: q,
        onSelect: () => addToken('name'),
      },
      {
        key: 'code',
        label: 'Code',
        value: q,
        onSelect: () => addToken('code'),
      },
      {
        key: 'contact',
        label: 'Contact / Phone / Email',
        value: q,
        onSelect: () => addToken('contact'),
      },
      {
        key: 'type',
        label: 'Supplier Type',
        value: q,
        onSelect: () => addToken('type'),
      },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setStatusFilters([]);
    setTypeFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = suppliers.filter((s) => {
      if (statusFilters.length > 0) {
        const key = s.is_active ? 'active' : 'inactive';
        if (!statusFilters.includes(key)) return false;
      }
      if (typeFilters.length > 0) {
        if (!s.supplier_type_id || !typeFilters.includes(s.supplier_type_id)) {
          return false;
        }
      }
      const contactStr = [s.contact_name, s.phone, s.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      for (const token of searchTokens) {
        const val = token.value.toLowerCase();
        if (token.field === 'name' && !s.name.toLowerCase().includes(val)) return false;
        if (token.field === 'code' && !(s.code ?? '').toLowerCase().includes(val))
          return false;
        if (token.field === 'contact' && !contactStr.includes(val)) return false;
        if (
          token.field === 'type' &&
          !(s.supplier_type?.name ?? '').toLowerCase().includes(val)
        )
          return false;
        if (
          token.field === 'all' &&
          !s.name.toLowerCase().includes(val) &&
          !(s.code ?? '').toLowerCase().includes(val) &&
          !contactStr.includes(val) &&
          !(s.supplier_type?.name ?? '').toLowerCase().includes(val)
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.code ?? '').toLowerCase().includes(q) ||
        contactStr.includes(q) ||
        (s.supplier_type?.name ?? '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
      return b.created_at.localeCompare(a.created_at);
    });
  }, [suppliers, statusFilters, typeFilters, searchTokens, search, sortBy]);

  const groupedSections = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { key: string; label: string; items: SupplierResponse[] }>();
    for (const s of filteredSuppliers) {
      const key =
        groupBy === 'status'
          ? s.is_active
            ? 'active'
            : 'inactive'
          : s.supplier_type_id ?? 'unassigned';
      const label =
        groupBy === 'status'
          ? s.is_active
            ? 'Active'
            : 'Inactive'
          : s.supplier_type?.name ?? 'No Type';
      const entry = map.get(key) ?? { key, label, items: [] };
      entry.items.push(s);
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [filteredSuppliers, groupBy]);

  const stats = useMemo(() => {
    const total = suppliers.length;
    const active = suppliers.filter((s) => s.is_active).length;
    return { total, active, inactive: total - active };
  }, [suppliers]);

  const selectedSuppliers = useMemo(
    () => filteredSuppliers.filter((s) => selectedIds.includes(s.id)),
    [filteredSuppliers, selectedIds]
  );

  const allSelected =
    filteredSuppliers.length > 0 &&
    filteredSuppliers.every((s) => selectedIds.includes(s.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredSuppliers.map((s) => s.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setSuppliers((prev) => {
      const fromIndex = prev.findIndex((s) => s.id === fromId);
      const toIndex = prev.findIndex((s) => s.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedSuppliers.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedSuppliers.map((s) =>
          supplierApi.update(s.id, { is_active: nextActive })
        )
      );
      toast.success(
        nextActive ? 'Suppliers activated' : 'Suppliers deactivated',
        `Updated ${selectedSuppliers.length} supplier(s).`
      );
      await reload();
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update suppliers.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedSuppliers.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(selectedSuppliers.map((s) => supplierApi.remove(s.id)));
      toast.success(
        'Suppliers deleted',
        `Deleted ${selectedSuppliers.length} supplier(s).`
      );
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete suppliers.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  function handleExportCsv() {
    if (filteredSuppliers.length === 0) return;
    const headers = ['Name', 'Code', 'Type', 'Contact', 'Phone', 'Email', 'Tax ID', 'Status'];
    const rows = filteredSuppliers.map((s) => [
      s.name,
      s.code ?? '',
      s.supplier_type?.name ?? '',
      s.contact_name ?? '',
      s.phone ?? '',
      s.email ?? '',
      s.tax_id ?? '',
      s.is_active ? 'Active' : 'Inactive',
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
    a.download = 'suppliers.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function renderSupplierRow(s: SupplierResponse) {
    const isSelected = selectedIds.includes(s.id);
    const isDragged = draggedId === s.id;
    const isDragOver = dragOverId === s.id && draggedId !== s.id;

    return (
      <tr
        key={s.id}
        draggable
        onDragStart={() => setDraggedId(s.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== s.id) setDragOverId(s.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, s.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => router.push(`/suppliers/${s.id}`)}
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
              aria-label={`Select supplier ${s.name}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(s.id)}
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
        {showCol('supplier') && (
          <td className="px-5 py-3.5">
            <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {s.name}
            </div>
            {s.code && (
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                {s.code}
              </div>
            )}
          </td>
        )}
        {showCol('type') && (
          <td className="px-5 py-3.5">
            {s.supplier_type ? (
              <span className="inline-flex rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary dark:border-[#22D3EE]/30 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                {s.supplier_type.name}
              </span>
            ) : (
              <span className="text-xs text-slate-400">—</span>
            )}
          </td>
        )}
        {showCol('contact') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            <div>{s.contact_name ?? '—'}</div>
            {(s.phone || s.email) && (
              <div className="text-[11px] text-slate-400">
                {[s.phone, s.email].filter(Boolean).join(' · ')}
              </div>
            )}
          </td>
        )}
        {showCol('tax_id') && (
          <td className="px-5 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400">
            {s.tax_id ?? '—'}
          </td>
        )}
        {showCol('status') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                s.is_active
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
              }`}
            >
              {s.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
        )}
      </tr>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Suppliers
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Manage vendors, contacts, payment terms, and supplier classifications.
        </p>
      </div>

      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: Add + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/suppliers/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Supplier
          </Link>

          {selectedSuppliers.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedSuppliers.length})</span>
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
                  {selectedSuppliers.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        router.push(`/suppliers/${selectedSuppliers[0].id}`);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Edit / View Detail
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={bulkBusy}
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
                    disabled={bulkBusy}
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
                    disabled={bulkBusy}
                    onClick={() => {
                      setActionsOpen(false);
                      handleBulkDelete();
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
                id: 'type',
                label: 'Supplier Type',
                active: groupBy === 'type',
                onToggle: () => {
                  setGroupBy((g) => (g === 'type' ? 'none' : 'type'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by supplier name, code, contact, or type..."
          />
        </div>

        {/* Right: Export + Sort + View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredSuppliers.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
          >
            <svg
              className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export</span>
          </button>

          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((v) => !v)}
              aria-expanded={sortOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                sortBy !== 'default'
                  ? 'border-primary/40 bg-primary/5 text-primary dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]'
              }`}
            >
              <span>Sort: {SORT_LABELS[sortBy]}</span>
              <svg
                className={`h-3 w-3 transition-transform ${sortOpen ? 'rotate-180' : ''}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {sortOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map(
                  (key) => (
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
                  )
                )}
              </div>
            )}
          </div>

          <div className="inline-flex h-9 items-center overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#080F1F]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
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
              onClick={() => setViewMode('kanban')}
              aria-label="Kanban view"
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
            Total Suppliers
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
            Inactive
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-500 dark:text-slate-400">
            {stats.inactive}
          </p>
        </div>
      </div>

      {/* Table or Kanban View */}
      {viewMode === 'list' && (
        <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-white/[0.06]">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {filteredSuppliers.length} supplier(s)
            </span>
            <ColumnVisibilityMenu
              columns={[
                { key: 'supplier', label: 'Supplier' },
                { key: 'type', label: 'Type' },
                { key: 'contact', label: 'Contact' },
                { key: 'tax_id', label: 'Tax ID' },
                { key: 'status', label: 'Status' },
              ]}
              visibleKeys={visibleCols}
              onChange={setVisibleCols}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-[#080F1F]/60 dark:text-slate-400">
                <tr>
                  <th className="w-16 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all suppliers"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                  </th>
                  {showCol('supplier') && <th className="px-5 py-3">Supplier</th>}
                  {showCol('type') && <th className="px-5 py-3">Type</th>}
                  {showCol('contact') && <th className="px-5 py-3">Contact</th>}
                  {showCol('tax_id') && <th className="px-5 py-3">Tax ID</th>}
                  {showCol('status') && <th className="px-5 py-3">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={visibleCols.length + 1} className="px-5 py-3">
                        <div className="h-9 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]" />
                      </td>
                    </tr>
                  ))
                ) : filteredSuppliers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleCols.length + 1}
                      className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      No suppliers found. Click + Add Supplier to create one.
                    </td>
                  </tr>
                ) : groupedSections ? (
                  groupedSections.map((group) => {
                    const isCollapsed = collapsedGroups.includes(group.key);
                    return (
                      <Fragment key={group.key}>
                        <tr
                          onClick={() => toggleGroupCollapsed(group.key)}
                          className="cursor-pointer bg-slate-50/90 hover:bg-slate-100/80 dark:bg-[#080F1F]/80 dark:hover:bg-[#080F1F]"
                        >
                          <td
                            colSpan={visibleCols.length + 1}
                            className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            <span className="mr-2 inline-block">
                              {isCollapsed ? '▸' : '▾'}
                            </span>
                            {group.label} ({group.items.length})
                          </td>
                        </tr>
                        {!isCollapsed && group.items.map(renderSupplierRow)}
                      </Fragment>
                    );
                  })
                ) : (
                  filteredSuppliers.map(renderSupplierRow)
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div
        className={
          viewMode === 'kanban'
            ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid gap-4 sm:grid-cols-2 lg:hidden'
        }
      >
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]"
              />
            ))
          ) : filteredSuppliers.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35]">
              No suppliers found.
            </div>
          ) : (
            filteredSuppliers.map((s) => (
              <div
                key={s.id}
                draggable
                onDragStart={() => setDraggedId(s.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== s.id) setDragOverId(s.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedId) moveRow(draggedId, s.id);
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onClick={() => router.push(`/suppliers/${s.id}`)}
                className={`cursor-pointer rounded-2xl border bg-white p-5 shadow-xs transition hover:border-primary/40 hover:shadow-md dark:bg-[#111C35] ${
                  dragOverId === s.id && draggedId !== s.id
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-slate-200/80 dark:border-cyan-500/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {s.name}
                    </h3>
                    {s.code && (
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {s.code}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      s.is_active
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                    }`}
                  >
                    {s.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {s.supplier_type && (
                  <div className="mt-3">
                    <span className="inline-flex rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary dark:border-[#22D3EE]/30 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                      {s.supplier_type.name}
                    </span>
                  </div>
                )}

                <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                  <div>{s.contact_name || 'No contact person'}</div>
                  {(s.phone || s.email) && (
                    <div className="truncate text-[11px]">
                      {[s.phone, s.email].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
    </div>
  );
}
