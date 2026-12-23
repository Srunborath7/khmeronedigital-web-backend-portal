"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Select } from "@/components/ui/Select";
import {
  brandApi,
  categoryApi,
  inventorySettingApi,
  unitApi,
  type BrandResponse,
  type CategoryResponse,
  type CostingMethod,
  type InventorySettingCreateRequest,
  type InventorySettingResponse,
  type UnitResponse,
} from "@/services/inventory";
import {
  branchApi,
  warehouseApi,
  type BranchResponse,
  type WarehouseResponse,
} from "@/services/organization";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

type InventoryTab = "categories" | "brands" | "units" | "stock" | "sku_barcode" | "tracking";

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50";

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

interface InlineCatalogItem {
  id: string;
  name: string;
  symbol?: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

interface InlineCatalogSectionProps {
  singularLabel: string;
  subtitle: string;
  namePlaceholder: string;
  emptyText: string;
  showSymbol?: boolean;
  items: InlineCatalogItem[];
  onCreate: (
    name: string,
    description: string | null,
    symbol?: string,
  ) => Promise<void>;
  onUpdate: (
    item: InlineCatalogItem,
    name: string,
    description: string | null,
    symbol?: string,
  ) => Promise<void>;
  onToggleStatus: (item: InlineCatalogItem) => Promise<void>;
  onDelete: (item: InlineCatalogItem) => Promise<void>;
}

function InlineCatalogSection({
  singularLabel,
  subtitle,
  namePlaceholder,
  emptyText,
  showSymbol = false,
  items,
  onCreate,
  onUpdate,
  onToggleStatus,
  onDelete,
}: InlineCatalogSectionProps) {
  const [newName, setNewName] = useState("");
  const [newSymbol, setNewSymbol] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingSymbol, setEditingSymbol] = useState("");
  const [editingDesc, setEditingDesc] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleAdd() {
    const trimmed = newName.trim();
    const trimmedSymbol = newSymbol.trim();
    if (trimmed.length < (showSymbol ? 1 : 2)) {
      toast.error(
        "Invalid name",
        `${singularLabel} name must be at least ${showSymbol ? 1 : 2} character${showSymbol ? "" : "s"}.`,
      );
      return;
    }
    if (showSymbol && !trimmedSymbol) {
      toast.error("Invalid symbol", "Unit symbol is required (e.g. kg, pcs).");
      return;
    }
    setAdding(true);
    try {
      await onCreate(
        trimmed,
        newDesc.trim() || null,
        showSymbol ? trimmedSymbol : undefined,
      );
      setNewName("");
      setNewSymbol("");
      setNewDesc("");
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit(item: InlineCatalogItem) {
    const trimmed = editingName.trim();
    const trimmedSymbol = editingSymbol.trim();
    const nextDesc = editingDesc.trim() || null;
    if (trimmed.length < (showSymbol ? 1 : 2)) {
      toast.error(
        "Invalid name",
        `${singularLabel} name must be at least ${showSymbol ? 1 : 2} character${showSymbol ? "" : "s"}.`,
      );
      return;
    }
    if (showSymbol && !trimmedSymbol) {
      toast.error("Invalid symbol", "Unit symbol is required (e.g. kg, pcs).");
      return;
    }
    if (
      trimmed === item.name &&
      nextDesc === (item.description ?? null) &&
      (!showSymbol || trimmedSymbol === (item.symbol ?? ""))
    ) {
      setEditingId(null);
      return;
    }
    setBusyId(item.id);
    try {
      await onUpdate(
        item,
        trimmed,
        nextDesc,
        showSymbol ? trimmedSymbol : undefined,
      );
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatus(item: InlineCatalogItem) {
    setBusyId(item.id);
    try {
      await onToggleStatus(item);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(item: InlineCatalogItem) {
    setBusyId(item.id);
    try {
      await onDelete(item);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={namePlaceholder}
            className="h-9 w-48 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          {showSymbol && (
            <input
              type="text"
              value={newSymbol}
              onChange={(e) => setNewSymbol(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder="Symbol (e.g. kg)..."
              className="h-9 w-36 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
            />
          )}
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Description (optional)..."
            className="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <button
            type="button"
            disabled={adding}
            onClick={handleAdd}
            className="h-9 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
          >
            {adding ? "Adding..." : "+ Add"}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              {showSymbol && <th className="px-4 py-3 font-medium">Symbol</th>}
              <th className="px-4 py-3 font-medium">Description</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="w-28 px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={showSymbol ? 6 : 5}
                  className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const isEditing = editingId === item.id;
                const isBusy = busyId === item.id;
                return (
                  <tr
                    key={item.id}
                    className="group transition hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-2.5">
                      {isEditing ? (
                        <input
                          aria-label={`Rename ${item.name}`}
                          autoFocus
                          disabled={isBusy}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveEdit(item);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          className="h-8 w-52 rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                        />
                      ) : (
                        <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {item.name}
                        </span>
                      )}
                    </td>
                    {showSymbol && (
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <input
                            aria-label={`Symbol for ${item.name}`}
                            disabled={isBusy}
                            value={editingSymbol}
                            onChange={(e) => setEditingSymbol(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleSaveEdit(item);
                              } else if (e.key === "Escape") {
                                setEditingId(null);
                              }
                            }}
                            className="h-8 w-24 rounded-lg border border-slate-200 px-3 py-1 font-mono text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                          />
                        ) : (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700 dark:bg-white/[0.06] dark:text-slate-300">
                            {item.symbol ?? "—"}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">
                      {isEditing ? (
                        <input
                          aria-label={`Description for ${item.name}`}
                          disabled={isBusy}
                          value={editingDesc}
                          onChange={(e) => setEditingDesc(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveEdit(item);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          placeholder="Optional description..."
                          className="h-8 w-full max-w-xs rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                        />
                      ) : (
                        <span className="block max-w-xs truncate text-xs">
                          {item.description ?? "—"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatus(item)}
                        title="Click to change status"
                        className="cursor-pointer disabled:opacity-60"
                      >
                        {item.is_active ? (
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
                      {formatShortDate(item.created_at)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div
                        className={`flex items-center justify-end gap-1 transition-opacity ${
                          isEditing
                            ? "opacity-100"
                            : "opacity-0 focus-within:opacity-100 group-hover:opacity-100"
                        }`}
                      >
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              aria-label="Save"
                              disabled={isBusy}
                              onClick={() => handleSaveEdit(item)}
                              className="rounded p-1.5 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50 dark:hover:bg-emerald-500/10"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M20 6 9 17l-5-5" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel"
                              disabled={isBusy}
                              onClick={() => setEditingId(null)}
                              className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M18 6 6 18" />
                                <path d="m6 6 12 12" />
                              </svg>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Rename ${item.name}`}
                            disabled={isBusy}
                            onClick={() => {
                              setEditingId(item.id);
                              setEditingName(item.name);
                              setEditingSymbol(item.symbol ?? "");
                              setEditingDesc(item.description ?? "");
                            }}
                            className="rounded p-1.5 text-slate-400 transition hover:bg-[#EAF5FE] hover:text-[#0D87FF] dark:hover:bg-[#22D3EE]/10 dark:hover:text-[#22D3EE]"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
                              <path d="m15 5 4 4" />
                            </svg>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete ${item.name}`}
                          disabled={isBusy}
                          onClick={() => handleRemove(item)}
                          className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                            <path d="M3 6h18" />
                            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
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
  );
}

export default function InventorySettingPage() {
  const [activeTab, setActiveTab] = useState<InventoryTab>("categories");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [allSettings, setAllSettings] = useState<InventorySettingResponse[]>(
    [],
  );
  const [branchId, setBranchId] = useState("");
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [brands, setBrands] = useState<BrandResponse[]>([]);
  const [units, setUnits] = useState<UnitResponse[]>([]);

  // Stock & valuation
  const [costingMethod, setCostingMethod] = useState<CostingMethod>("fifo");
  const [lowStockThreshold, setLowStockThreshold] = useState("10");
  const [lowStockAlertEnabled, setLowStockAlertEnabled] = useState(true);
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [defaultWarehouseId, setDefaultWarehouseId] = useState("");

  // SKU & barcode
  const [autoGenerateSku, setAutoGenerateSku] = useState(true);
  const [skuPrefix, setSkuPrefix] = useState("SKU-");
  const [autoGenerateBarcode, setAutoGenerateBarcode] = useState(false);
  const [barcodePrefix, setBarcodePrefix] = useState("BC-");

  // Tracking & approvals
  const [requireBatchTracking, setRequireBatchTracking] = useState(false);
  const [requireExpiryDate, setRequireExpiryDate] = useState(false);
  const [requireSerialNumber, setRequireSerialNumber] = useState(false);
  const [requireAdjustmentApproval, setRequireAdjustmentApproval] =
    useState(true);
  const [requireTransferApproval, setRequireTransferApproval] = useState(true);

  const applySettingToForm = useCallback(
    (s: InventorySettingResponse | null) => {
      if (!s) {
        setCostingMethod("fifo");
        setLowStockThreshold("10");
        setLowStockAlertEnabled(true);
        setAllowNegativeStock(false);
        setDefaultWarehouseId("");
        setAutoGenerateSku(true);
        setSkuPrefix("SKU-");
        setAutoGenerateBarcode(false);
        setBarcodePrefix("BC-");
        setRequireBatchTracking(false);
        setRequireExpiryDate(false);
        setRequireSerialNumber(false);
        setRequireAdjustmentApproval(true);
        setRequireTransferApproval(true);
        return;
      }
      setCostingMethod(s.costing_method);
      setLowStockThreshold(String(s.default_low_stock_threshold));
      setLowStockAlertEnabled(s.low_stock_alert_enabled);
      setAllowNegativeStock(s.allow_negative_stock);
      setDefaultWarehouseId(s.default_warehouse_id ?? "");
      setAutoGenerateSku(s.auto_generate_sku);
      setSkuPrefix(s.sku_prefix);
      setAutoGenerateBarcode(s.auto_generate_barcode);
      setBarcodePrefix(s.barcode_prefix);
      setRequireBatchTracking(s.require_batch_tracking);
      setRequireExpiryDate(s.require_expiry_date);
      setRequireSerialNumber(s.require_serial_number);
      setRequireAdjustmentApproval(s.require_adjustment_approval);
      setRequireTransferApproval(s.require_transfer_approval);
    },
    [],
  );

  const existingSetting =
    allSettings.find((s) => (s.branch_id ?? "") === branchId) ?? null;

  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const selectedWarehouse =
    warehouses.find((w) => w.id === defaultWarehouseId) ?? null;
  const filteredWarehouses = branchId
    ? warehouses.filter((w) => !w.branch_id || w.branch_id === branchId)
    : warehouses;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, whRes, branchRes, catRes, brandRes, unitRes] = await Promise.all([
        inventorySettingApi.list({ limit: 100 }).catch(() => ({ data: [] })),
        warehouseApi
          .list({ limit: 100, is_active: true })
          .catch(() => ({ data: [] })),
        branchApi
          .list({ limit: 100, is_active: true })
          .catch(() => ({ data: [] })),
        categoryApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        brandApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        unitApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      ]);
      const list = settingsRes.data ?? [];
      setAllSettings(list);
      setWarehouses(whRes.data ?? []);
      setBranches(branchRes.data ?? []);
      setCategories(catRes.data ?? []);
      setBrands(brandRes.data ?? []);
      setUnits(unitRes.data ?? []);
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

  function handleDefaultWarehouseChange(nextWarehouseId: string) {
    setDefaultWarehouseId(nextWarehouseId);
    if (!branchId && nextWarehouseId) {
      const wh = warehouses.find((w) => w.id === nextWarehouseId);
      if (wh?.branch_id) {
        setBranchId(wh.branch_id);
      }
    }
  }

  async function handleAddCategory(name: string, description: string | null) {
    try {
      const res = await categoryApi.create({
        name,
        description,
        is_active: true,
      });
      setCategories((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast.success("Category created", res.data.name);
    } catch (err) {
      toast.error(
        "Create failed",
        err instanceof ApiError ? err.message : "Unable to create category.",
      );
      throw err;
    }
  }

  async function handleUpdateCategory(
    cat: InlineCatalogItem,
    name: string,
    description: string | null,
  ) {
    try {
      const res = await categoryApi.update(cat.id, { name, description });
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? res.data : c)),
      );
      toast.success("Category updated", res.data.name);
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update category.",
      );
      throw err;
    }
  }

  async function handleToggleCategoryStatus(cat: InlineCatalogItem) {
    try {
      const res = await categoryApi.update(cat.id, {
        is_active: !cat.is_active,
      });
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? res.data : c)),
      );
      toast.success(
        res.data.is_active ? "Category activated" : "Category deactivated",
        res.data.name,
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update status.",
      );
    }
  }

  async function handleDeleteCategory(cat: InlineCatalogItem) {
    try {
      await categoryApi.remove(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast.success("Category deleted", cat.name);
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete category.",
      );
    }
  }

  async function handleAddBrand(name: string, description: string | null) {
    try {
      const res = await brandApi.create({
        name,
        description,
        is_active: true,
      });
      setBrands((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast.success("Brand created", res.data.name);
    } catch (err) {
      toast.error(
        "Create failed",
        err instanceof ApiError ? err.message : "Unable to create brand.",
      );
      throw err;
    }
  }

  async function handleUpdateBrand(
    brand: InlineCatalogItem,
    name: string,
    description: string | null,
  ) {
    try {
      const res = await brandApi.update(brand.id, { name, description });
      setBrands((prev) =>
        prev.map((b) => (b.id === brand.id ? res.data : b)),
      );
      toast.success("Brand updated", res.data.name);
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update brand.",
      );
      throw err;
    }
  }

  async function handleToggleBrandStatus(brand: InlineCatalogItem) {
    try {
      const res = await brandApi.update(brand.id, {
        is_active: !brand.is_active,
      });
      setBrands((prev) =>
        prev.map((b) => (b.id === brand.id ? res.data : b)),
      );
      toast.success(
        res.data.is_active ? "Brand activated" : "Brand deactivated",
        res.data.name,
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update status.",
      );
    }
  }

  async function handleDeleteBrand(brand: InlineCatalogItem) {
    try {
      await brandApi.remove(brand.id);
      setBrands((prev) => prev.filter((b) => b.id !== brand.id));
      toast.success("Brand deleted", brand.name);
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete brand.",
      );
    }
  }

  async function handleAddUnit(
    name: string,
    description: string | null,
    symbol?: string,
  ) {
    try {
      const res = await unitApi.create({
        name,
        symbol: symbol ?? "",
        description,
        is_active: true,
      });
      setUnits((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast.success("Unit created", `${res.data.name} (${res.data.symbol})`);
    } catch (err) {
      toast.error(
        "Create failed",
        err instanceof ApiError ? err.message : "Unable to create unit.",
      );
      throw err;
    }
  }

  async function handleUpdateUnit(
    unit: InlineCatalogItem,
    name: string,
    description: string | null,
    symbol?: string,
  ) {
    try {
      const res = await unitApi.update(unit.id, {
        name,
        symbol,
        description,
      });
      setUnits((prev) =>
        prev.map((u) => (u.id === unit.id ? res.data : u)),
      );
      toast.success("Unit updated", `${res.data.name} (${res.data.symbol})`);
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update unit.",
      );
      throw err;
    }
  }

  async function handleToggleUnitStatus(unit: InlineCatalogItem) {
    try {
      const res = await unitApi.update(unit.id, {
        is_active: !unit.is_active,
      });
      setUnits((prev) =>
        prev.map((u) => (u.id === unit.id ? res.data : u)),
      );
      toast.success(
        res.data.is_active ? "Unit activated" : "Unit deactivated",
        res.data.name,
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update status.",
      );
    }
  }

  async function handleDeleteUnit(unit: InlineCatalogItem) {
    try {
      await unitApi.remove(unit.id);
      setUnits((prev) => prev.filter((u) => u.id !== unit.id));
      toast.success("Unit deleted", unit.name);
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete unit.",
      );
    }
  }

  async function handleSave() {
    const thresholdNum = Number(lowStockThreshold);
    if (Number.isNaN(thresholdNum) || thresholdNum < 0) {
      toast.error(
        "Invalid threshold",
        "Low-stock threshold must be 0 or greater.",
      );
      return;
    }
    if (autoGenerateSku && !skuPrefix.trim()) {
      toast.error(
        "SKU prefix required",
        "Enter a SKU prefix when auto-generate SKU is enabled.",
      );
      return;
    }
    if (autoGenerateBarcode && !barcodePrefix.trim()) {
      toast.error(
        "Barcode prefix required",
        "Enter a barcode prefix when auto-generate barcode is enabled.",
      );
      return;
    }

    setSaving(true);
    const resolvedBranchId = branchId || selectedWarehouse?.branch_id || null;
    const targetSetting =
      allSettings.find((s) => (s.branch_id ?? "") === (resolvedBranchId ?? "")) ??
      null;
    const payload: InventorySettingCreateRequest = {
      branch_id: resolvedBranchId,
      costing_method: costingMethod,
      default_low_stock_threshold: thresholdNum,
      low_stock_alert_enabled: lowStockAlertEnabled,
      allow_negative_stock: allowNegativeStock,
      default_warehouse_id: defaultWarehouseId || null,
      auto_generate_sku: autoGenerateSku,
      sku_prefix: skuPrefix.trim() || "SKU-",
      auto_generate_barcode: autoGenerateBarcode,
      barcode_prefix: barcodePrefix.trim() || "BC-",
      require_batch_tracking: requireBatchTracking,
      require_expiry_date: requireExpiryDate,
      require_serial_number: requireSerialNumber,
      require_adjustment_approval: requireAdjustmentApproval,
      require_transfer_approval: requireTransferApproval,
      is_active: true,
    };

    try {
      const res = targetSetting
        ? await inventorySettingApi.update(targetSetting.id, payload)
        : await inventorySettingApi.create(payload);
      setAllSettings((prev) =>
        targetSetting
          ? prev.map((s) => (s.id === targetSetting.id ? res.data : s))
          : [...prev, res.data],
      );
      applySettingToForm(res.data);
      toast.success("Inventory settings saved");
    } catch (err) {
      toast.error(
        "Save failed",
        err instanceof ApiError
          ? err.message
          : "Unable to save inventory settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link href="/inventory" className="transition hover:text-primary dark:hover:text-[#22D3EE]">
            Inventory
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">Settings</span>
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

      {/* Main Settings Surface (System Settings Style) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Header with Icon */}
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              Inventory Settings
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              The defaults every warehouse, product, and stock movement falls back to — set here once.
            </p>
          </div>
        </div>

        {/* Underlined Tabs */}
        <div className="mt-6 flex flex-wrap gap-1 border-b border-slate-200/80 dark:border-white/[0.08]">
          {[
            { id: "categories" as const, label: "Categories", count: categories.length },
            { id: "brands" as const, label: "Brands", count: brands.length },
            { id: "units" as const, label: "Units", count: units.length },
            { id: "stock" as const, label: "Stock & Valuation" },
            { id: "sku_barcode" as const, label: "SKU & Barcode" },
            { id: "tracking" as const, label: "Tracking & Approvals" },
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
        ) : activeTab === "stock" ? (
          <div className="mt-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Costing Method
                </label>
                <Select
                  ariaLabel="Costing Method"
                  value={costingMethod}
                  onChange={(val) => setCostingMethod(val as CostingMethod)}
                  options={[
                    { value: "fifo", label: "FIFO (First In, First Out)" },
                    { value: "lifo", label: "LIFO (Last In, First Out)" },
                    { value: "average", label: "Weighted Average (AVCO)" },
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Default Low-Stock Threshold
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Default Warehouse
                  </label>
                  <Link
                    href="/organization/warehouse"
                    className="text-xs font-medium text-primary hover:underline dark:text-[#22D3EE]"
                  >
                    Manage Warehouses →
                  </Link>
                </div>
                <Select
                  ariaLabel="Default Warehouse"
                  value={defaultWarehouseId}
                  onChange={handleDefaultWarehouseChange}
                  placeholder="Select default warehouse (optional)"
                  options={[
                    { value: "", label: "None" },
                    ...filteredWarehouses.map((wh) => {
                      const whBranch = wh.branch_id
                        ? branchMap.get(wh.branch_id)
                        : undefined;
                      return {
                        value: wh.id,
                        label: `${wh.code} — ${wh.name}${whBranch ? ` (${whBranch.name})` : ""}`,
                      };
                    }),
                  ]}
                />
                {selectedWarehouse?.branch_id && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Branch:{" "}
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {branchMap.get(selectedWarehouse.branch_id)?.name ??
                        selectedWarehouse.branch_id}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <ToggleRow
                label="Allow Negative Stock"
                description="Permit outgoing stock movements even when warehouse stock drops below zero."
                checked={allowNegativeStock}
                onChange={setAllowNegativeStock}
              />
              <ToggleRow
                label="Low-Stock Alerts"
                description="Trigger alerts when product stock falls below the configured threshold."
                checked={lowStockAlertEnabled}
                onChange={setLowStockAlertEnabled}
              />
            </div>
          </div>
        ) : activeTab === "sku_barcode" ? (
          <div className="mt-6 space-y-5">
            <div className="space-y-3">
              <ToggleRow
                label="Auto-Generate SKU"
                description="Automatically generate sequential SKUs when creating products without a manual SKU."
                checked={autoGenerateSku}
                onChange={setAutoGenerateSku}
              />
              {autoGenerateSku && (
                <div className="space-y-1.5 pl-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    SKU Prefix *
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={skuPrefix}
                    onChange={(e) => setSkuPrefix(e.target.value)}
                    placeholder="SKU-"
                    className={`${INPUT_CLASS} max-w-xs font-mono`}
                  />
                </div>
              )}
            </div>

            <div className="space-y-3">
              <ToggleRow
                label="Auto-Generate Barcode"
                description="Automatically generate sequential barcodes when creating products without a barcode."
                checked={autoGenerateBarcode}
                onChange={setAutoGenerateBarcode}
              />
              {autoGenerateBarcode && (
                <div className="space-y-1.5 pl-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Barcode Prefix *
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={barcodePrefix}
                    onChange={(e) => setBarcodePrefix(e.target.value)}
                    placeholder="BC-"
                    className={`${INPUT_CLASS} max-w-xs font-mono`}
                  />
                </div>
              )}
            </div>
          </div>
        ) : activeTab === "tracking" ? (
          <div className="mt-6 space-y-3">
            <ToggleRow
              label="Require Batch / Lot Tracking"
              description="Default new products to require batch or lot numbers on stock movements."
              checked={requireBatchTracking}
              onChange={setRequireBatchTracking}
            />
            <ToggleRow
              label="Require Expiry Date"
              description="Default new products to track expiration dates for perishable items."
              checked={requireExpiryDate}
              onChange={setRequireExpiryDate}
            />
            <ToggleRow
              label="Require Serial Number"
              description="Default new products to track unique serial numbers per unit."
              checked={requireSerialNumber}
              onChange={setRequireSerialNumber}
            />
            <ToggleRow
              label="Require Adjustment Approval"
              description="Require manager approval before stock adjustments update on-hand quantities."
              checked={requireAdjustmentApproval}
              onChange={setRequireAdjustmentApproval}
            />
            <ToggleRow
              label="Require Transfer Approval"
              description="Require approval before inter-warehouse stock transfers are finalized."
              checked={requireTransferApproval}
              onChange={setRequireTransferApproval}
            />
          </div>
        ) : activeTab === "categories" ? (
          <InlineCatalogSection
            singularLabel="Category"
            subtitle="Manage product categories inline. Click a status pill to toggle active/inactive."
            namePlaceholder="New category name..."
            emptyText="No categories yet. Add one above."
            items={categories}
            onCreate={handleAddCategory}
            onUpdate={handleUpdateCategory}
            onToggleStatus={handleToggleCategoryStatus}
            onDelete={handleDeleteCategory}
          />
        ) : activeTab === "brands" ? (
          <InlineCatalogSection
            singularLabel="Brand"
            subtitle="Manage product brands inline. Click a status pill to toggle active/inactive."
            namePlaceholder="New brand name..."
            emptyText="No brands yet. Add one above."
            items={brands}
            onCreate={handleAddBrand}
            onUpdate={handleUpdateBrand}
            onToggleStatus={handleToggleBrandStatus}
            onDelete={handleDeleteBrand}
          />
        ) : (
          <InlineCatalogSection
            singularLabel="Unit"
            subtitle="Manage units of measure inline (e.g. Kilogram / kg, Piece / pcs). Click a status pill to toggle active/inactive."
            namePlaceholder="New unit name..."
            emptyText="No units yet. Add one above."
            showSymbol
            items={units}
            onCreate={handleAddUnit}
            onUpdate={handleUpdateUnit}
            onToggleStatus={handleToggleUnitStatus}
            onDelete={handleDeleteUnit}
          />
        )}
      </div>
    </div>
  );
}
