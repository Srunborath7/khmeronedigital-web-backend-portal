export type AttendanceStatus =
  | 'present'
  | 'late'
  | 'absent'
  | 'half_day'
  | 'on_leave'
  | 'holiday';

export type CheckInSource = 'web' | 'mobile' | 'biometric' | 'manual';

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface WorkScheduleSummary {
  id: string;
  code: string;
  name: string;
  start_time: string;
  end_time: string;
  working_days: string[];
}

export interface WorkScheduleResponse {
  id: string;
  code: string;
  name: string;
  description: string | null;
  start_time: string;
  end_time: string;
  break_start_time: string | null;
  break_end_time: string | null;
  break_minutes: number;
  grace_late_minutes: number;
  early_leave_minutes: number;
  working_days: Weekday[];
  timezone: string;
  is_default: boolean;
  is_flexible: boolean;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkScheduleCreateRequest {
  name: string;
  description?: string | null;
  start_time: string;
  end_time: string;
  break_start_time?: string | null;
  break_end_time?: string | null;
  break_minutes?: number;
  grace_late_minutes?: number;
  early_leave_minutes?: number;
  working_days?: Weekday[];
  timezone?: string;
  is_default?: boolean;
  is_flexible?: boolean;
  is_active?: boolean;
}

export interface WorkScheduleUpdateRequest {
  name?: string;
  description?: string | null;
  start_time?: string;
  end_time?: string;
  break_start_time?: string | null;
  break_end_time?: string | null;
  break_minutes?: number;
  grace_late_minutes?: number;
  early_leave_minutes?: number;
  working_days?: Weekday[];
  timezone?: string;
  is_default?: boolean;
  is_flexible?: boolean;
  is_active?: boolean;
}

export interface WorkScheduleListParams {
  skip?: number;
  limit?: number;
  is_active?: boolean;
}

export interface EmployeeWorkScheduleResponse {
  id: string;
  employee_id: string;
  work_schedule_id: string;
  effective_from: string;
  effective_to: string | null;
  notes: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
  work_schedule?: WorkScheduleSummary | null;
}

export interface EmployeeWorkScheduleCreateRequest {
  employee_id: string;
  work_schedule_id: string;
  effective_from: string;
  effective_to?: string | null;
  notes?: string | null;
  is_active?: boolean;
}

export interface EmployeeWorkScheduleUpdateRequest {
  work_schedule_id?: string;
  effective_from?: string;
  effective_to?: string | null;
  notes?: string | null;
  is_active?: boolean;
}

export interface EmployeeWorkScheduleListParams {
  skip?: number;
  limit?: number;
  employee_id?: string;
  work_schedule_id?: string;
  is_active?: boolean;
}

export interface AttendanceResponse {
  id: string;
  employee_id: string;
  work_schedule_id: string | null;
  attendance_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  check_in_source: CheckInSource;
  check_out_source: CheckInSource | null;
  check_in_latitude: number | null;
  check_in_longitude: number | null;
  check_out_latitude: number | null;
  check_out_longitude: number | null;
  check_in_note: string | null;
  check_out_note: string | null;
  status: AttendanceStatus;
  late_minutes: number;
  early_leave_minutes: number;
  worked_minutes: number;
  overtime_minutes: number;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
  work_schedule?: WorkScheduleSummary | null;
}

export interface AttendanceCheckInRequest {
  employee_id: string;
  attendance_date?: string | null;
  check_in_at?: string | null;
  source?: CheckInSource;
  latitude?: number | null;
  longitude?: number | null;
  note?: string | null;
}

export interface AttendanceCheckOutRequest {
  employee_id: string;
  attendance_date?: string | null;
  check_out_at?: string | null;
  source?: CheckInSource;
  latitude?: number | null;
  longitude?: number | null;
  note?: string | null;
}

export type MyAttendanceCheckInRequest = Omit<AttendanceCheckInRequest, 'employee_id'>;

export type MyAttendanceCheckOutRequest = Omit<AttendanceCheckOutRequest, 'employee_id'>;

export interface AttendanceCreateRequest {
  employee_id: string;
  work_schedule_id?: string | null;
  attendance_date: string;
  check_in_at?: string | null;
  check_out_at?: string | null;
  check_in_source?: CheckInSource;
  check_out_source?: CheckInSource | null;
  check_in_note?: string | null;
  check_out_note?: string | null;
  status?: AttendanceStatus;
  late_minutes?: number;
  early_leave_minutes?: number;
  worked_minutes?: number;
  overtime_minutes?: number;
}

export interface AttendanceUpdateRequest {
  work_schedule_id?: string | null;
  check_in_at?: string | null;
  check_out_at?: string | null;
  check_in_source?: CheckInSource | null;
  check_out_source?: CheckInSource | null;
  check_in_note?: string | null;
  check_out_note?: string | null;
  status?: AttendanceStatus;
  late_minutes?: number;
  early_leave_minutes?: number;
  worked_minutes?: number;
  overtime_minutes?: number;
  is_active?: boolean;
}

export interface AttendanceListParams {
  skip?: number;
  limit?: number;
  employee_id?: string;
  status?: AttendanceStatus;
  date_from?: string;
  date_to?: string;
  is_active?: boolean;
}

export type HolidayType = 'public' | 'company' | 'regional';

export interface HolidayCalendarResponse {
  id: string;
  name: string;
  holiday_date: string;
  holiday_type: HolidayType;
  is_paid: boolean;
  is_recurring: boolean;
  branch_id: string | null;
  description: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface HolidayCalendarCreateRequest {
  name: string;
  holiday_date: string;
  holiday_type?: HolidayType;
  is_paid?: boolean;
  is_recurring?: boolean;
  branch_id?: string | null;
  description?: string | null;
  is_active?: boolean;
}

export interface HolidayCalendarUpdateRequest {
  name?: string;
  holiday_date?: string;
  holiday_type?: HolidayType;
  is_paid?: boolean;
  is_recurring?: boolean;
  branch_id?: string | null;
  description?: string | null;
  is_active?: boolean;
}

export interface HolidayCalendarListParams {
  skip?: number;
  limit?: number;
  holiday_type?: HolidayType;
  date_from?: string;
  date_to?: string;
  branch_id?: string;
  is_active?: boolean;
}

export interface HolidayPresetItem {
  name: string;
  holiday_date: string;
  holiday_type: HolidayType;
  is_paid: boolean;
  is_recurring: boolean;
}

export interface EventTypeResponse {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventTypeCreateRequest {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface EventTypeUpdateRequest {
  name?: string;
  description?: string | null;
  is_active?: boolean;
}

export interface EventTypeSummary {
  id: string;
  name: string;
}

export interface EventResponse {
  id: string;
  title: string;
  event_type_id: string | null;
  description: string | null;
  location: string | null;
  start_at: string;
  end_at: string;
  is_all_day: boolean;
  color: string | null;
  branch_id: string | null;
  department_id: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
  event_type?: EventTypeSummary | null;
}

export interface EventCreateRequest {
  title: string;
  event_type_id?: string | null;
  description?: string | null;
  location?: string | null;
  start_at: string;
  end_at: string;
  is_all_day?: boolean;
  color?: string | null;
  branch_id?: string | null;
  department_id?: string | null;
  is_active?: boolean;
}

export interface EventUpdateRequest {
  title?: string;
  event_type_id?: string | null;
  description?: string | null;
  location?: string | null;
  start_at?: string;
  end_at?: string;
  is_all_day?: boolean;
  color?: string | null;
  branch_id?: string | null;
  department_id?: string | null;
  is_active?: boolean;
}

export interface EventListParams {
  skip?: number;
  limit?: number;
  event_type_id?: string;
  branch_id?: string;
  department_id?: string;
  start_from?: string;
  end_to?: string;
  is_active?: boolean;
}

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type HalfDayPeriod = 'morning' | 'afternoon';

export interface LeaveTypeResponse {
  id: string;
  name: string;
  description: string | null;
  default_days_per_year: number;
  is_paid: boolean;
  requires_attachment: boolean;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeaveTypeCreateRequest {
  name: string;
  description?: string | null;
  default_days_per_year?: number;
  is_paid?: boolean;
  requires_attachment?: boolean;
  is_active?: boolean;
}

export interface LeaveTypeUpdateRequest {
  name?: string;
  description?: string | null;
  default_days_per_year?: number;
  is_paid?: boolean;
  requires_attachment?: boolean;
  is_active?: boolean;
}

export interface LeaveTypeSummary {
  id: string;
  name: string;
  is_paid: boolean;
}

export interface LeaveRequestResponse {
  id: string;
  employee_id: string;
  leave_type_id: string;
  leave_type?: LeaveTypeSummary | null;
  start_date: string;
  end_date: string;
  total_days: number;
  is_half_day: boolean;
  half_day_period: HalfDayPeriod | null;
  reason: string | null;
  attachment_url: string | null;
  status: LeaveStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  branch_id: string | null;
  department_id: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeaveRequestCreateRequest {
  employee_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  total_days?: number | null;
  is_half_day?: boolean;
  half_day_period?: HalfDayPeriod | null;
  reason?: string | null;
  attachment_url?: string | null;
  branch_id?: string | null;
  department_id?: string | null;
}

export interface LeaveRequestUpdateRequest {
  leave_type_id?: string;
  start_date?: string;
  end_date?: string;
  total_days?: number | null;
  is_half_day?: boolean;
  half_day_period?: HalfDayPeriod | null;
  reason?: string | null;
  attachment_url?: string | null;
}

export interface LeaveRequestReviewRequest {
  status: 'approved' | 'rejected';
  review_note?: string | null;
}

export interface LeaveRequestListParams {
  skip?: number;
  limit?: number;
  employee_id?: string;
  leave_type_id?: string;
  status?: LeaveStatus;
  branch_id?: string;
  department_id?: string;
  start_from?: string;
  end_to?: string;
}

export interface CheckInLocationResponse {
  id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  radius_meters: number;
  branch_id: string | null;
  department_id: string | null;
  is_default: boolean;
  description: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CheckInLocationCreateRequest {
  name: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  radius_meters?: number;
  branch_id?: string | null;
  department_id?: string | null;
  is_default?: boolean;
  description?: string | null;
  is_active?: boolean;
}

export interface CheckInLocationUpdateRequest {
  name?: string;
  address?: string | null;
  latitude?: number;
  longitude?: number;
  radius_meters?: number;
  branch_id?: string | null;
  department_id?: string | null;
  is_default?: boolean;
  description?: string | null;
  is_active?: boolean;
}

export interface CheckInLocationListParams {
  skip?: number;
  limit?: number;
  branch_id?: string;
  department_id?: string;
  is_active?: boolean;
}

export interface AttendanceSettingResponse {
  id: string;
  branch_id: string | null;
  require_gps: boolean;
  enforce_geofence: boolean;
  allow_remote_check_in: boolean;
  allow_mobile_check_in: boolean;
  allow_web_check_in: boolean;
  default_work_schedule_id: string | null;
  default_grace_minutes: number;
  auto_check_out_enabled: boolean;
  auto_check_out_time: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceSettingCreateRequest {
  branch_id?: string | null;
  require_gps?: boolean;
  enforce_geofence?: boolean;
  allow_remote_check_in?: boolean;
  allow_mobile_check_in?: boolean;
  allow_web_check_in?: boolean;
  default_work_schedule_id?: string | null;
  default_grace_minutes?: number;
  auto_check_out_enabled?: boolean;
  auto_check_out_time?: string | null;
  is_active?: boolean;
}

export type AttendanceSettingUpdateRequest = AttendanceSettingCreateRequest;

export type OvertimeType = 'weekday' | 'weekend' | 'holiday';

export type OvertimeStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface OvertimeRequestResponse {
  id: string;
  employee_id: string;
  overtime_date: string;
  start_time: string;
  end_time: string;
  total_hours: number;
  overtime_type: OvertimeType;
  multiplier: number;
  reason: string | null;
  status: OvertimeStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  branch_id: string | null;
  department_id: string | null;
  is_active: boolean;
  create_by?: string | null;
  company_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OvertimeRequestCreateRequest {
  employee_id: string;
  overtime_date: string;
  start_time: string;
  end_time: string;
  total_hours?: number | null;
  overtime_type?: OvertimeType;
  multiplier?: number | null;
  reason?: string | null;
  branch_id?: string | null;
  department_id?: string | null;
}

export interface OvertimeRequestUpdateRequest {
  overtime_date?: string;
  start_time?: string;
  end_time?: string;
  total_hours?: number | null;
  overtime_type?: OvertimeType;
  multiplier?: number | null;
  reason?: string | null;
}

export interface OvertimeRequestReviewRequest {
  status: 'approved' | 'rejected';
  review_note?: string | null;
}

export interface OvertimeRequestListParams {
  skip?: number;
  limit?: number;
  employee_id?: string;
  overtime_type?: OvertimeType;
  status?: OvertimeStatus;
  branch_id?: string;
  department_id?: string;
  start_from?: string;
  end_to?: string;
}
