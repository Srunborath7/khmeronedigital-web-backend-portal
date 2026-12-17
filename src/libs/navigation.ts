export type NavIconKey =
  | "dashboard"
  | "users"
  | "shield"
  | "building"
  | "activity"
  | "settings"
  | "clock";

export type ModuleStatus = "active" | "coming_soon";

export interface NavChildItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconKey;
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
  },
  {
    id: "attendance",
    label: "Attendance",
    href: "/attendance",
    description: "Track daily check-ins, check-outs, work schedules, and attendance logs.",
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
        id: "attendance-logs",
        label: "Attendance Logs",
        href: "/attendance/logs",
        icon: "clock",
      },
      {
        id: "attendance-work-schedules",
        label: "Work Schedules",
        href: "/attendance/work-schedules",
        icon: "activity",
      },
      {
        id: "attendance-employee-schedules",
        label: "Employee Schedules",
        href: "/attendance/employee-schedules",
        icon: "users",
      },
      {
        id: "attendance-holidays",
        label: "Holidays",
        href: "/attendance/holidays",
        icon: "clock",
      },
      {
        id: "attendance-events",
        label: "Events",
        href: "/attendance/events",
        icon: "activity",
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
        icon: "users",
      },
      {
        id: "org-branch",
        label: "Branch",
        href: "/organization/branch",
        icon: "building",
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
      },
      {
        id: "setting-roles-permissions",
        label: "Roles & Permissions",
        href: "/setting/roles-permissions",
        icon: "shield",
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
  "/employee/new": "New Employee",
  "/attendance": "Attendance",
  "/attendance/my-attendance": "My Attendance",
  "/attendance/logs": "Attendance Logs",
  "/attendance/work-schedules": "Work Schedules",
  "/attendance/employee-schedules": "Employee Schedules",
  "/attendance/holidays": "Holidays",
  "/attendance/events": "Events",
  "/users": "Team & Users",
  "/roles": "Roles & Permissions",
  "/company": "Company Profile",
  "/organization": "Organization",
  "/organization/company": "Company",
  "/organization/department": "Department",
  "/organization/branch": "Branch",
  "/setting": "Settings",
  "/setting/admin-users": "Admin Users",
  "/setting/admin-users/new": "New Account",
  "/setting/roles-permissions": "Roles & Permissions",
  "/login": "Sign In",
  "/register": "Register",
};
