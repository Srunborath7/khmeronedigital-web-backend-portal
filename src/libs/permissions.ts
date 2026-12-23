export const PERMISSIONS = {
  dashboard: {
    view: 'dashboard.view',
  },
  employee: {
    dashboard: 'employee.dashboard.view',
    read: 'employee.read',
    create: 'employee.create',
    update: 'employee.update',
    delete: 'employee.delete',
  },
  department: {
    read: 'department.read',
    create: 'department.create',
    update: 'department.update',
    delete: 'department.delete',
  },
  position: {
    read: 'position.read',
    create: 'position.create',
    update: 'position.update',
    delete: 'position.delete',
  },
  company: {
    read: 'company.read',
    create: 'company.create',
    update: 'company.update',
    delete: 'company.delete',
  },
  branch: {
    read: 'branch.read',
    create: 'branch.create',
    update: 'branch.update',
    delete: 'branch.delete',
  },
  warehouse: {
    read: 'warehouse.read',
    create: 'warehouse.create',
    update: 'warehouse.update',
    delete: 'warehouse.delete',
  },
  auth: {
    accountRead: 'auth.account.read',
    accountCreate: 'auth.account.create',
    accountUpdate: 'auth.account.update',
    accountDelete: 'auth.account.delete',
    roleRead: 'auth.role.read',
    roleCreate: 'auth.role.create',
    roleUpdate: 'auth.role.update',
    roleDelete: 'auth.role.delete',
    permissionAssign: 'auth.permission.assign',
  },
  attendance: {
    read: 'attendances.read',
    create: 'attendances.create',
    update: 'attendances.update',
    delete: 'attendances.delete',
  },
  workSchedule: {
    read: 'work_schedule.read',
    create: 'work_schedule.create',
    update: 'work_schedule.update',
    delete: 'work_schedule.delete',
  },
  employeeWorkSchedule: {
    read: 'employee_work_schedule.read',
    create: 'employee_work_schedule.create',
    update: 'employee_work_schedule.update',
    delete: 'employee_work_schedule.delete',
  },
  holidayCalendar: {
    read: 'holiday_calendar.read',
    create: 'holiday_calendar.create',
    update: 'holiday_calendar.update',
    delete: 'holiday_calendar.delete',
  },
  event: {
    read: 'event.read',
    create: 'event.create',
    update: 'event.update',
    delete: 'event.delete',
  },
  eventType: {
    read: 'event_type.read',
    create: 'event_type.create',
    update: 'event_type.update',
    delete: 'event_type.delete',
  },
  leaveRequest: {
    read: 'leave_request.read',
    create: 'leave_request.create',
    update: 'leave_request.update',
    review: 'leave_request.review',
    delete: 'leave_request.delete',
  },
  leaveType: {
    read: 'leave_type.read',
    create: 'leave_type.create',
    update: 'leave_type.update',
    delete: 'leave_type.delete',
  },
  overtimeRequest: {
    read: 'overtime_request.read',
    create: 'overtime_request.create',
    update: 'overtime_request.update',
    review: 'overtime_request.review',
    delete: 'overtime_request.delete',
  },
  checkInLocation: {
    read: 'check_in_location.read',
    create: 'check_in_location.create',
    update: 'check_in_location.update',
    delete: 'check_in_location.delete',
  },
  attendanceSetting: {
    read: 'attendance_setting.read',
    create: 'attendance_setting.create',
    update: 'attendance_setting.update',
    delete: 'attendance_setting.delete',
  },
  product: {
    read: 'product.read',
    create: 'product.create',
    update: 'product.update',
    delete: 'product.delete',
  },
  stock: {
    read: 'stock.read',
    create: 'stock.create',
    update: 'stock.update',
    delete: 'stock.delete',
  },
  categories: {
    read: 'categories.read',
    create: 'categories.create',
    update: 'categories.update',
    delete: 'categories.delete',
  },
  brands: {
    read: 'brands.read',
    create: 'brands.create',
    update: 'brands.update',
    delete: 'brands.delete',
  },
  unit: {
    read: 'unit.read',
    create: 'unit.create',
    update: 'unit.update',
    delete: 'unit.delete',
  },
  inventorySetting: {
    read: 'inventory_setting.read',
    create: 'inventory_setting.create',
    update: 'inventory_setting.update',
    delete: 'inventory_setting.delete',
  },
  supplier: {
    read: 'supplier.read',
    create: 'supplier.create',
    update: 'supplier.update',
    delete: 'supplier.delete',
  },
  resign: {
    read: 'resign.read',
    create: 'resign.create',
    update: 'resign.update',
    delete: 'resign.delete',
  },
  setting: {
    read: 'setting.read',
    create: 'setting.create',
    update: 'setting.update',
    delete: 'setting.delete',
  },
  users: {
    read: 'users:read',
  },
  roles: {
    read: 'roles:read',
  },
  audit: {
    read: 'audit:read',
  },
} as const;

/** Role that bypasses all permission checks (matches the backend guard). */
export const SUPER_ADMIN_ROLE = 'Super Admin';

/** Permissions that also grant access to a shared portal route. */
export const PERMISSION_ALIASES: Record<string, readonly string[]> = {
  [PERMISSIONS.dashboard.view]: [PERMISSIONS.employee.dashboard],
};

export function hasPermission(granted: readonly string[], required: string): boolean {
  return (
    granted.includes(required) ||
    (PERMISSION_ALIASES[required] ?? []).some((permission) => granted.includes(permission))
  );
}

export function canAccessPermission(
  user: { role?: string | null; permissions?: readonly string[] } | null,
  requiredPermission?: string
): boolean {
  if (!requiredPermission) return true;
  if (!user) return true;
  const normalizedRole = (user.role ?? '').trim().toLowerCase();
  if (normalizedRole === 'super admin' || normalizedRole === 'super_admin') {
    return true;
  }
  return hasPermission(user.permissions ?? [], requiredPermission);
}
