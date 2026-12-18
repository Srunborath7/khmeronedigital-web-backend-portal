'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T extends { id: string }> {
  rows: T[];
  columns: DataTableColumn<T>[];
  loading?: boolean;
  loadingText?: string;
  emptyText?: string;
  selectedIds: string[];
  onSelectedIdsChange: (ids: string[]) => void;
  onRowClick?: (row: T) => void;
  onReorder?: (fromId: string, toId: string) => void;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  loading = false,
  loadingText = 'Loading...',
  emptyText = 'No records found.',
  selectedIds,
  onSelectedIdsChange,
  onRowClick,
  onReorder,
}: DataTableProps<T>) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const allSelected =
    rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  function toggleSelectAll() {
    if (allSelected) {
      onSelectedIdsChange([]);
    } else {
      onSelectedIdsChange(rows.map((r) => r.id));
    }
  }

  function toggleSelectOne(id: string) {
    onSelectedIdsChange(
      selectedIds.includes(id)
        ? selectedIds.filter((item) => item !== id)
        : [...selectedIds, id]
    );
  }

  const colSpan = columns.length + 1;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
          <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
            <tr>
              <th className="w-16 px-4 py-3.5">
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
              </th>
              {columns.map((col) => (
                <th key={col.key} className={`px-5 py-3.5 ${col.className ?? ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {loading ? (
              <tr>
                <td
                  colSpan={colSpan}
                  className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  {loadingText}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={colSpan}
                  className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isSelected = selectedIds.includes(row.id);
                const isDragged = draggedId === row.id;
                const isDragOver = dragOverId === row.id && draggedId !== row.id;
                return (
                  <tr
                    key={row.id}
                    draggable={Boolean(onReorder)}
                    onDragStart={() => onReorder && setDraggedId(row.id)}
                    onDragOver={(e) => {
                      if (!onReorder) return;
                      e.preventDefault();
                      if (dragOverId !== row.id) setDragOverId(row.id);
                    }}
                    onDrop={(e) => {
                      if (!onReorder) return;
                      e.preventDefault();
                      if (draggedId && draggedId !== row.id) {
                        onReorder(draggedId, row.id);
                      }
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    onClick={() => onRowClick?.(row)}
                    className={`transition ${onRowClick ? 'cursor-pointer' : ''} ${
                      isDragged ? 'opacity-50' : ''
                    } ${
                      isDragOver
                        ? 'bg-primary/10 ring-2 ring-inset ring-primary/50 dark:bg-[#22D3EE]/15 dark:ring-[#22D3EE]/50'
                        : isSelected
                          ? 'bg-primary/5 dark:bg-[#22D3EE]/10'
                          : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td
                      className="w-16 px-4 py-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        {onReorder && (
                          <span
                            title="Drag to reorder"
                            className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
                          >
                            <svg
                              className="h-3.5 w-3.5"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                              aria-hidden="true"
                            >
                              <circle cx="9" cy="6" r="1.5" />
                              <circle cx="15" cy="6" r="1.5" />
                              <circle cx="9" cy="12" r="1.5" />
                              <circle cx="15" cy="12" r="1.5" />
                              <circle cx="9" cy="18" r="1.5" />
                              <circle cx="15" cy="18" r="1.5" />
                            </svg>
                          </span>
                        )}
                        <input
                          type="checkbox"
                          aria-label="Select row"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(row.id)}
                          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                        />
                      </div>
                    </td>
                    {columns.map((col) => (
                      <td key={col.key} className={`px-5 py-3.5 ${col.className ?? ''}`}>
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export interface TableActionItem {
  label: string;
  onClick: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

interface TableActionsMenuProps {
  selectedCount: number;
  actions: TableActionItem[];
  onClear: () => void;
  disabled?: boolean;
}

export function TableActionsMenu({
  selectedCount,
  actions,
  onClear,
  disabled = false,
}: TableActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (selectedCount === 0) return null;

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
      >
        <span>Actions ({selectedCount})</span>
        <svg
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
        >
          {actions.map((act) => (
            <button
              key={act.label}
              type="button"
              role="menuitem"
              disabled={disabled || act.disabled}
              onClick={() => {
                setOpen(false);
                act.onClick();
              }}
              className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium transition disabled:opacity-50 ${
                act.destructive
                  ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]'
              }`}
            >
              {act.label}
            </button>
          ))}
          <div className="my-1 border-t border-slate-100 dark:border-white/[0.08]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onClear();
            }}
            className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]"
          >
            Clear Selection
          </button>
        </div>
      )}
    </div>
  );
}

export function reorderList<T extends { id: string }>(
  list: T[],
  fromId: string,
  toId: string
): T[] {
  const fromIdx = list.findIndex((item) => item.id === fromId);
  const toIdx = list.findIndex((item) => item.id === toId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return list;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}
