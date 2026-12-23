export type NavIconKey =
  | "dashboard"
  | "users"
  | "shield"
  | "building"
  | "activity"
  | "settings"
  | "clock"
  | "calendar"
  | "calendar-off"
  | "sparkles"
  | "timer"
  | "file-text"
  | "edit"
  | "map-pin"
  | "warehouse"
  | "sitemap"
  | "boxes"
  | "package"
  | "layers"
  | "archive"
  | "tags"
  | "ruler"
  | "sliders"
  | "truck";

export type ModuleStatus = "active" | "coming_soon";

export interface NavChildItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconKey;
  status?: ModuleStatus;
  badge?: string;
  requiredPermission?: string;
}

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  description: string;
  icon: NavIconKey;
  section: "overview" | "workspace" | "system";
  status: ModuleStatus;
  /** Optional permission codename required to access this module in the future. */
  requiredPermission?: string;
  /** Optional feature flag key from the company plan. */
  featureKey?: string;
  badge?: string;
  children?: NavChildItem[];
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    description: "Workspace health, session overview, and quick module access.",
    icon: "dashboard",
    section: "overview",
    status: "active",
  },
  {
    id: "employee",
    label: "Employees",
    href: "/employee",
    description: "Manage employee directory, roles, and employment status.",
    icon: "users",
    section: "workspace",
    status: "active",
    requiredPermission: "employee.read",
    children: [
      {
        id: "employee-list",
        label: "Employees",
        href: "/employee/list",
        icon: "users",
        requiredPermission: "employee.read",
      },
      {
        id: "employee-resigns",
        label: "Resignations",
        href: "/employee/resigns",
        icon: "file-text",
        requiredPermission: "resign.read",
      },
      {
        id: "employee-settings",
        label: "Settings",
        href: "/employee/settings",
        icon: "settings",
        requiredPermission: "setting.read",
      },
    ],
  },
  {
    id: "attendance",
    label: "Attendance",
    href: "/attendance",
    description:
      "Track daily check-ins, check-outs, work schedules, and attendance logs.",
    icon: "clock",
    section: "workspace",
    status: "active",
    requiredPermission: "attendances.read",
    children: [
      {
        id: "attendance-my",
        label: "My Attendance",
        href: "/attendance/my-attendance",
        icon: "clock",
      },
      {
        id: "attendance-public-holidays",
        label: "Public Holidays",
        href: "/attendance/public-holidays",
        icon: "calendar",
        requiredPermission: "holiday_calendar.read",
      },
      {
        id: "attendance-leaves",
        label: "Leave Requests",
        href: "/attendance/leaves",
        icon: "calendar-off",
        requiredPermission: "leave_request.read",
      },
      {
        id: "attendance-overtime",
        label: "Overtime Requests",
        href: "/attendance/overtime",
        icon: "timer",
        requiredPermission: "overtime_request.read",
      },
      {
        id: "attendance-corrections",
        label: "Attendance Corrections",
        href: "/attendance/corrections",
        icon: "edit",
        status: "coming_soon",
        badge: "Soon",
      },
      {
        id: "attendance-reports",
        label: "Monthly Reports",
        href: "/attendance/reports",
        icon: "file-text",
        status: "coming_soon",
        badge: "Soon",
      },
      {
        id: "attendance-employee-schedules",
        label: "Employee Schedules",
        href: "/attendance/employee-schedules",
        icon: "users",
        requiredPermission: "employee_work_schedule.read",
      },
      {
        id: "attendance-logs",
        label: "Attendance Logs",
        href: "/attendance/logs",
        icon: "activity",
        requiredPermission: "attendances.read",
      },
      {
        id: "attendance-settings",
        label: "Settings",
        href: "/attendance/settings",
        icon: "settings",
        requiredPermission: "attendance_setting.read",
      },
    ],
  },
  {
    id: "calendar-events",
    label: "Calendar & Events",
    href: "/attendance/holidays",
    description:
      "Khmer lunar holiday calendar, public holidays, and company events.",
    icon: "calendar",
    section: "workspace",
    status: "active",
    requiredPermission: "holiday_calendar.read",
    children: [
      {
        id: "calendar-holidays",
        label: "Holiday Calendar",
        href: "/attendance/holidays",
        icon: "calendar",
        requiredPermission: "holiday_calendar.read",
      },
      {
        id: "calendar-events-list",
        label: "Company Events",
        href: "/attendance/events",
        icon: "sparkles",
        requiredPermission: "event.read",
      },
    ],
  },
  {
    id: "users",
    label: "Team & Users",
    href: "/users",
    description:
      "Invite members, manage user status, and assign workspace roles.",
    icon: "users",
    section: "workspace",
    status: "coming_soon",
    requiredPermission: "users:read",
    badge: "Soon",
  },
  {
    id: "roles",
    label: "Roles & Permissions",
    href: "/roles",
    description:
      "Configure fine-grained RBAC policies and permission matrices.",
    icon: "shield",
    section: "workspace",
    status: "coming_soon",
    requiredPermission: "roles:read",
    badge: "Soon",
  },
  {
    id: "organization",
    label: "Organization",
    href: "/organization",
    description: "Manage company profile, departments, and branch locations.",
    icon: "building",
    section: "workspace",
    status: "active",
    children: [
      {
        id: "org-company",
        label: "Company",
        href: "/organization/company",
        icon: "building",
      },
      {
        id: "org-department",
        label: "Department",
        href: "/organization/department",
        icon: "sitemap",
      },
      {
        id: "org-branch",
        label: "Branch",
        href: "/organization/branch",
        icon: "map-pin",
      },
      {
        id: "org-warehouse",
        label: "Warehouse",
        href: "/organization/warehouse",
        icon: "warehouse",
        requiredPermission: "warehouse.read",
      },
      {
        id: "org-chart",
        label: "Company Chart",
        href: "/organization/chart",
        icon: "sitemap",
      },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    href: "/inventory",
    description: "Manage products, categories, units, and inventory settings.",
    icon: "boxes",
    section: "workspace",
    status: "active",
    children: [
      {
        id: "inventory-overview",
        label: "Inventory Catalog",
        href: "/inventory/catalog",
        icon: "boxes",
        requiredPermission: "product.read",
      },
      {
        id: "inventory-products",
        label: "Products",
        href: "/inventory/products",
        icon: "package",
        requiredPermission: "product.read",
      },
      {
        id: "inventory-variants",
        label: "Product Variants",
        href: "/inventory/variants",
        icon: "layers",
        requiredPermission: "product.read",
      },
      {
        id: "inventory-stocks",
        label: "Stocks",
        href: "/inventory/stocks",
        icon: "archive",
        requiredPermission: "stock.read",
      },
      {
        id: "inventory-setting",
        label: "Inventory Settings",
        href: "/inventory/setting",
        icon: "settings",
        requiredPermission: "inventory_setting.read",
      },
    ],
  },
  {
    id: "suppliers",
    label: "Suppliers",
    href: "/suppliers",
    description: "Manage vendors, supplier contacts, and supplier types.",
    icon: "truck",
    section: "workspace",
    status: "active",
    requiredPermission: "supplier.read",
    children: [
      {
        id: "suppliers-list",
        label: "Suppliers",
        href: "/suppliers/list",
        icon: "truck",
        requiredPermission: "supplier.read",
      },
      {
        id: "suppliers-settings",
        label: "Settings",
        href: "/suppliers/settings",
        icon: "settings",
        requiredPermission: "supplier.read",
      },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    href: "/setting",
    description: "Manage admin users, roles, and RBAC permissions.",
    icon: "settings",
    section: "system",
    status: "active",
    children: [
      {
        id: "setting-admin-users",
        label: "Admin Users",
        href: "/setting/admin-users",
        icon: "users",
        requiredPermission: "auth.account.read",
      },
      {
        id: "setting-roles-permissions",
        label: "Roles & Permissions",
        href: "/setting/roles-permissions",
        icon: "shield",
        requiredPermission: "auth.role.read",
      },
      {
        id: "setting-system",
        label: "System Settings",
        href: "/setting/system",
        icon: "sliders",
      },
    ],
  },
];

export const NAV_SECTIONS: Array<{
  key: NavItemConfig["section"];
  title: string;
}> = [
  { key: "overview", title: "Overview" },
  { key: "workspace", title: "Workspace Modules" },
  { key: "system", title: "Security & System" },
];

export const ROUTE_LABELS: Record<string, string> = {
  "/": "Dashboard",
  "/dashboard": "Dashboard",
  "/employee": "Employees",
  "/employee/list": "Employees List",
  "/employee/new": "New Employee",
  "/employee/resigns": "Resignations",
  "/employee/settings": "Employee Settings",
  "/attendance": "Attendance",
  "/attendance/my-attendance": "My Attendance",
  "/attendance/logs": "Attendance Logs",
  "/attendance/work-schedules": "Work Schedules",
  "/attendance/employee-schedules": "Employee Schedules",
  "/attendance/holidays": "Holidays",
  "/attendance/public-holidays": "Public Holidays",
  "/attendance/events": "Events",
  "/attendance/leaves": "Leave Requests",
  "/attendance/leaves/new": "New Leave Request",
  "/attendance/overtime": "Overtime Requests",
  "/attendance/corrections": "Attendance Corrections",
  "/attendance/reports": "Monthly Reports",
  "/attendance/locations": "Check-in Locations",
  "/attendance/settings": "Settings",
  "/users": "Team & Users",
  "/roles": "Roles & Permissions",
  "/company": "Company Profile",
  "/organization": "Organization",
  "/organization/company": "Company",
  "/organization/department": "Department",
  "/organization/department/new": "New Department",
  "/organization/branch": "Branch",
  "/organization/branch/new": "New Branch",
  "/organization/warehouse": "Warehouse",
  "/organization/warehouse/new": "New Warehouse",
  "/organization/chart": "Company Chart",
  "/inventory": "Inventory",
  "/inventory/catalog": "Inventory Catalog",
  "/inventory/products": "Products",
  "/inventory/products/new": "New Product",
  "/inventory/variants": "Product Variants",
  "/inventory/stocks": "Stocks",
  "/inventory/stocks/new": "New Stock",
  "/suppliers": "Suppliers",
  "/suppliers/list": "Suppliers List",
  "/suppliers/new": "New Supplier",
  "/suppliers/settings": "Supplier Settings",
  "/inventory/setting": "Inventory Settings",
  "/setting": "Settings",
  "/settings": "Settings",
  "/setting/admin-users": "Admin Users",
  "/setting/admin-users/new": "New Account",
  "/setting/roles-permissions": "Roles & Permissions",
  "/setting/system": "System Settings",
  "/login": "Sign In",
  "/register": "Register",
};
