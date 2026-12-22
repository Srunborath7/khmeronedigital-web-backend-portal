"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ColumnVisibilityMenu } from "@/components/ui/DataTable";
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from "@/components/ui/OdooSearchBar";
import {
  overtimeRequestApi,
  type OvertimeRequestResponse,
  type OvertimeStatus,
  type OvertimeType,
} from "@/services/attendance";
import { employeeApi, type EmployeeResponse } from "@/services/employee";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

const STATUS_BADGE: Record<OvertimeStatus, string> = {
  pending:
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  approved:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  rejected:
    "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  cancelled:
    "bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/[0.08] dark:text-slate-300 dark:border-white/[0.1]",
};

const TYPE_BADGE: Record<OvertimeType, string> = {
  weekday:
    "bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  weekend:
    "bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  holiday:
    "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30",
};

function formatTimeShort(t: string): string {
  return t ? t.slice(0, 5) : "—";
}

export default function OvertimeRequestsPage() {
  const router = useRouter();
  const [requests, setRequests] = useState<OvertimeRequestResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilters, setStatusFilters] = useState<OvertimeStatus[]>([]);
  const [typeFilters, setTypeFilters] = useState<OvertimeType[]>([]);
  const [periodFilter, setPeriodFilter] = useState<
    "all" | "today" | "this_month"
  >("all");
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: "all" | "employee" | "reason"; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<
    "none" | "status" | "overtime_type" | "employee"
  >("none");
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);

  const [sortBy, setSortBy] = useState<
    "default" | "date_desc" | "date_asc" | "hours_desc" | "employee_asc"
  >("default");
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [visibleCols, setVisibleCols] = useState<string[]>([
    "employee",
    "date_time",
    "type_reason",
    "hours",
    "status",
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        actionsRef.current &&
        !actionsRef.current.contains(e.target as Node)
      ) {
        setActionsOpen(false);
      }
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchData = useCallback(async () => {
    const [reqRes, empRes] = await Promise.all([
      overtimeRequestApi.list({ limit: 200 }),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      requests: reqRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchData();
      setRequests(data.requests);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load overtime requests.",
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
        setRequests(data.requests);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load overtime requests.",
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

  const filteredRequests = useMemo(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const monthPrefix = todayIso.slice(0, 7);
    const liveQ = search.trim().toLowerCase();

    const filtered = requests.filter((req) => {
      if (statusFilters.length > 0 && !statusFilters.includes(req.status)) {
        return false;
      }
      if (typeFilters.length > 0 && !typeFilters.includes(req.overtime_type)) {
        return false;
      }
      if (periodFilter === "today" && req.overtime_date !== todayIso) {
        return false;
      }
      if (
        periodFilter === "this_month" &&
        !req.overtime_date.startsWith(monthPrefix)
      ) {
        return false;
      }

      const emp = employeeMap.get(req.employee_id);
      const empName = emp
        ? `${emp.first_name} ${emp.last_name}`.toLowerCase()
        : "";
      const empCode = (emp?.employee_code ?? "").toLowerCase();
      const reasonText = (req.reason ?? "").toLowerCase();

      for (const token of searchTokens) {
        const t = token.value.toLowerCase();
        if (token.field === "employee") {
          if (!empName.includes(t) && !empCode.includes(t)) return false;
        } else if (token.field === "reason") {
          if (!reasonText.includes(t)) return false;
        } else if (
          !empName.includes(t) &&
          !empCode.includes(t) &&
          !req.overtime_type.toLowerCase().includes(t) &&
          !reasonText.includes(t)
        ) {
          return false;
        }
      }

      if (liveQ) {
        return (
          empName.includes(liveQ) ||
          empCode.includes(liveQ) ||
          req.overtime_type.toLowerCase().includes(liveQ) ||
          reasonText.includes(liveQ)
        );
      }
      return true;
    });

    if (sortBy === "default") return filtered;
    return [...filtered].sort((a, b) => {
      if (sortBy === "date_desc")
        return b.overtime_date.localeCompare(a.overtime_date);
      if (sortBy === "date_asc")
        return a.overtime_date.localeCompare(b.overtime_date);
      if (sortBy === "hours_desc") {
        return (Number(b.total_hours) || 0) - (Number(a.total_hours) || 0);
      }
      const empA = employeeMap.get(a.employee_id);
      const empB = employeeMap.get(b.employee_id);
      const nameA = empA
        ? `${empA.first_name} ${empA.last_name}`
        : a.employee_id;
      const nameB = empB
        ? `${empB.first_name} ${empB.last_name}`
        : b.employee_id;
      return nameA.localeCompare(nameB);
    });
  }, [
    requests,
    search,
    statusFilters,
    typeFilters,
    periodFilter,
    searchTokens,
    employeeMap,
    sortBy,
  ]);

  const groupedRequests = useMemo(() => {
    if (groupBy === "none") return null;
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        items: OvertimeRequestResponse[];
        totalHours: number;
      }
    >();
    for (const req of filteredRequests) {
      let key = "";
      let label = "";
      if (groupBy === "status") {
        key = req.status;
        label = req.status.charAt(0).toUpperCase() + req.status.slice(1);
      } else if (groupBy === "overtime_type") {
        key = req.overtime_type;
        label =
          req.overtime_type.charAt(0).toUpperCase() +
          req.overtime_type.slice(1);
      } else {
        const emp = employeeMap.get(req.employee_id);
        key = req.employee_id;
        label = emp
          ? `${emp.first_name} ${emp.last_name}`
          : req.employee_id.slice(0, 8);
      }
      const existing = map.get(key);
      if (existing) {
        existing.items.push(req);
        existing.totalHours += Number(req.total_hours) || 0;
      } else {
        map.set(key, {
          key,
          label,
          items: [req],
          totalHours: Number(req.total_hours) || 0,
        });
      }
    }
    return Array.from(map.values());
  }, [filteredRequests, groupBy, employeeMap]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let totalHours = 0;
    for (const r of requests) {
      if (r.status === "pending") pending += 1;
      if (r.status === "approved") {
        approved += 1;
        totalHours += Number(r.total_hours) || 0;
      }
    }
    return { total: requests.length, pending, approved, totalHours };
  }, [requests]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const st of statusFilters) {
      list.push({
        id: `status-${st}`,
        category: "Status",
        label: st.charAt(0).toUpperCase() + st.slice(1),
        group: "filter",
        onRemove: () =>
          setStatusFilters((prev) => prev.filter((x) => x !== st)),
      });
    }
    for (const ot of typeFilters) {
      list.push({
        id: `type-${ot}`,
        category: "OT Type",
        label: ot.charAt(0).toUpperCase() + ot.slice(1),
        group: "filter",
        onRemove: () => setTypeFilters((prev) => prev.filter((x) => x !== ot)),
      });
    }
    if (periodFilter !== "all") {
      list.push({
        id: `period-${periodFilter}`,
        category: "Period",
        label: periodFilter === "today" ? "Today" : "This Month",
        group: "filter",
        onRemove: () => setPeriodFilter("all"),
      });
    }
    for (const token of searchTokens) {
      list.push({
        id: token.id,
        category:
          token.field === "employee"
            ? "Employee"
            : token.field === "reason"
              ? "Reason"
              : "Search",
        label: token.value,
        group: "search",
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((t) => t.id !== token.id)),
      });
    }
    if (groupBy !== "none") {
      const label =
        groupBy === "status"
          ? "Status"
          : groupBy === "overtime_type"
            ? "Overtime Type"
            : "Employee";
      list.push({
        id: `groupby-${groupBy}`,
        category: "Group By",
        label,
        group: "groupby",
        onRemove: () => setGroupBy("none"),
      });
    }
    return list;
  }, [statusFilters, typeFilters, periodFilter, searchTokens, groupBy]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: "Status",
        options: (
          ["pending", "approved", "rejected", "cancelled"] as OvertimeStatus[]
        ).map((st) => ({
          id: st,
          label: st.charAt(0).toUpperCase() + st.slice(1),
          active: statusFilters.includes(st),
          onToggle: () =>
            setStatusFilters((prev) =>
              prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st],
            ),
        })),
      },
      {
        title: "Overtime Type",
        options: (["weekday", "weekend", "holiday"] as OvertimeType[]).map(
          (ot) => ({
            id: ot,
            label: ot.charAt(0).toUpperCase() + ot.slice(1),
            active: typeFilters.includes(ot),
            onToggle: () =>
              setTypeFilters((prev) =>
                prev.includes(ot)
                  ? prev.filter((x) => x !== ot)
                  : [...prev, ot],
              ),
          }),
        ),
      },
      {
        title: "Period",
        options: [
          {
            id: "today",
            label: "Today",
            active: periodFilter === "today",
            onToggle: () =>
              setPeriodFilter((p) => (p === "today" ? "all" : "today")),
          },
          {
            id: "this_month",
            label: "This Month",
            active: periodFilter === "this_month",
            onToggle: () =>
              setPeriodFilter((p) =>
                p === "this_month" ? "all" : "this_month",
              ),
          },
        ],
      },
    ],
    [statusFilters, typeFilters, periodFilter],
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(
    () => [
      {
        key: "employee",
        label: "Employee",
        onSelect: (value) =>
          setSearchTokens((prev) => [
            ...prev,
            { id: `tok-${Date.now()}-emp`, field: "employee", value },
          ]),
      },
      {
        key: "reason",
        label: "Reason",
        onSelect: (value) =>
          setSearchTokens((prev) => [
            ...prev,
            { id: `tok-${Date.now()}-reason`, field: "reason", value },
          ]),
      },
    ],
    [],
  );

  function clearAllSearch() {
    setSearch("");
    setStatusFilters([]);
    setTypeFilters([]);
    setPeriodFilter("all");
    setSearchTokens([]);
    setGroupBy("none");
    setCollapsedGroups([]);
  }

  function handleExportCsv() {
    const header = [
      "Employee",
      "Employee Code",
      "Date",
      "Start Time",
      "End Time",
      "Hours",
      "Type",
      "Multiplier",
      "Status",
      "Reason",
    ];
    const escapeCell = (val: string | number | null | undefined) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = filteredRequests.map((req) => {
      const emp = employeeMap.get(req.employee_id);
      const empName = emp
        ? `${emp.first_name} ${emp.last_name}`
        : req.employee_id;
      return [
        empName,
        emp?.employee_code ?? "",
        req.overtime_date,
        formatTimeShort(req.start_time),
        formatTimeShort(req.end_time),
        req.total_hours,
        req.overtime_type,
        req.multiplier,
        req.status,
        req.reason ?? "",
      ]
        .map(escapeCell)
        .join(",");
    });
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `overtime-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const SORT_LABELS: Record<typeof sortBy, string> = {
    default: "Default",
    date_desc: "Date (newest)",
    date_asc: "Date (oldest)",
    hours_desc: "Hours (high-low)",
    employee_asc: "Employee (A-Z)",
  };

  const selectedRequests = useMemo(
    () => filteredRequests.filter((r) => selectedIds.includes(r.id)),
    [filteredRequests, selectedIds],
  );

  const allSelected =
    filteredRequests.length > 0 &&
    filteredRequests.every((r) => selectedIds.includes(r.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRequests.map((r) => r.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setRequests((prev) => {
      const fromIdx = prev.findIndex((r) => r.id === fromId);
      const toIdx = prev.findIndex((r) => r.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }

  async function handleSelectedCancel() {
    const cancellable = selectedRequests.filter(
      (r) => r.status === "pending" || r.status === "approved",
    );
    if (cancellable.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        cancellable.map((r) => overtimeRequestApi.cancel(r.id)),
      );
      toast.success(
        "Overtime requests cancelled",
        `Cancelled ${cancellable.length} request(s).`,
      );
      await reload();
    } catch (err) {
      toast.error(
        "Cancel failed",
        err instanceof ApiError
          ? err.message
          : "Unable to cancel selected requests.",
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleSelectedDelete() {
    if (selectedRequests.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedRequests.map((r) => overtimeRequestApi.remove(r.id)),
      );
      toast.success(
        "Overtime requests deleted",
        `Deleted ${selectedRequests.length} request(s).`,
      );
      await reload();
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError
          ? err.message
          : "Unable to delete selected requests.",
      );
    } finally {
      setBulkBusy(false);
    }
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  function renderRequestRow(req: OvertimeRequestResponse) {
    const emp = employeeMap.get(req.employee_id);
    const isSelected = selectedIds.includes(req.id);
    const isDragged = draggedId === req.id;
    const isDragOver = dragOverId === req.id && draggedId !== req.id;

    return (
      <tr
        key={req.id}
        draggable
        onDragStart={() => setDraggedId(req.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== req.id) setDragOverId(req.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, req.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => router.push(`/attendance/overtime/${req.id}`)}
        className={`cursor-pointer transition ${
          isDragged ? "opacity-50" : ""
        } ${
          isDragOver
            ? "ring-2 ring-inset ring-primary/50 bg-primary/10 dark:ring-[#22D3EE]/50 dark:bg-[#22D3EE]/15"
            : isSelected
              ? "bg-primary/5 dark:bg-[#22D3EE]/10"
              : "hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
        }`}
      >
        <td className="w-16 px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Select overtime request for ${emp ? `${emp.first_name} ${emp.last_name}` : req.id}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(req.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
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
          </div>
        </td>
        {showCol("employee") && (
          <td className="px-5 py-3.5">
            <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {emp
                ? `${emp.first_name} ${emp.last_name}`
                : req.employee_id.slice(0, 8)}
            </div>
            {emp?.employee_code && (
              <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {emp.employee_code}
              </div>
            )}
          </td>
        )}
        {showCol("date_time") && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="font-mono font-medium text-slate-800 dark:text-slate-200">
              {req.overtime_date}
            </div>
            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {formatTimeShort(req.start_time)} → {formatTimeShort(req.end_time)}
            </div>
          </td>
        )}
        {showCol("type_reason") && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${TYPE_BADGE[req.overtime_type]}`}
            >
              {req.overtime_type} ({req.multiplier}x)
            </span>
            {req.reason && (
              <div className="mt-1 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                {req.reason}
              </div>
            )}
          </td>
        )}
        {showCol("hours") && (
          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
            {Number(req.total_hours).toFixed(2)}h
          </td>
        )}
        {showCol("status") && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[req.status]}`}
            >
              {req.status}
            </span>
            {req.review_note && (
              <div className="mt-0.5 max-w-[160px] truncate text-[10px] text-slate-500 dark:text-slate-400">
                {req.review_note}
              </div>
            )}
          </td>
        )}
        <td className="w-10 px-2 py-3.5" />
      </tr>
    );
  }

  return (
    <div className="mx-auto space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Overtime Requests
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Review, approve, and manage employee overtime hours and requests.
        </p>
      </div>

      {/* Odoo-style Single-Row Control Panel */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/attendance/overtime/new"
            className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Request Overtime
          </Link>

          {selectedRequests.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setActionsOpen((v) => !v)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedRequests.length})</span>
                <svg
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    actionsOpen ? "rotate-180" : ""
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
                  {selectedRequests.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        router.push(
                          `/attendance/overtime/${selectedRequests[0].id}`,
                        );
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Edit / View Detail
                    </button>
                  )}
                  {selectedRequests.some(
                    (r) => r.status === "pending" || r.status === "approved",
                  ) && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={bulkBusy}
                      onClick={() => {
                        setActionsOpen(false);
                        handleSelectedCancel();
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Cancel Selected
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={bulkBusy}
                    onClick={() => {
                      setActionsOpen(false);
                      handleSelectedDelete();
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

        <div className="w-full min-w-[260px] flex-1 lg:max-w-xl">
          <OdooSearchBar
            query={search}
            onQueryChange={setSearch}
            facets={facets}
            filterSections={filterSections}
            groupByOptions={[
              {
                id: "status",
                label: "Status",
                active: groupBy === "status",
                onToggle: () => {
                  setGroupBy((g) => (g === "status" ? "none" : "status"));
                  setCollapsedGroups([]);
                },
              },
              {
                id: "overtime_type",
                label: "Overtime Type",
                active: groupBy === "overtime_type",
                onToggle: () => {
                  setGroupBy((g) =>
                    g === "overtime_type" ? "none" : "overtime_type",
                  );
                  setCollapsedGroups([]);
                },
              },
              {
                id: "employee",
                label: "Employee",
                active: groupBy === "employee",
                onToggle: () => {
                  setGroupBy((g) => (g === "employee" ? "none" : "employee"));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by employee, overtime type, or reason..."
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRequests.length === 0}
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
                sortBy !== "default"
                  ? "border-primary/40 bg-primary/5 text-primary dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="m3 16 4 4 4-4" />
                <path d="M7 20V4" />
                <path d="M11 4h10" />
                <path d="M11 8h7" />
                <path d="M11 12h4" />
              </svg>
              <span>Sort: {SORT_LABELS[sortBy]}</span>
              <svg
                className={`h-3 w-3 transition-transform ${sortOpen ? "rotate-180" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {sortOpen && (
              <div className="absolute right-0 top-full z-40 mt-1.5 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                {(
                  Object.keys(SORT_LABELS) as Array<keyof typeof SORT_LABELS>
                ).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSortBy(key);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs transition ${
                      sortBy === key
                        ? "bg-primary/10 font-semibold text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.06]"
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
              onClick={() => setViewMode("list")}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === "list"
                  ? "bg-primary text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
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
              onClick={() => setViewMode("kanban")}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === "kanban"
                  ? "bg-primary text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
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
            Total Requests
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {counts.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Review
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {counts.pending}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Approved
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {counts.approved}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Approved OT Hours
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {counts.totalHours.toFixed(1)}h
          </p>
        </div>
      </div>

      <div className={viewMode === "kanban" ? "block" : "lg:hidden"}>
        {loading ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
            Loading overtime requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
            No overtime requests found. Click &quot;+ Request Overtime&quot; to
            submit one.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRequests.map((req) => {
              const emp = employeeMap.get(req.employee_id);
              const isSelected = selectedIds.includes(req.id);
              const isDragged = draggedId === req.id;
              const isDragOver = dragOverId === req.id && draggedId !== req.id;
              return (
                <div
                  key={req.id}
                  draggable
                  onDragStart={() => setDraggedId(req.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverId !== req.id) setDragOverId(req.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedId) moveRow(draggedId, req.id);
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onClick={() => router.push(`/attendance/overtime/${req.id}`)}
                  className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition hover:shadow-md dark:bg-[#111C35] ${
                    isDragged ? "opacity-50" : ""
                  } ${
                    isDragOver
                      ? "border-primary ring-2 ring-primary/50 bg-primary/5 dark:border-[#22D3EE] dark:ring-[#22D3EE]/50 dark:bg-[#22D3EE]/10"
                      : isSelected
                        ? "border-primary ring-1 ring-primary/40 dark:border-[#22D3EE] dark:ring-[#22D3EE]/30"
                        : "border-slate-200/80 dark:border-cyan-500/15"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(req.id)}
                          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                        />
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
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          {emp
                            ? `${emp.first_name} ${emp.last_name}`
                            : req.employee_id.slice(0, 8)}
                        </div>
                        {emp?.employee_code && (
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {emp.employee_code}
                          </div>
                        )}
                      </div>
                    </div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[req.status]}`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${TYPE_BADGE[req.overtime_type]}`}
                      >
                        {req.overtime_type} ({req.multiplier}x)
                      </span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {Number(req.total_hours).toFixed(2)}h
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {req.overtime_date} • {formatTimeShort(req.start_time)} →{" "}
                      {formatTimeShort(req.end_time)}
                    </div>
                    {req.reason && (
                      <p className="line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                        {req.reason}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {viewMode === "list" && (
        <div className="relative hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="absolute right-2.5 top-2 z-20">
            <ColumnVisibilityMenu
              columns={[
                { key: "employee", label: "Employee" },
                { key: "date_time", label: "Date & Time" },
                { key: "type_reason", label: "Type & Reason" },
                { key: "hours", label: "Hours" },
                { key: "status", label: "Status" },
              ]}
              visibleKeys={visibleCols}
              onChange={setVisibleCols}
            />
          </div>
          <div className="overflow-x-auto rounded-2xl">
            <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
              <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all overtime requests"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                  </th>
                  {showCol("employee") && <th className="px-5 py-3.5">Employee</th>}
                  {showCol("date_time") && <th className="px-5 py-3.5">Date & Time</th>}
                  {showCol("type_reason") && <th className="px-5 py-3.5">Type & Reason</th>}
                  {showCol("hours") && <th className="px-5 py-3.5">Hours</th>}
                  {showCol("status") && <th className="px-5 py-3.5">Status</th>}
                  <th className="w-10 px-2 py-3.5" aria-hidden="true" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Loading overtime requests...
                    </td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      No overtime requests found. Click &quot;+ Request
                      Overtime&quot; to submit one.
                    </td>
                  </tr>
                ) : groupedRequests ? (
                  groupedRequests.map((group) => {
                    const isCollapsed = collapsedGroups.includes(group.key);
                    return (
                      <Fragment key={group.key}>
                        <tr
                          onClick={() => toggleGroupCollapsed(group.key)}
                          className="cursor-pointer bg-slate-50/90 transition hover:bg-slate-100/80 dark:bg-[#080F1F]/70 dark:hover:bg-white/[0.04]"
                        >
                          <td colSpan={6} className="px-4 py-2.5">
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                              <div className="flex items-center gap-2">
                                <svg
                                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                                    isCollapsed ? "" : "rotate-90"
                                  }`}
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={2.5}
                                >
                                  <path d="m9 18 6-6-6-6" />
                                </svg>
                                <span>{group.label}</span>
                                <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                                  {group.items.length}
                                </span>
                              </div>
                              <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {group.totalHours.toFixed(2)}h
                              </span>
                            </div>
                          </td>
                        </tr>
                        {!isCollapsed && group.items.map(renderRequestRow)}
                      </Fragment>
                    );
                  })
                ) : (
                  filteredRequests.map(renderRequestRow)
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
