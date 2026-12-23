"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Select } from "@/components/ui/Select";
import { toast } from "@/stores/useToastStore";
import { authApi, type AuthAccountResponse } from "@/services/auth";
import { positionApi, type PositionResponse } from "@/services/position";
import {
  employeeTypeApi,
  type EmployeeCreateRequest,
  type EmployeeResponse,
  type EmployeeStatus,
  type EmployeeTypeResponse,
  type EmploymentType,
  type Gender,
} from "@/services/employee";
import { ApiError } from "@/types/api.types";

const GENDER_OPTIONS: Gender[] = ["male", "female", "other"];
const EMPLOYMENT_TYPES: EmploymentType[] = [
  "full_time",
  "part_time",
  "contract",
  "intern",
];
const STATUS_OPTIONS: EmployeeStatus[] = [
  "active",
  "on_leave",
  "probation",
  "terminated",
  "resigned",
];

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50";

interface EmployeeFormProps {
  mode: "create" | "edit";
  initialData?: EmployeeResponse;
  submitting: boolean;
  error: string | null;
  onSubmit: (
    payload: EmployeeCreateRequest & { is_active?: boolean },
  ) => Promise<void>;
}

export function EmployeeForm({
  mode,
  initialData,
  submitting,
  error,
  onSubmit,
}: EmployeeFormProps) {
  const [authAccountId, setAuthAccountId] = useState(
    initialData?.auth_account_id ?? "",
  );
  const [accounts, setAccounts] = useState<AuthAccountResponse[]>([]);
  const [positions, setPositions] = useState<PositionResponse[]>([]);
  const [employeeTypes, setEmployeeTypes] = useState<EmployeeTypeResponse[]>(
    [],
  );
  const [showNewType, setShowNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [creatingType, setCreatingType] = useState(false);
  const [typeError, setTypeError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState(initialData?.first_name ?? "");
  const [lastName, setLastName] = useState(initialData?.last_name ?? "");
  const [email, setEmail] = useState(initialData?.email ?? "");
  const [phoneNumber, setPhoneNumber] = useState(
    initialData?.phone_number ?? "",
  );
  const [gender, setGender] = useState<Gender | "">(initialData?.gender ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(
    initialData?.date_of_birth ?? "",
  );
  const [hireDate, setHireDate] = useState(
    initialData?.hire_date ?? new Date().toISOString().slice(0, 10),
  );
  const [positionId, setPositionId] = useState(initialData?.position_id ?? "");
  const [employeeTypeId, setEmployeeTypeId] = useState(
    initialData?.employee_type_id ?? "",
  );
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    initialData?.employment_type ?? "full_time",
  );
  const [status, setStatus] = useState<EmployeeStatus>(
    initialData?.status ?? "active",
  );
  const [address, setAddress] = useState(initialData?.address ?? "");
  const [isActive, setIsActive] = useState(initialData?.is_active ?? true);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"firstName" | "lastName" | "email" | "hireDate", string>>>({});

  useEffect(() => {
    let active = true;
    authApi
      .listAccounts()
      .then((data) => {
        if (active) setAccounts(data);
      })
      .catch(() => {
        // Optional field: ignore if account list is unavailable
      });
    positionApi
      .list({ is_active: true })
      .then((res) => {
        if (active) setPositions(res.data ?? []);
      })
      .catch(() => {
        // Optional field: ignore if positions list is unavailable
      });
    employeeTypeApi
      .list({ is_active: true })
      .then((res) => {
        if (active) setEmployeeTypes(res.data ?? []);
      })
      .catch(() => {
        // Optional field: ignore if employee types list is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateEmployeeType() {
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    setCreatingType(true);
    setTypeError(null);
    try {
      const res = await employeeTypeApi.create({ name: trimmed });
      if (res.data) {
        setEmployeeTypes((prev) => [...prev, res.data]);
        setEmployeeTypeId(res.data.id);
        toast.success("Employee type created", res.data.name);
      }
      setNewTypeName("");
      setShowNewType(false);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Failed to create employee type.";
      setTypeError(message);
      toast.error("Create failed", message);
    } finally {
      setCreatingType(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errors: Partial<
      Record<"firstName" | "lastName" | "email" | "hireDate", string>
    > = {};

    if (!firstName.trim()) {
      errors.firstName = "Required";
    }
    if (!lastName.trim()) {
      errors.lastName = "Required";
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = "Required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "Invalid email";
    }
    if (!hireDate) {
      errors.hireDate = "Required";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    await onSubmit({
      auth_account_id: authAccountId || null,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: trimmedEmail,
      phone_number: phoneNumber.trim() || null,
      gender: gender || null,
      date_of_birth: dateOfBirth || null,
      hire_date: hireDate,
      position_id: positionId || null,
      employee_type_id: employeeTypeId || null,
      employment_type: employmentType,
      status,
      address: address.trim() || null,
      ...(mode === "edit" ? { is_active: isActive } : {}),
    });
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            {mode === "create" ? "Employee Details" : "Edit Employee"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === "create"
              ? "Fill in the required fields marked with *."
              : "Update employee information and save your changes."}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/employee/list"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            {submitting
              ? "Saving..."
              : mode === "create"
                ? "Create Employee"
                : "Save Changes"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            className={`block text-xs font-medium ${
              fieldErrors.firstName
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-700 dark:text-slate-300"
            }`}
          >
            First Name *
            {fieldErrors.firstName && (
              <span className="ml-1.5 font-normal">
                ({fieldErrors.firstName})
              </span>
            )}
          </label>
          <input
            type="text"
            value={firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              if (fieldErrors.firstName) {
                setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
              }
            }}
            placeholder="Sok"
            className={`${INPUT_CLASS} ${
              fieldErrors.firstName
                ? "border-rose-400 focus:border-rose-500 dark:border-rose-500/60 dark:focus:border-rose-400"
                : ""
            }`}
          />
        </div>

        <div className="space-y-1.5">
          <label
            className={`block text-xs font-medium ${
              fieldErrors.lastName
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-700 dark:text-slate-300"
            }`}
          >
            Last Name *
            {fieldErrors.lastName && (
              <span className="ml-1.5 font-normal">
                ({fieldErrors.lastName})
              </span>
            )}
          </label>
          <input
            type="text"
            value={lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              if (fieldErrors.lastName) {
                setFieldErrors((prev) => ({ ...prev, lastName: undefined }));
              }
            }}
            placeholder="Dara"
            className={`${INPUT_CLASS} ${
              fieldErrors.lastName
                ? "border-rose-400 focus:border-rose-500 dark:border-rose-500/60 dark:focus:border-rose-400"
                : ""
            }`}
          />
        </div>

        <div className="space-y-1.5">
          <label
            className={`block text-xs font-medium ${
              fieldErrors.email
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-700 dark:text-slate-300"
            }`}
          >
            Work Email *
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
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            placeholder="sok.dara@company.com"
            className={`${INPUT_CLASS} ${
              fieldErrors.email
                ? "border-rose-400 focus:border-rose-500 dark:border-rose-500/60 dark:focus:border-rose-400"
                : ""
            }`}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Phone Number
          </label>
          <input
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="+85512345678"
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Gender
          </label>
          <Select
            ariaLabel="Gender"
            value={gender}
            onChange={(val) => setGender(val as Gender | "")}
            capitalize
            placeholder="Not specified"
            options={[
              { value: "", label: "Not specified" },
              ...GENDER_OPTIONS.map((g) => ({ value: g, label: g })),
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Date of Birth
          </label>
          <input
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label
            className={`block text-xs font-medium ${
              fieldErrors.hireDate
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-700 dark:text-slate-300"
            }`}
          >
            Hire Date *
            {fieldErrors.hireDate && (
              <span className="ml-1.5 font-normal">
                ({fieldErrors.hireDate})
              </span>
            )}
          </label>
          <input
            type="date"
            value={hireDate}
            onChange={(e) => {
              setHireDate(e.target.value);
              if (fieldErrors.hireDate) {
                setFieldErrors((prev) => ({ ...prev, hireDate: undefined }));
              }
            }}
            className={`${INPUT_CLASS} ${
              fieldErrors.hireDate
                ? "border-rose-400 focus:border-rose-500 dark:border-rose-500/60 dark:focus:border-rose-400"
                : ""
            }`}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Position
          </label>
          <Select
            ariaLabel="Position"
            value={positionId}
            onChange={setPositionId}
            placeholder="Select position"
            options={[
              { value: "", label: "Select position" },
              ...positions.map((pos) => ({ value: pos.id, label: pos.name })),
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Employee Type
          </label>
          <div className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              <Select
                ariaLabel="Employee Type"
                value={employeeTypeId}
                onChange={setEmployeeTypeId}
                placeholder="Select employee type"
                options={[
                  { value: "", label: "Select employee type" },
                  ...employeeTypes.map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setShowNewType((v) => !v);
                setTypeError(null);
              }}
              title="Create employee type"
              aria-label="Create employee type"
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/10 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#22D3EE]"
            >
              {showNewType ? "×" : "+"}
            </button>
          </div>

          {showNewType && (
            <div className="mt-1.5 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-white/[0.08] dark:bg-[#080F1F]">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreateEmployeeType();
                    }
                  }}
                  placeholder="New type name..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-primary dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9]"
                />
                <button
                  type="button"
                  disabled={creatingType || !newTypeName.trim()}
                  onClick={handleCreateEmployeeType}
                  className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-50"
                >
                  {creatingType ? "..." : "Add"}
                </button>
              </div>
              {typeError && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  {typeError}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Contract Type
          </label>
          <Select
            ariaLabel="Contract Type"
            value={employmentType}
            onChange={(val) => setEmploymentType(val as EmploymentType)}
            capitalize
            options={EMPLOYMENT_TYPES.map((t) => ({
              value: t,
              label: t.replace(/_/g, " "),
            }))}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Status
          </label>
          <Select
            ariaLabel="Status"
            value={status}
            onChange={(val) => setStatus(val as EmployeeStatus)}
            capitalize
            options={STATUS_OPTIONS.map((s) => ({
              value: s,
              label: s.replace(/_/g, " "),
            }))}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Linked Auth Account (optional)
          </label>
          <Select
            ariaLabel="Linked Auth Account"
            value={authAccountId}
            onChange={setAuthAccountId}
            placeholder="Not linked"
            options={[
              { value: "", label: "Not linked" },
              ...accounts.map((acc) => ({
                value: acc.id,
                label: `${acc.email ?? acc.username ?? acc.id} (${acc.role})`,
              })),
            ]}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Address
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Phnom Penh, Cambodia"
            className={INPUT_CLASS}
          />
        </div>

        {mode === "edit" && (
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            Account active
          </label>
        )}
      </div>
    </form>
  );
}
