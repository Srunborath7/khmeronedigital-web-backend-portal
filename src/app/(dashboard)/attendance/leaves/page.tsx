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
  leaveRequestApi,
  leaveTypeApi,
  type LeaveRequestResponse,
  type LeaveStatus,
  type LeaveTypeResponse,
} from "@/services/attendance";
import { employeeApi, type EmployeeResponse } from "@/services/employee";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

const STATUS_BADGE: Record<LeaveStatus, string> = {
  pending:
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  approved:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  rejected:
    "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  cancelled:
    "bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/[0.08] dark:text-slate-300 dark:border-white/[0.1]",
};

export default function LeaveRequestsPage() {
  const router = useRouter();
  const [requests, setRequests] = useState<LeaveRequestResponse[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilters, setStatusFilters] = useState<LeaveStatus[]>([]);
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [halfDayOnly, setHalfDayOnly] = useState(false);
  const [periodFilter, setPeriodFilter] = useState<"all" | "today" | "this_month">("all");
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: "all" | "employee" | "leave_type" | "reason"; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<"none" | "status" | "leave_type" | "employee">("none");
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<
    "default" | "start_date_desc" | "start_date_asc" | "total_days_desc" | "employee_asc"
  >("default");
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [visibleCols, setVisibleCols] = useState<string[]>([
    "employee",
    "leave_type",
    "dates",
    "days",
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
    const [reqRes, typesRes, empRes] = await Promise.all([
      leaveRequestApi.list({ limit: 200 }),
      leaveTypeApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      requests: reqRes.data ?? [],
      leaveTypes: typesRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchData();
      setRequests(data.requests);
      setLeaveTypes(data.leaveTypes);
      setEmployees(data.employees);
      setSelectedIds([]);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load leave requests.",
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
        setLeaveTypes(data.leaveTypes);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load leave requests.",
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
      if (typeFilters.length > 0 && !typeFilters.includes(req.leave_type_id)) {
        return false;
      }
      if (halfDayOnly && !req.is_half_day) {
        return false;
      }
      if (periodFilter === "today") {
        if (!(req.start_date <= todayIso && req.end_date >= todayIso)) {
          return false;
        }
      } else if (periodFilter === "this_month") {
        if (
          !req.start_date.startsWith(monthPrefix) &&
          !req.end_date.startsWith(monthPrefix)
        ) {
          return false;
        }
      }

      const emp = employeeMap.get(req.employee_id);
      const empName = emp
        ? `${emp.first_name} ${emp.last_name}`.toLowerCase()
        : "";
      const empCode = (emp?.employee_code ?? "").toLowerCase();
      const typeName = (req.leave_type?.name ?? "").toLowerCase();
      const reasonText = (req.reason ?? "").toLowerCase();

      for (const token of searchTokens) {
        const t = token.value.toLowerCase();
        if (token.field === "employee") {
          if (!empName.includes(t) && !empCode.includes(t)) return false;
        } else if (token.field === "leave_type") {
          if (!typeName.includes(t)) return false;
        } else if (token.field === "reason") {
          if (!reasonText.includes(t)) return false;
        } else {
          if (
            !empName.includes(t) &&
            !empCode.includes(t) &&
            !typeName.includes(t) &&
            !reasonText.includes(t)
          ) {
            return false;
          }
        }
      }

      if (liveQ) {
        return (
          empName.includes(liveQ) ||
          empCode.includes(liveQ) ||
          typeName.includes(liveQ) ||
          reasonText.includes(liveQ)
        );
      }
      return true;
    });

    if (sortBy === "default") return filtered;
    return [...filtered].sort((a, b) => {
      if (sortBy === "start_date_desc") {
        return b.start_date.localeCompare(a.start_date);
      }
      if (sortBy === "start_date_asc") {
        return a.start_date.localeCompare(b.start_date);
      }
      if (sortBy === "total_days_desc") {
        return (Number(b.total_days) || 0) - (Number(a.total_days) || 0);
      }
      const empA = employeeMap.get(a.employee_id);
      const empB = employeeMap.get(b.employee_id);
      const nameA = empA ? `${empA.first_name} ${empA.last_name}` : a.employee_id;
      const nameB = empB ? `${empB.first_name} ${empB.last_name}` : b.employee_id;
      return nameA.localeCompare(nameB);
    });
  }, [
    requests,
    search,
    statusFilters,
    typeFilters,
    halfDayOnly,
    periodFilter,
    searchTokens,
    employeeMap,
    sortBy,
  ]);

  const groupedRequests = useMemo(() => {
    if (groupBy === "none") return null;
    const map = new Map<string, { key: string; label: string; items: LeaveRequestResponse[]; totalDays: number }>();
    for (const req of filteredRequests) {
      let key = "";
      let label = "";
      if (groupBy === "status") {
        key = req.status;
        label = req.status.charAt(0).toUpperCase() + req.status.slice(1);
      } else if (groupBy === "leave_type") {
        key = req.leave_type_id;
        label = req.leave_type?.name ?? "Unknown Leave Type";
      } else {
        const emp = employeeMap.get(req.employee_id);
        key = req.employee_id;
        label = emp ? `${emp.first_name} ${emp.last_name}` : req.employee_id.slice(0, 8);
      }
      const existing = map.get(key);
      if (existing) {
        existing.items.push(req);
        existing.totalDays += Number(req.total_days) || 0;
      } else {
        map.set(key, {
          key,
          label,
          items: [req],
          totalDays: Number(req.total_days) || 0,
        });
      }
    }
    return Array.from(map.values());
  }, [filteredRequests, groupBy, employeeMap]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const st of statusFilters) {
      list.push({
        id: `status-${st}`,
        category: "Status",
        label: st.charAt(0).toUpperCase() + st.slice(1),
        group: "filter",
        onRemove: () => setStatusFilters((prev) => prev.filter((x) => x !== st)),
      });
    }
    for (const tid of typeFilters) {
      const t = leaveTypes.find((lt) => lt.id === tid);
      list.push({
        id: `type-${tid}`,
        category: "Leave Type",
        label: t?.name ?? tid,
        group: "filter",
        onRemove: () => setTypeFilters((prev) => prev.filter((x) => x !== tid)),
      });
    }
    if (halfDayOnly) {
      list.push({
        id: "half-day",
        category: "Duration",
        label: "Half-Day Only",
        group: "filter",
        onRemove: () => setHalfDayOnly(false),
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
      const cat =
        token.field === "employee"
          ? "Employee"
          : token.field === "leave_type"
            ? "Leave Type"
            : token.field === "reason"
              ? "Reason"
              : "Search";
      list.push({
        id: token.id,
        category: cat,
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
          : groupBy === "leave_type"
            ? "Leave Type"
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
  }, [statusFilters, typeFilters, halfDayOnly, periodFilter, searchTokens, groupBy, leaveTypes]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: "Status",
        options: (["pending", "approved", "rejected", "cancelled"] as LeaveStatus[]).map(
          (st) => ({
            id: st,
            label: st.charAt(0).toUpperCase() + st.slice(1),
            active: statusFilters.includes(st),
            onToggle: () =>
              setStatusFilters((prev) =>
                prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st],
              ),
          }),
        ),
      },
      {
        title: "Period & Duration",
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
              setPeriodFilter((p) => (p === "this_month" ? "all" : "this_month")),
          },
          {
            id: "half_day",
            label: "Half-Day Only",
            active: halfDayOnly,
            onToggle: () => setHalfDayOnly((v) => !v),
          },
        ],
      },
      ...(leaveTypes.length > 0
        ? [
            {
              title: "Leave Type",
              options: leaveTypes.map((lt) => ({
                id: lt.id,
                label: lt.name,
                active: typeFilters.includes(lt.id),
                onToggle: () =>
                  setTypeFilters((prev) =>
                    prev.includes(lt.id)
                      ? prev.filter((x) => x !== lt.id)
                      : [...prev, lt.id],
                  ),
              })),
            },
          ]
        : []),
    ],
    [statusFilters, periodFilter, halfDayOnly, leaveTypes, typeFilters],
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
        key: "leave_type",
        label: "Leave Type",
        onSelect: (value) =>
          setSearchTokens((prev) => [
            ...prev,
            { id: `tok-${Date.now()}-type`, field: "leave_type", value },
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
    setHalfDayOnly(false);
    setPeriodFilter("all");
    setSearchTokens([]);
    setGroupBy("none");
    setCollapsedGroups([]);
  }

  function handleExportCsv() {
    const header = [
      "Employee",
      "Employee Code",
      "Leave Type",
      "Start Date",
      "End Date",
      "Days",
      "Status",
      "Reason",
    ];
    const escapeCell = (val: string | number | null | undefined) => {
      const s = String(val ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = filteredRequests.map((req) => {
      const emp = employeeMap.get(req.employee_id);
      const empName = emp
        ? `${emp.first_name} ${emp.last_name}`
        : req.employee_id;
      return [
        empName,
        emp?.employee_code ?? "",
        req.leave_type?.name ?? "",
        req.start_date,
        req.end_date,
        req.total_days,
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
    link.download = `leave-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const SORT_LABELS: Record<typeof sortBy, string> = {
    default: "Default",
    start_date_desc: "Start date (newest)",
    start_date_asc: "Start date (oldest)",
    total_days_desc: "Days (high-low)",
    employee_asc: "Employee (A-Z)",
  };

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    for (const r of requests) {
      if (r.status === "pending") pending += 1;
      if (r.status === "approved") approved += 1;
    }
    return { total: requests.length, pending, approved };
  }, [requests]);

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
      await Promise.all(cancellable.map((r) => leaveRequestApi.cancel(r.id)));
      toast.success(
        "Leave requests cancelled",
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
        selectedRequests.map((r) => leaveRequestApi.remove(r.id)),
      );
      toast.success(
        "Leave requests deleted",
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

  function renderRequestRow(req: LeaveRequestResponse) {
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
        onClick={() => router.push(`/attendance/leaves/${req.id}`)}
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
        <td
          className="w-16 px-4 py-3.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Select leave request for ${emp ? `${emp.first_name} ${emp.last_name}` : req.id}`}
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
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {emp.employee_code}
              </div>
            )}
          </td>
        )}
        {showCol("leave_type") && (
          <td className="px-5 py-3.5">
            <div className="font-medium text-slate-800 dark:text-slate-200">
              {req.leave_type?.name ?? "—"}
            </div>
            {req.reason && (
              <div className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                {req.reason}
              </div>
            )}
          </td>
        )}
        {showCol("dates") && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="font-mono">
              {req.start_date === req.end_date
                ? req.start_date
                : `${req.start_date} → ${req.end_date}`}
            </div>
            {req.is_half_day && (
              <span className="mt-0.5 inline-block rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium capitalize text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                Half day ({req.half_day_period})
              </span>
            )}
          </td>
        )}
        {showCol("days") && (
          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
            {req.total_days}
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
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Leave Requests
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Review, approve, and track employee leave requests and balances.
        </p>
      </div>

      {/* Odoo-style Single-Row Control Panel */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: New Button + Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/attendance/leaves/new"
            className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Request Leave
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
                  strokeLinecap="round"
                  strokeLinejoin="round"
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
                          `/attendance/leaves/${selectedRequests[0].id}`,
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

        {/* Center: Odoo Search Bar */}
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
                id: "leave_type",
                label: "Leave Type",
                active: groupBy === "leave_type",
                onToggle: () => {
                  setGroupBy((g) => (g === "leave_type" ? "none" : "leave_type"));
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
            placeholder="Search by employee, leave type, or reason..."
          />
        </div>

        {/* Right: Export + Sort + View Switcher */}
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
                {(Object.keys(SORT_LABELS) as Array<keyof typeof SORT_LABELS>).map(
                  (key) => (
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
                  ),
                )}
              </div>
            )}
          </div>

          {/* List / Kanban View Switcher */}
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
            Leave Types
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {leaveTypes.length}
          </p>
        </div>
      </div>

      <div className={viewMode === "kanban" ? "block" : "lg:hidden"}>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]"
              />
            ))}
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
            No leave requests found. Click &quot;+ Request Leave&quot; to submit one.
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
                  onClick={() => router.push(`/attendance/leaves/${req.id}`)}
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
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {req.leave_type?.name ?? "—"}
                      </span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {req.total_days} day{Number(req.total_days) === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {req.start_date === req.end_date
                        ? req.start_date
                        : `${req.start_date} → ${req.end_date}`}
                      {req.is_half_day ? ` • Half day (${req.half_day_period})` : ""}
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
      /* Leave Requests Table */
      <div className="relative hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="absolute right-2.5 top-2 z-20">
          <ColumnVisibilityMenu
            columns={[
              { key: "employee", label: "Employee" },
              { key: "leave_type", label: "Leave Type" },
              { key: "dates", label: "Dates" },
              { key: "days", label: "Days" },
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
                    aria-label="Select all leave requests"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                </th>
                {showCol("employee") && <th className="px-5 py-3.5">Employee</th>}
                {showCol("leave_type") && <th className="px-5 py-3.5">Leave Type</th>}
                {showCol("dates") && <th className="px-5 py-3.5">Dates</th>}
                {showCol("days") && <th className="px-5 py-3.5">Days</th>}
                {showCol("status") && <th className="px-5 py-3.5">Status</th>}
                <th className="w-10 px-2 py-3.5" aria-hidden="true" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-5 py-3">
                      <div className="h-9 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]" />
                    </td>
                  </tr>
                ))
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No leave requests found. Click &quot;+ Request Leave&quot;
                    to submit one.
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
                              {group.totalDays} day{group.totalDays === 1 ? "" : "s"}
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
