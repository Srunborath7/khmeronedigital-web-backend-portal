"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Select } from "@/components/ui/Select";
import {
  attendanceSettingApi,
  checkInLocationApi,
  leaveTypeApi,
  workScheduleApi,
  type AttendanceSettingCreateRequest,
  type AttendanceSettingResponse,
  type CheckInLocationCreateRequest,
  type CheckInLocationResponse,
  type LeaveTypeResponse,
  type Weekday,
  type WorkScheduleCreateRequest,
  type WorkScheduleResponse,
} from "@/services/attendance";
import { branchApi, type BranchResponse } from "@/services/organization";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

type AttendanceTab =
  | "general"
  | "work_schedules"
  | "leave_types"
  | "locations";

const WEEKDAYS: { key: Weekday; label: string }[] = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
];

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50";

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function PencilIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div
      onClick={() => onChange(!checked)}
      className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 transition hover:border-primary/30 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:hover:border-[#22D3EE]/30"
    >
      <div>
        <div className="text-sm font-medium text-slate-900 dark:text-[#F1F5F9]">
          {label}
        </div>
        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {description}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked
            ? "bg-primary dark:bg-[#06B6D4]"
            : "bg-slate-300 dark:bg-white/[0.15]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export default function AttendanceSettingsPage() {
  const [activeTab, setActiveTab] = useState<AttendanceTab>("general");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [allSettings, setAllSettings] = useState<AttendanceSettingResponse[]>(
    [],
  );
  const [branchId, setBranchId] = useState("");
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [workSchedules, setWorkSchedules] = useState<WorkScheduleResponse[]>([]);
  const [showWsModal, setShowWsModal] = useState(false);
  const [editingWs, setEditingWs] = useState<WorkScheduleResponse | null>(null);
  const [savingWs, setSavingWs] = useState(false);
  const [wsBusyId, setWsBusyId] = useState<string | null>(null);
  const [wsName, setWsName] = useState("");
  const [wsStartTime, setWsStartTime] = useState("08:00");
  const [wsEndTime, setWsEndTime] = useState("17:00");
  const [wsBreakMinutes, setWsBreakMinutes] = useState("60");
  const [wsGraceMinutes, setWsGraceMinutes] = useState("15");
  const [wsWorkingDays, setWsWorkingDays] = useState<Weekday[]>([
    "mon",
    "tue",
    "wed",
    "thu",
    "fri",
  ]);
  const [wsDescription, setWsDescription] = useState("");
  const [wsActive, setWsActive] = useState(true);
  const [locations, setLocations] = useState<CheckInLocationResponse[]>([]);
  const [showLocModal, setShowLocModal] = useState(false);
  const [editingLoc, setEditingLoc] = useState<CheckInLocationResponse | null>(
    null,
  );
  const [savingLoc, setSavingLoc] = useState(false);
  const [locBusyId, setLocBusyId] = useState<string | null>(null);
  const [locName, setLocName] = useState("");
  const [locAddress, setLocAddress] = useState("");
  const [locLat, setLocLat] = useState("11.5564");
  const [locLng, setLocLng] = useState("104.9282");
  const [locRadius, setLocRadius] = useState("100");
  const [locBranchId, setLocBranchId] = useState("");
  const [locActive, setLocActive] = useState(true);

  // Leave Types inline management
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([]);
  const [newLeaveTypeName, setNewLeaveTypeName] = useState("");
  const [newLeaveTypeDesc, setNewLeaveTypeDesc] = useState("");
  const [newLeaveTypeDays, setNewLeaveTypeDays] = useState("18");
  const [newLeaveTypePaid, setNewLeaveTypePaid] = useState(true);
  const [newLeaveTypeAttachment, setNewLeaveTypeAttachment] = useState(false);
  const [addingLeaveType, setAddingLeaveType] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingName, setRenamingName] = useState("");
  const [renamingDesc, setRenamingDesc] = useState("");
  const [renamingDays, setRenamingDays] = useState("18");
  const [leaveTypeBusyId, setLeaveTypeBusyId] = useState<string | null>(null);

  // Attendance Setting fields
  const [defaultWorkScheduleId, setDefaultWorkScheduleId] = useState("");
  const [defaultGraceMinutes, setDefaultGraceMinutes] = useState("15");
  const [autoCheckOutEnabled, setAutoCheckOutEnabled] = useState(false);
  const [autoCheckOutTime, setAutoCheckOutTime] = useState("18:00");
  const [requireGps, setRequireGps] = useState(false);
  const [enforceGeofence, setEnforceGeofence] = useState(false);
  const [allowRemoteCheckIn, setAllowRemoteCheckIn] = useState(true);
  const [allowMobileCheckIn, setAllowMobileCheckIn] = useState(true);
  const [allowWebCheckIn, setAllowWebCheckIn] = useState(true);

  const applySettingToForm = useCallback(
    (s: AttendanceSettingResponse | null) => {
      if (!s) {
        setDefaultWorkScheduleId("");
        setDefaultGraceMinutes("15");
        setAutoCheckOutEnabled(false);
        setAutoCheckOutTime("18:00");
        setRequireGps(false);
        setEnforceGeofence(false);
        setAllowRemoteCheckIn(true);
        setAllowMobileCheckIn(true);
        setAllowWebCheckIn(true);
        return;
      }
      setDefaultWorkScheduleId(s.default_work_schedule_id ?? "");
      setDefaultGraceMinutes(String(s.default_grace_minutes));
      setAutoCheckOutEnabled(s.auto_check_out_enabled);
      setAutoCheckOutTime(
        s.auto_check_out_time ? s.auto_check_out_time.slice(0, 5) : "18:00",
      );
      setRequireGps(s.require_gps);
      setEnforceGeofence(s.enforce_geofence);
      setAllowRemoteCheckIn(s.allow_remote_check_in);
      setAllowMobileCheckIn(s.allow_mobile_check_in);
      setAllowWebCheckIn(s.allow_web_check_in);
    },
    [],
  );

  const existingSetting =
    allSettings.find((s) => (s.branch_id ?? "") === branchId) ?? null;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, wsRes, branchRes, ltRes, locRes] = await Promise.all([
        attendanceSettingApi.list({ limit: 100 }).catch(() => ({ data: [] })),
        workScheduleApi.list({ limit: 100 }).catch(() => ({ data: [] })),
        branchApi
          .list({ limit: 100, is_active: true })
          .catch(() => ({ data: [] })),
        leaveTypeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        checkInLocationApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      ]);
      const list = settingsRes.data ?? [];
      setAllSettings(list);
      setWorkSchedules(wsRes.data ?? []);
      setBranches(branchRes.data ?? []);
      setLeaveTypes(ltRes.data ?? []);
      setLocations(locRes.data ?? []);
      const initial = list.find((s) => !s.branch_id) ?? null;
      applySettingToForm(initial);
    } finally {
      setLoading(false);
    }
  }, [applySettingToForm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleBranchChange(nextBranchId: string) {
    setBranchId(nextBranchId);
    const match =
      allSettings.find((s) => (s.branch_id ?? "") === nextBranchId) ?? null;
    applySettingToForm(match);
  }

  async function handleSave() {
    const graceNum = Number(defaultGraceMinutes);
    if (Number.isNaN(graceNum) || graceNum < 0 || graceNum > 240) {
      toast.error(
        "Invalid grace minutes",
        "Default grace minutes must be between 0 and 240.",
      );
      return;
    }
    if (enforceGeofence && !requireGps) {
      toast.error(
        "GPS required",
        "Require GPS must be enabled when enforcing geofence.",
      );
      return;
    }
    if (autoCheckOutEnabled && !autoCheckOutTime) {
      toast.error(
        "Auto check-out time required",
        "Select a time when auto check-out is enabled.",
      );
      return;
    }

    setSaving(true);
    const payload: AttendanceSettingCreateRequest = {
      branch_id: branchId || null,
      default_work_schedule_id: defaultWorkScheduleId || null,
      default_grace_minutes: graceNum,
      auto_check_out_enabled: autoCheckOutEnabled,
      auto_check_out_time: autoCheckOutEnabled
        ? autoCheckOutTime.length === 5
          ? `${autoCheckOutTime}:00`
          : autoCheckOutTime
        : null,
      require_gps: requireGps,
      enforce_geofence: enforceGeofence,
      allow_remote_check_in: allowRemoteCheckIn,
      allow_mobile_check_in: allowMobileCheckIn,
      allow_web_check_in: allowWebCheckIn,
      is_active: true,
    };

    try {
      const res = existingSetting
        ? await attendanceSettingApi.update(existingSetting.id, payload)
        : await attendanceSettingApi.create(payload);
      setAllSettings((prev) =>
        existingSetting
          ? prev.map((s) => (s.id === existingSetting.id ? res.data : s))
          : [...prev, res.data],
      );
      applySettingToForm(res.data);
      toast.success("Attendance settings saved");
    } catch (err) {
      toast.error(
        "Save failed",
        err instanceof ApiError
          ? err.message
          : "Unable to save attendance settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  function openCreateLocation() {
    setEditingLoc(null);
    setLocName("");
    setLocAddress("");
    setLocLat("11.5564");
    setLocLng("104.9282");
    setLocRadius("100");
    setLocBranchId(branchId);
    setLocActive(true);
    setShowLocModal(true);
  }

  function openEditLocation(loc: CheckInLocationResponse) {
    setEditingLoc(loc);
    setLocName(loc.name);
    setLocAddress(loc.address ?? "");
    setLocLat(String(loc.latitude));
    setLocLng(String(loc.longitude));
    setLocRadius(String(loc.radius_meters));
    setLocBranchId(loc.branch_id ?? "");
    setLocActive(loc.is_active);
    setShowLocModal(true);
  }

  async function handleSaveLocation(e: FormEvent) {
    e.preventDefault();
    const trimmed = locName.trim();
    const lat = Number(locLat);
    const lng = Number(locLng);
    const radius = Number(locRadius);
    if (trimmed.length < 2) {
      toast.error("Invalid name", "Location name must be at least 2 characters.");
      return;
    }
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      toast.error("Invalid latitude", "Latitude must be between -90 and 90.");
      return;
    }
    if (Number.isNaN(lng) || lng < -180 || lng > 180) {
      toast.error("Invalid longitude", "Longitude must be between -180 and 180.");
      return;
    }
    if (Number.isNaN(radius) || radius < 10) {
      toast.error("Invalid radius", "Radius must be at least 10 meters.");
      return;
    }

    setSavingLoc(true);
    const payload: CheckInLocationCreateRequest = {
      name: trimmed,
      address: locAddress.trim() || null,
      latitude: lat,
      longitude: lng,
      radius_meters: radius,
      branch_id: locBranchId || null,
      is_active: locActive,
    };
    try {
      if (editingLoc) {
        const res = await checkInLocationApi.update(editingLoc.id, payload);
        setLocations((prev) =>
          prev.map((item) => (item.id === editingLoc.id ? res.data : item)),
        );
        toast.success("Location updated", res.data.name);
      } else {
        const res = await checkInLocationApi.create(payload);
        setLocations((prev) =>
          [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
        );
        toast.success("Location added", res.data.name);
      }
      setShowLocModal(false);
    } catch (err) {
      toast.error(
        "Save failed",
        err instanceof ApiError ? err.message : "Unable to save location.",
      );
    } finally {
      setSavingLoc(false);
    }
  }

  async function handleToggleLocationStatus(loc: CheckInLocationResponse) {
    setLocBusyId(loc.id);
    try {
      const res = await checkInLocationApi.update(loc.id, {
        is_active: !loc.is_active,
      });
      setLocations((prev) =>
        prev.map((item) => (item.id === loc.id ? res.data : item)),
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update location.",
      );
    } finally {
      setLocBusyId(null);
    }
  }

  async function handleDeleteLocation(loc: CheckInLocationResponse) {
    setLocBusyId(loc.id);
    try {
      await checkInLocationApi.remove(loc.id);
      setLocations((prev) => prev.filter((item) => item.id !== loc.id));
      toast.success("Location deleted", loc.name);
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete location.",
      );
    } finally {
      setLocBusyId(null);
    }
  }

  function openCreateSchedule() {
    setEditingWs(null);
    setWsName("");
    setWsStartTime("08:00");
    setWsEndTime("17:00");
    setWsBreakMinutes("60");
    setWsGraceMinutes("15");
    setWsWorkingDays(["mon", "tue", "wed", "thu", "fri"]);
    setWsDescription("");
    setWsActive(true);
    setShowWsModal(true);
  }

  function openEditSchedule(ws: WorkScheduleResponse) {
    setEditingWs(ws);
    setWsName(ws.name);
    setWsStartTime(ws.start_time.slice(0, 5));
    setWsEndTime(ws.end_time.slice(0, 5));
    setWsBreakMinutes(String(ws.break_minutes));
    setWsGraceMinutes(String(ws.grace_late_minutes));
    setWsWorkingDays(ws.working_days ?? ["mon", "tue", "wed", "thu", "fri"]);
    setWsDescription(ws.description ?? "");
    setWsActive(ws.is_active);
    setShowWsModal(true);
  }

  function toggleWorkingDay(day: Weekday) {
    setWsWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  }

  async function handleSaveSchedule(e: FormEvent) {
    e.preventDefault();
    const trimmed = wsName.trim();
    if (trimmed.length < 2) {
      toast.error("Invalid name", "Schedule name must be at least 2 characters.");
      return;
    }
    if (!wsStartTime || !wsEndTime) {
      toast.error("Time required", "Start and end time are required.");
      return;
    }
    if (wsWorkingDays.length === 0) {
      toast.error("Working days required", "Select at least one working day.");
      return;
    }
    setSavingWs(true);
    const payload: WorkScheduleCreateRequest = {
      name: trimmed,
      description: wsDescription.trim() || null,
      start_time: wsStartTime.length === 5 ? `${wsStartTime}:00` : wsStartTime,
      end_time: wsEndTime.length === 5 ? `${wsEndTime}:00` : wsEndTime,
      break_minutes: Number(wsBreakMinutes) || 0,
      grace_late_minutes: Number(wsGraceMinutes) || 0,
      working_days: wsWorkingDays,
      is_active: wsActive,
    };
    try {
      if (editingWs) {
        const res = await workScheduleApi.update(editingWs.id, payload);
        setWorkSchedules((prev) =>
          prev.map((item) => (item.id === editingWs.id ? res.data : item)),
        );
        toast.success("Work schedule updated", res.data.name);
      } else {
        const res = await workScheduleApi.create(payload);
        setWorkSchedules((prev) =>
          [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
        );
        toast.success("Work schedule created", res.data.name);
      }
      setShowWsModal(false);
    } catch (err) {
      toast.error(
        "Save failed",
        err instanceof ApiError ? err.message : "Unable to save work schedule.",
      );
    } finally {
      setSavingWs(false);
    }
  }

  async function handleToggleScheduleStatus(ws: WorkScheduleResponse) {
    setWsBusyId(ws.id);
    try {
      const res = await workScheduleApi.update(ws.id, {
        is_active: !ws.is_active,
      });
      setWorkSchedules((prev) =>
        prev.map((item) => (item.id === ws.id ? res.data : item)),
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update schedule.",
      );
    } finally {
      setWsBusyId(null);
    }
  }

  async function handleDeleteSchedule(ws: WorkScheduleResponse) {
    setWsBusyId(ws.id);
    try {
      await workScheduleApi.remove(ws.id);
      setWorkSchedules((prev) => prev.filter((item) => item.id !== ws.id));
      toast.success("Work schedule deleted", ws.name);
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete schedule.",
      );
    } finally {
      setWsBusyId(null);
    }
  }

  async function handleAddLeaveType() {
    const trimmed = newLeaveTypeName.trim();
    const daysNum = Number(newLeaveTypeDays);
    if (trimmed.length < 2) {
      toast.error("Invalid name", "Leave type name must be at least 2 characters.");
      return;
    }
    if (Number.isNaN(daysNum) || daysNum < 0) {
      toast.error("Invalid days", "Default days per year must be 0 or greater.");
      return;
    }
    setAddingLeaveType(true);
    try {
      const res = await leaveTypeApi.create({
        name: trimmed,
        description: newLeaveTypeDesc.trim() || null,
        default_days_per_year: daysNum,
        is_paid: newLeaveTypePaid,
        requires_attachment: newLeaveTypeAttachment,
        is_active: true,
      });
      setLeaveTypes((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setNewLeaveTypeName("");
      setNewLeaveTypeDesc("");
      toast.success("Leave type created", res.data.name);
    } catch (err) {
      toast.error(
        "Create failed",
        err instanceof ApiError ? err.message : "Unable to create leave type.",
      );
    } finally {
      setAddingLeaveType(false);
    }
  }

  async function handleSaveRename(lt: LeaveTypeResponse) {
    const trimmed = renamingName.trim();
    const nextDesc = renamingDesc.trim() || null;
    const daysNum = Number(renamingDays);
    if (trimmed.length < 2) {
      toast.error("Invalid name", "Leave type name must be at least 2 characters.");
      return;
    }
    if (Number.isNaN(daysNum) || daysNum < 0) {
      toast.error("Invalid days", "Default days per year must be 0 or greater.");
      return;
    }
    if (
      trimmed === lt.name &&
      nextDesc === (lt.description ?? null) &&
      daysNum === Number(lt.default_days_per_year)
    ) {
      setRenamingId(null);
      return;
    }
    setLeaveTypeBusyId(lt.id);
    try {
      const res = await leaveTypeApi.update(lt.id, {
        name: trimmed,
        description: nextDesc,
        default_days_per_year: daysNum,
      });
      setLeaveTypes((prev) =>
        prev.map((item) => (item.id === lt.id ? res.data : item)),
      );
      setRenamingId(null);
      toast.success("Leave type updated", res.data.name);
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update leave type.",
      );
    } finally {
      setLeaveTypeBusyId(null);
    }
  }

  async function handleToggleLeaveTypeAttachment(lt: LeaveTypeResponse) {
    setLeaveTypeBusyId(lt.id);
    try {
      const res = await leaveTypeApi.update(lt.id, {
        requires_attachment: !lt.requires_attachment,
      });
      setLeaveTypes((prev) =>
        prev.map((item) => (item.id === lt.id ? res.data : item)),
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError
          ? err.message
          : "Unable to update attachment rule.",
      );
    } finally {
      setLeaveTypeBusyId(null);
    }
  }

  async function handleToggleLeaveTypePaid(lt: LeaveTypeResponse) {
    setLeaveTypeBusyId(lt.id);
    try {
      const res = await leaveTypeApi.update(lt.id, { is_paid: !lt.is_paid });
      setLeaveTypes((prev) =>
        prev.map((item) => (item.id === lt.id ? res.data : item)),
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update paid status.",
      );
    } finally {
      setLeaveTypeBusyId(null);
    }
  }

  async function handleToggleLeaveTypeStatus(lt: LeaveTypeResponse) {
    setLeaveTypeBusyId(lt.id);
    try {
      const res = await leaveTypeApi.update(lt.id, { is_active: !lt.is_active });
      setLeaveTypes((prev) =>
        prev.map((item) => (item.id === lt.id ? res.data : item)),
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update status.",
      );
    } finally {
      setLeaveTypeBusyId(null);
    }
  }

  async function handleDeleteLeaveType(lt: LeaveTypeResponse) {
    setLeaveTypeBusyId(lt.id);
    try {
      await leaveTypeApi.remove(lt.id);
      setLeaveTypes((prev) => prev.filter((item) => item.id !== lt.id));
      toast.success("Leave type deleted", lt.name);
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete leave type.",
      );
    } finally {
      setLeaveTypeBusyId(null);
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/attendance"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Attendance
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            Settings
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-56">
            <Select
              ariaLabel="Branch Scope"
              size="sm"
              value={branchId}
              onChange={handleBranchChange}
              options={[
                { value: "", label: "Company-wide Default" },
                ...branches.map((b) => ({
                  value: b.id,
                  label: `${b.code} — ${b.name}`,
                })),
              ]}
            />
          </div>
          <Link
            href="/organization/branch"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-300"
          >
            Branches
          </Link>
          <button
            type="button"
            disabled={loading || saving}
            onClick={() => applySettingToForm(existingSetting)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            <span>×</span>
            <span>Discard</span>
          </button>
          <button
            type="button"
            disabled={loading || saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>
        </div>
      </div>

      {/* Main Settings Surface */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Header with Icon */}
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              Attendance Settings
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              The defaults every shift, check-in, and attendance policy falls back to — set here once.
            </p>
          </div>
        </div>

        {/* Underlined Tabs */}
        <div className="mt-6 flex flex-wrap gap-1 border-b border-slate-200/80 dark:border-white/[0.08]">
          {[
            { id: "general" as const, label: "General & Check-in" },
            {
              id: "work_schedules" as const,
              label: "Work Schedules",
              count: workSchedules.length,
            },
            {
              id: "leave_types" as const,
              label: "Leave Types",
              count: leaveTypes.length,
            },
            {
              id: "locations" as const,
              label: "Check-in Locations",
              count: locations.length,
            },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative -mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                  isActive
                    ? "border-primary text-primary dark:border-[#22D3EE] dark:text-[#22D3EE]"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      isActive
                        ? "bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]"
                        : "bg-slate-100 text-slate-500 dark:bg-white/[0.08] dark:text-slate-400"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="mt-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-12 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]"
              />
            ))}
          </div>
        ) : activeTab === "general" ? (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Default Work Schedule
                </label>
                <Select
                  ariaLabel="Default Work Schedule"
                  value={defaultWorkScheduleId}
                  onChange={setDefaultWorkScheduleId}
                  placeholder="Select default schedule (optional)"
                  options={[
                    { value: "", label: "None" },
                    ...workSchedules
                      .filter((ws) => ws.is_active)
                      .map((ws) => ({
                        value: ws.id,
                        label: ws.name,
                      })),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Default Late Grace (minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={defaultGraceMinutes}
                  onChange={(e) => setDefaultGraceMinutes(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="space-y-3">
              <ToggleRow
                label="Auto Check-Out"
                description="Automatically check out employees who forget to clock out by the cutoff time."
                checked={autoCheckOutEnabled}
                onChange={setAutoCheckOutEnabled}
              />
              {autoCheckOutEnabled && (
                <div className="space-y-1.5 pl-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Auto Check-Out Time
                  </label>
                  <input
                    type="time"
                    value={autoCheckOutTime}
                    onChange={(e) => setAutoCheckOutTime(e.target.value)}
                    className={`${INPUT_CLASS} max-w-xs`}
                  />
                </div>
              )}

              <ToggleRow
                label="Require GPS Coordinates"
                description="Require employees to share GPS coordinates when clocking in or out."
                checked={requireGps}
                onChange={(checked) => {
                  setRequireGps(checked);
                  if (!checked) setEnforceGeofence(false);
                }}
              />
              <ToggleRow
                label="Enforce Office Geofence"
                description="Block check-ins outside configured check-in location radiuses."
                checked={enforceGeofence}
                onChange={(checked) => {
                  setEnforceGeofence(checked);
                  if (checked) setRequireGps(true);
                }}
              />
              <ToggleRow
                label="Allow Remote Check-In"
                description="Allow employees to check in remotely outside office locations."
                checked={allowRemoteCheckIn}
                onChange={setAllowRemoteCheckIn}
              />
              <ToggleRow
                label="Allow Mobile Check-In"
                description="Permit attendance check-ins from mobile devices."
                checked={allowMobileCheckIn}
                onChange={setAllowMobileCheckIn}
              />
              <ToggleRow
                label="Allow Web Check-In"
                description="Permit attendance check-ins from the web portal."
                checked={allowWebCheckIn}
                onChange={setAllowWebCheckIn}
              />
            </div>
          </div>
        ) : activeTab === "work_schedules" ? (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure shift timings, break durations, late grace, and working days.
              </p>
              <button
                type="button"
                onClick={openCreateSchedule}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-primary/90"
              >
                + Add Schedule
              </button>
            </div>
            {workSchedules.length === 0 ? (
              <div className="rounded-xl border border-slate-200/80 p-8 text-center text-xs text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                No work schedules configured yet. Click &quot;+ Add Schedule&quot; to create one.
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Schedule</th>
                      <th className="px-4 py-3 font-medium">Shift Hours</th>
                      <th className="px-4 py-3 font-medium">Break / Grace</th>
                      <th className="px-4 py-3 font-medium">Working Days</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="w-24 px-4 py-3 font-medium" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {workSchedules.map((ws) => {
                      const isBusy = wsBusyId === ws.id;
                      return (
                        <tr
                          key={ws.id}
                          className="group transition hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                                {ws.code}
                              </span>
                              <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                                {ws.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                            {ws.start_time.slice(0, 5)} → {ws.end_time.slice(0, 5)}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                            {ws.break_minutes}m break · {ws.grace_late_minutes}m grace
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {(ws.working_days ?? []).map((d) => (
                                <span
                                  key={d}
                                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600 dark:bg-white/[0.08] dark:text-slate-300"
                                >
                                  {d}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleScheduleStatus(ws)}
                              className="cursor-pointer disabled:opacity-60"
                            >
                              {ws.is_active ? (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400">
                                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                  Inactive
                                </span>
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                              <button
                                type="button"
                                aria-label={`Edit ${ws.name}`}
                                disabled={isBusy}
                                onClick={() => openEditSchedule(ws)}
                                className="rounded p-1.5 text-slate-400 transition hover:bg-[#EAF5FE] hover:text-[#0D87FF] dark:hover:bg-[#22D3EE]/10 dark:hover:text-[#22D3EE]"
                              >
                                <PencilIcon />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${ws.name}`}
                                disabled={isBusy}
                                onClick={() => handleDeleteSchedule(ws)}
                                className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === "leave_types" ? (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure leave types, allowances, paid status, and attachment rules.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newLeaveTypeName}
                  onChange={(e) => setNewLeaveTypeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddLeaveType();
                    }
                  }}
                  placeholder="Leave type name..."
                  className="h-9 w-44 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={newLeaveTypeDesc}
                  onChange={(e) => setNewLeaveTypeDesc(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddLeaveType();
                    }
                  }}
                  placeholder="Description (optional)..."
                  className="h-9 w-48 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                />
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={newLeaveTypeDays}
                  onChange={(e) => setNewLeaveTypeDays(e.target.value)}
                  aria-label="Default days per year"
                  className="h-9 w-20 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                />
                <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={newLeaveTypePaid}
                    onChange={(e) => setNewLeaveTypePaid(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Paid
                </label>
                <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={newLeaveTypeAttachment}
                    onChange={(e) => setNewLeaveTypeAttachment(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Attachment
                </label>
                <button
                  type="button"
                  disabled={addingLeaveType}
                  onClick={handleAddLeaveType}
                  className="h-9 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {addingLeaveType ? "Adding..." : "+ Add"}
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 text-right font-medium">Days / yr</th>
                    <th className="px-4 py-3 font-medium">Paid</th>
                    <th className="px-4 py-3 font-medium">Attachment</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                    <th className="w-24 px-4 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {leaveTypes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        No leave types yet. Add one above.
                      </td>
                    </tr>
                  ) : (
                    leaveTypes.map((lt) => {
                      const isRenaming = renamingId === lt.id;
                      const isBusy = leaveTypeBusyId === lt.id;
                      return (
                        <tr
                          key={lt.id}
                          className="group transition hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-4 py-2.5">
                            {isRenaming ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  aria-label={`Rename ${lt.name}`}
                                  autoFocus
                                  disabled={isBusy}
                                  value={renamingName}
                                  onChange={(e) => setRenamingName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleSaveRename(lt);
                                    } else if (e.key === "Escape") {
                                      setRenamingId(null);
                                    }
                                  }}
                                  className="h-8 w-48 rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                                />
                                <button
                                  type="button"
                                  aria-label="Save"
                                  disabled={isBusy}
                                  onClick={() => handleSaveRename(lt)}
                                  className="rounded p-1.5 text-emerald-600 transition hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                                >
                                  <CheckIcon />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Cancel"
                                  disabled={isBusy}
                                  onClick={() => setRenamingId(null)}
                                  className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                                >
                                  <CloseIcon />
                                </button>
                              </div>
                            ) : (
                              <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                                {lt.name}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">
                            {isRenaming ? (
                              <input
                                aria-label={`Description for ${lt.name}`}
                                disabled={isBusy}
                                value={renamingDesc}
                                onChange={(e) => setRenamingDesc(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleSaveRename(lt);
                                  } else if (e.key === "Escape") {
                                    setRenamingId(null);
                                  }
                                }}
                                placeholder="Optional description..."
                                className="h-8 w-full max-w-xs rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                              />
                            ) : (
                              <span className="block max-w-xs truncate text-xs">
                                {lt.description ?? "—"}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {isRenaming ? (
                              <input
                                type="number"
                                min={0}
                                step="0.5"
                                disabled={isBusy}
                                value={renamingDays}
                                onChange={(e) => setRenamingDays(e.target.value)}
                                className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-right text-sm text-slate-900 outline-none focus:border-[#0D87FF] dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                              />
                            ) : (
                              lt.default_days_per_year
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleLeaveTypePaid(lt)}
                              className="cursor-pointer disabled:opacity-60"
                            >
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                  lt.is_paid
                                    ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
                                    : "border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400"
                                }`}
                              >
                                {lt.is_paid ? "Paid" : "Unpaid"}
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleLeaveTypeAttachment(lt)}
                              className="cursor-pointer disabled:opacity-60"
                            >
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                  lt.requires_attachment
                                    ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                                    : "border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400"
                                }`}
                              >
                                {lt.requires_attachment ? "Required" : "Optional"}
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleLeaveTypeStatus(lt)}
                              className="cursor-pointer disabled:opacity-60"
                            >
                              {lt.is_active ? (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400">
                                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                  Inactive
                                </span>
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-500 dark:text-slate-400">
                            {formatShortDate(lt.created_at)}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                              {!isRenaming && (
                                <button
                                  type="button"
                                  aria-label={`Rename ${lt.name}`}
                                  disabled={isBusy}
                                  onClick={() => {
                                    setRenamingId(lt.id);
                                    setRenamingName(lt.name);
                                    setRenamingDesc(lt.description ?? "");
                                    setRenamingDays(String(lt.default_days_per_year));
                                  }}
                                  className="rounded p-1.5 text-slate-400 transition hover:bg-[#EAF5FE] hover:text-[#0D87FF] dark:hover:bg-[#22D3EE]/10 dark:hover:text-[#22D3EE]"
                                >
                                  <PencilIcon />
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Delete ${lt.name}`}
                                disabled={isBusy}
                                onClick={() => handleDeleteLeaveType(lt)}
                                className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Office GPS geofences and allowed check-in coordinates.
              </p>
              <button
                type="button"
                onClick={openCreateLocation}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-primary/90"
              >
                + Add Location
              </button>
            </div>
            {locations.length === 0 ? (
              <div className="rounded-xl border border-slate-200/80 p-8 text-center text-xs text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                No check-in locations configured yet. Click &quot;+ Add Location&quot; to create one.
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Location</th>
                      <th className="px-4 py-3 font-medium">Coordinates</th>
                      <th className="px-4 py-3 text-right font-medium">Radius</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="w-24 px-4 py-3 font-medium" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {locations.map((loc) => {
                      const isBusy = locBusyId === loc.id;
                      return (
                        <tr
                          key={loc.id}
                          className="group transition hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-4 py-2.5">
                            <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                              {loc.name}
                            </div>
                            {loc.address && (
                              <div className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                                {loc.address}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                            {loc.latitude}, {loc.longitude}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {loc.radius_meters}m
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleLocationStatus(loc)}
                              className="cursor-pointer disabled:opacity-60"
                            >
                              {loc.is_active ? (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400">
                                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                  Inactive
                                </span>
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                              <button
                                type="button"
                                aria-label={`Edit ${loc.name}`}
                                disabled={isBusy}
                                onClick={() => openEditLocation(loc)}
                                className="rounded p-1.5 text-slate-400 transition hover:bg-[#EAF5FE] hover:text-[#0D87FF] dark:hover:bg-[#22D3EE]/10 dark:hover:text-[#22D3EE]"
                              >
                                ✎
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${loc.name}`}
                                disabled={isBusy}
                                onClick={() => handleDeleteLocation(loc)}
                                className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Check-in Location Modal */}
      {showLocModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowLocModal(false)}
        >
          <form
            noValidate
            onSubmit={handleSaveLocation}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {editingLoc ? "Edit Check-in Location" : "Add Check-in Location"}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLocModal(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLoc}
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-60"
                >
                  {savingLoc ? "Saving..." : "Save Location"}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Location Name *
                </label>
                <input
                  type="text"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="e.g. Phnom Penh HQ"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Latitude *
                </label>
                <input
                  type="number"
                  step="any"
                  value={locLat}
                  onChange={(e) => setLocLat(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Longitude *
                </label>
                <input
                  type="number"
                  step="any"
                  value={locLng}
                  onChange={(e) => setLocLng(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Radius (meters) *
                </label>
                <input
                  type="number"
                  min={10}
                  value={locRadius}
                  onChange={(e) => setLocRadius(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Branch
                </label>
                <Select
                  ariaLabel="Location Branch"
                  value={locBranchId}
                  onChange={setLocBranchId}
                  options={[
                    { value: "", label: "All Branches" },
                    ...branches.map((b) => ({
                      value: b.id,
                      label: `${b.code} — ${b.name}`,
                    })),
                  ]}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Address
                </label>
                <input
                  type="text"
                  value={locAddress}
                  onChange={(e) => setLocAddress(e.target.value)}
                  placeholder="Optional street address..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={locActive}
                    onChange={(e) => setLocActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active check-in location
                </label>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Work Schedule Modal */}
      {showWsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowWsModal(false)}
        >
          <form
            noValidate
            onSubmit={handleSaveSchedule}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {editingWs ? `Edit Work Schedule (${editingWs.code})` : "Add Work Schedule"}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowWsModal(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingWs}
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-60"
                >
                  {savingWs ? "Saving..." : "Save Schedule"}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Schedule Name *
                </label>
                <input
                  type="text"
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  placeholder="e.g. Standard Office Shift"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Start Time *
                </label>
                <input
                  type="time"
                  value={wsStartTime}
                  onChange={(e) => setWsStartTime(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  End Time *
                </label>
                <input
                  type="time"
                  value={wsEndTime}
                  onChange={(e) => setWsEndTime(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Break (minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  value={wsBreakMinutes}
                  onChange={(e) => setWsBreakMinutes(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Late Grace (minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  value={wsGraceMinutes}
                  onChange={(e) => setWsGraceMinutes(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Working Days *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((d) => {
                    const active = wsWorkingDays.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => toggleWorkingDay(d.key)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-300"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <input
                  type="text"
                  value={wsDescription}
                  onChange={(e) => setWsDescription(e.target.value)}
                  placeholder="Optional schedule description..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={wsActive}
                    onChange={(e) => setWsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active work schedule
                </label>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
