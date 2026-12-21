import Link from "next/link";
import { NavIcon } from "@/components/dashboard/DashboardIcons";

const INVENTORY_MODULES = [
  {
    title: "Products",
    description:
      "Manage product catalog, SKUs, barcodes, pricing, and batch/serial tracking policies.",
    href: "/inventory/products",
    icon: "package" as const,
  },
  {
    title: "Product Variants",
    description:
      "Manage product options such as size, color, and packaging variants across products.",
    href: "/inventory/variants",
    icon: "layers" as const,
  },
  {
    title: "Stocks",
    description:
      "Track on-hand and reserved quantities, batches, serial numbers, and expiry dates.",
    href: "/inventory/stocks",
    icon: "archive" as const,
  },
  {
    title: "Suppliers",
    description:
      "Manage vendors, supplier contacts, and supplier type settings.",
    href: "/suppliers/list",
    icon: "truck" as const,
  },
  {
    title: "Categories & Brands",
    description:
      "Organize products into structured categories and brands in Inventory Settings.",
    href: "/inventory/setting",
    icon: "tags" as const,
  },
  {
    title: "Units of Measure",
    description:
      "Configure units and symbols such as pcs, box, kg, and L for product quantities.",
    href: "/inventory/setting",
    icon: "ruler" as const,
  },
  {
    title: "Warehouses",
    description:
      "Manage main, branch, transit, cold storage, and virtual warehouse locations.",
    href: "/organization/warehouse",
    icon: "warehouse" as const,
  },
  {
    title: "Stock Movements",
    description:
      "Record incoming stock, outgoing shipments, transfers, and inventory adjustments.",
    href: "/inventory/movements",
    icon: "activity" as const,
    soon: true,
  },
  {
    title: "Settings",
    description:
      "Configure costing method, SKU & barcode auto-generation, thresholds, and approvals.",
    href: "/inventory/setting",
    icon: "settings" as const,
  },
];

export default function InventoryPage() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Inventory
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage products, categories, units of measure, warehouses, and
          inventory policies.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {INVENTORY_MODULES.map((mod) => (
          <Link
            key={mod.title}
            href={mod.href}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-primary/50 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 transition group-hover:bg-primary group-hover:text-white dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
                  <NavIcon name={mod.icon} className="h-5 w-5" />
                </span>
                {"soon" in mod && mod.soon && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-white/[0.06] dark:text-slate-400">
                    Soon
                  </span>
                )}
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {mod.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {mod.description}
              </p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-3 text-xs font-semibold text-primary dark:border-white/[0.08] dark:text-[#22D3EE]">
              Open {mod.title} →
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
