"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EmployeeForm } from "@/features/employee";
import { employeeApi, type EmployeeCreateRequest } from "@/services/employee";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

export default function NewEmployeePage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(payload: EmployeeCreateRequest) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await employeeApi.create(payload);
      toast.success("Employee created", "The employee record has been added.");
      if (res.data?.id) {
        router.push(`/employee/${res.data.id}`);
      } else {
        router.push("/employee/list");
      }
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Failed to create employee.";
      setError(message);
      toast.error("Create failed", message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <Link
            href="/employee"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Employees
          </Link>
          <span>/</span>
          <span className="text-primary dark:text-[#22D3EE]">New Employee</span>
        </div>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Add New Employee
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Create a new employee record. Employee code is generated
          automatically.
        </p>
      </div>

      <EmployeeForm
        mode="create"
        submitting={submitting}
        error={error}
        onSubmit={handleCreate}
      />
    </div>
  );
}
