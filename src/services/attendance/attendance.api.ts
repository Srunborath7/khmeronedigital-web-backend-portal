import { http } from '@/services/http';
import type { ApiResponse } from '@/types/api.types';
import type {
  AttendanceCheckInRequest,
  AttendanceCheckOutRequest,
  AttendanceCreateRequest,
  AttendanceListParams,
  AttendanceResponse,
  AttendanceUpdateRequest,
  MyAttendanceCheckInRequest,
  MyAttendanceCheckOutRequest,
  EmployeeWorkScheduleCreateRequest,
  EmployeeWorkScheduleListParams,
  EmployeeWorkScheduleResponse,
  EmployeeWorkScheduleUpdateRequest,
  WorkScheduleCreateRequest,
  WorkScheduleListParams,
  WorkScheduleResponse,
  WorkScheduleUpdateRequest,
  HolidayCalendarCreateRequest,
  HolidayCalendarListParams,
  HolidayCalendarResponse,
  HolidayCalendarUpdateRequest,
  HolidayPresetItem,
  EventCreateRequest,
  EventListParams,
  EventResponse,
  EventTypeCreateRequest,
  EventTypeResponse,
  EventTypeUpdateRequest,
  EventUpdateRequest,
  LeaveRequestCreateRequest,
  LeaveRequestListParams,
  LeaveRequestResponse,
  LeaveRequestReviewRequest,
  LeaveRequestUpdateRequest,
  LeaveTypeCreateRequest,
  LeaveTypeResponse,
  LeaveTypeUpdateRequest,
  CheckInLocationCreateRequest,
  CheckInLocationListParams,
  CheckInLocationResponse,
  CheckInLocationUpdateRequest,
  AttendanceSettingCreateRequest,
  AttendanceSettingResponse,
  AttendanceSettingUpdateRequest,
  OvertimeRequestCreateRequest,
  OvertimeRequestListParams,
  OvertimeRequestResponse,
  OvertimeRequestReviewRequest,
  OvertimeRequestUpdateRequest,
} from './type';

const ATTENDANCE_BASE_URL = (
  process.env.NEXT_PUBLIC_ATTENDANCE_API_BASE_URL ?? 'http://localhost:8013'
).replace(/\/+$/, '');

const ATTENDANCE_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/attendances`
  : '/api/v1/attendances';

const LEAVE_REQUEST_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/leave-requests`
  : '/api/v1/leave-requests';

const LEAVE_TYPE_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/leave-types`
  : '/api/v1/leave-types';

const CHECK_IN_LOCATION_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/check-in-locations`
  : '/api/v1/check-in-locations';

const ATTENDANCE_SETTING_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/attendance-settings`
  : '/api/v1/attendance-settings';

const OVERTIME_REQUEST_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/overtime-requests`
  : '/api/v1/overtime-requests';

const WORK_SCHEDULE_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/work-schedules`
  : '/api/v1/work-schedules';

const EMPLOYEE_SCHEDULE_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/employee-work-schedules`
  : '/api/v1/employee-work-schedules';

const HOLIDAY_CALENDAR_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/holiday-calendars`
  : '/api/v1/holiday-calendars';

const EVENT_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/events`
  : '/api/v1/events';

const EVENT_TYPE_PREFIX = ATTENDANCE_BASE_URL
  ? `${ATTENDANCE_BASE_URL}/api/v1/event-types`
  : '/api/v1/event-types';

function buildQuery(params?: Record<string, string | number | boolean | undefined>): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const attendanceApi = {
  /** List attendance records with optional filters. */
  list(params?: AttendanceListParams): Promise<ApiResponse<AttendanceResponse[]>> {
    return http.get<ApiResponse<AttendanceResponse[]>>(
      `${ATTENDANCE_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  /** Fetch a single attendance record by ID. */
  getById(attendanceId: string): Promise<ApiResponse<AttendanceResponse>> {
    return http.get<ApiResponse<AttendanceResponse>>(`${ATTENDANCE_PREFIX}/${attendanceId}`);
  },

  /** Record employee check-in. */
  checkIn(payload: AttendanceCheckInRequest): Promise<ApiResponse<AttendanceResponse>> {
    return http.post<ApiResponse<AttendanceResponse>>(`${ATTENDANCE_PREFIX}/check-in`, payload);
  },

  /** Record employee check-out. */
  checkOut(payload: AttendanceCheckOutRequest): Promise<ApiResponse<AttendanceResponse>> {
    return http.post<ApiResponse<AttendanceResponse>>(`${ATTENDANCE_PREFIX}/check-out`, payload);
  },

  /** Manually create an attendance record. */
  create(payload: AttendanceCreateRequest): Promise<ApiResponse<AttendanceResponse>> {
    return http.post<ApiResponse<AttendanceResponse>>(ATTENDANCE_PREFIX, payload);
  },

  /** Partially update an attendance record. */
  update(
    attendanceId: string,
    payload: AttendanceUpdateRequest
  ): Promise<ApiResponse<AttendanceResponse>> {
    return http.patch<ApiResponse<AttendanceResponse>>(
      `${ATTENDANCE_PREFIX}/${attendanceId}`,
      payload
    );
  },

  /** Soft-delete an attendance record. */
  remove(attendanceId: string): Promise<void> {
    return http.delete<void>(`${ATTENDANCE_PREFIX}/${attendanceId}`);
  },

  /** List the authenticated user's own attendance records. */
  myList(params?: Omit<AttendanceListParams, 'employee_id'>): Promise<ApiResponse<AttendanceResponse[]>> {
    return http.get<ApiResponse<AttendanceResponse[]>>(
      `${ATTENDANCE_PREFIX}/me${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  /** Self-service check-in for the authenticated user. */
  myCheckIn(payload: MyAttendanceCheckInRequest): Promise<ApiResponse<AttendanceResponse>> {
    return http.post<ApiResponse<AttendanceResponse>>(
      `${ATTENDANCE_PREFIX}/me/check-in`,
      payload
    );
  },

  /** Self-service check-out for the authenticated user. */
  myCheckOut(payload: MyAttendanceCheckOutRequest): Promise<ApiResponse<AttendanceResponse>> {
    return http.post<ApiResponse<AttendanceResponse>>(
      `${ATTENDANCE_PREFIX}/me/check-out`,
      payload
    );
  },
};

export const workScheduleApi = {
  /** List work schedules. */
  list(params?: WorkScheduleListParams): Promise<ApiResponse<WorkScheduleResponse[]>> {
    return http.get<ApiResponse<WorkScheduleResponse[]>>(
      `${WORK_SCHEDULE_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  /** Fetch a single work schedule by ID. */
  getById(scheduleId: string): Promise<ApiResponse<WorkScheduleResponse>> {
    return http.get<ApiResponse<WorkScheduleResponse>>(`${WORK_SCHEDULE_PREFIX}/${scheduleId}`);
  },

  /** Create a new work schedule. */
  create(payload: WorkScheduleCreateRequest): Promise<ApiResponse<WorkScheduleResponse>> {
    return http.post<ApiResponse<WorkScheduleResponse>>(WORK_SCHEDULE_PREFIX, payload);
  },

  /** Partially update a work schedule. */
  update(
    scheduleId: string,
    payload: WorkScheduleUpdateRequest
  ): Promise<ApiResponse<WorkScheduleResponse>> {
    return http.patch<ApiResponse<WorkScheduleResponse>>(
      `${WORK_SCHEDULE_PREFIX}/${scheduleId}`,
      payload
    );
  },

  /** Soft-delete a work schedule. */
  remove(scheduleId: string): Promise<void> {
    return http.delete<void>(`${WORK_SCHEDULE_PREFIX}/${scheduleId}`);
  },
};

export const employeeWorkScheduleApi = {
  /** List employee work schedule assignments. */
  list(
    params?: EmployeeWorkScheduleListParams
  ): Promise<ApiResponse<EmployeeWorkScheduleResponse[]>> {
    return http.get<ApiResponse<EmployeeWorkScheduleResponse[]>>(
      `${EMPLOYEE_SCHEDULE_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  /** Fetch the active schedule assignment for an employee on a target date. */
  getActive(
    employeeId: string,
    targetDate?: string
  ): Promise<ApiResponse<EmployeeWorkScheduleResponse>> {
    return http.get<ApiResponse<EmployeeWorkScheduleResponse>>(
      `${EMPLOYEE_SCHEDULE_PREFIX}/active${buildQuery({
        employee_id: employeeId,
        target_date: targetDate,
      })}`
    );
  },

  /** Fetch a single assignment by ID. */
  getById(assignmentId: string): Promise<ApiResponse<EmployeeWorkScheduleResponse>> {
    return http.get<ApiResponse<EmployeeWorkScheduleResponse>>(
      `${EMPLOYEE_SCHEDULE_PREFIX}/${assignmentId}`
    );
  },

  /** Assign a work schedule to an employee. */
  create(
    payload: EmployeeWorkScheduleCreateRequest
  ): Promise<ApiResponse<EmployeeWorkScheduleResponse>> {
    return http.post<ApiResponse<EmployeeWorkScheduleResponse>>(
      EMPLOYEE_SCHEDULE_PREFIX,
      payload
    );
  },

  /** Partially update an employee work schedule assignment. */
  update(
    assignmentId: string,
    payload: EmployeeWorkScheduleUpdateRequest
  ): Promise<ApiResponse<EmployeeWorkScheduleResponse>> {
    return http.patch<ApiResponse<EmployeeWorkScheduleResponse>>(
      `${EMPLOYEE_SCHEDULE_PREFIX}/${assignmentId}`,
      payload
    );
  },

  /** Soft-delete an assignment. */
  remove(assignmentId: string): Promise<void> {
    return http.delete<void>(`${EMPLOYEE_SCHEDULE_PREFIX}/${assignmentId}`);
  },
};

export const holidayCalendarApi = {
  /** List holiday calendar entries. */
  list(params?: HolidayCalendarListParams): Promise<ApiResponse<HolidayCalendarResponse[]>> {
    return http.get<ApiResponse<HolidayCalendarResponse[]>>(
      `${HOLIDAY_CALENDAR_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  /** Check if a specific date is a holiday. */
  checkDate(
    targetDate: string,
    branchId?: string
  ): Promise<ApiResponse<HolidayCalendarResponse | null>> {
    return http.get<ApiResponse<HolidayCalendarResponse | null>>(
      `${HOLIDAY_CALENDAR_PREFIX}/check${buildQuery({
        target_date: targetDate,
        branch_id: branchId,
      })}`
    );
  },

  /** Fetch a single holiday entry by ID. */
  getById(holidayId: string): Promise<ApiResponse<HolidayCalendarResponse>> {
    return http.get<ApiResponse<HolidayCalendarResponse>>(
      `${HOLIDAY_CALENDAR_PREFIX}/${holidayId}`
    );
  },

  /** Create a new holiday calendar entry. */
  create(
    payload: HolidayCalendarCreateRequest
  ): Promise<ApiResponse<HolidayCalendarResponse>> {
    return http.post<ApiResponse<HolidayCalendarResponse>>(
      HOLIDAY_CALENDAR_PREFIX,
      payload
    );
  },

  /** Partially update a holiday calendar entry. */
  update(
    holidayId: string,
    payload: HolidayCalendarUpdateRequest
  ): Promise<ApiResponse<HolidayCalendarResponse>> {
    return http.patch<ApiResponse<HolidayCalendarResponse>>(
      `${HOLIDAY_CALENDAR_PREFIX}/${holidayId}`,
      payload
    );
  },

  /** Soft-delete a holiday calendar entry. */
  remove(holidayId: string): Promise<void> {
    return http.delete<void>(`${HOLIDAY_CALENDAR_PREFIX}/${holidayId}`);
  },

  /** Fetch Cambodia fixed & lunar holiday presets for a given year from the API. */
  getKhmerPresets(year: number): Promise<ApiResponse<HolidayPresetItem[]>> {
    return http.get<ApiResponse<HolidayPresetItem[]>>(
      `${HOLIDAY_CALENDAR_PREFIX}/khmer-presets${buildQuery({ year })}`
    );
  },

  /** Import Cambodia fixed & lunar holidays for a given year into the database. */
  importKhmer(year: number): Promise<ApiResponse<HolidayCalendarResponse[]>> {
    return http.post<ApiResponse<HolidayCalendarResponse[]>>(
      `${HOLIDAY_CALENDAR_PREFIX}/import-khmer${buildQuery({ year })}`
    );
  },
};

export const eventTypeApi = {
  list(params?: { skip?: number; limit?: number; is_active?: boolean }): Promise<ApiResponse<EventTypeResponse[]>> {
    return http.get<ApiResponse<EventTypeResponse[]>>(
      `${EVENT_TYPE_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  create(payload: EventTypeCreateRequest): Promise<ApiResponse<EventTypeResponse>> {
    return http.post<ApiResponse<EventTypeResponse>>(EVENT_TYPE_PREFIX, payload);
  },

  update(
    eventTypeId: string,
    payload: EventTypeUpdateRequest
  ): Promise<ApiResponse<EventTypeResponse>> {
    return http.patch<ApiResponse<EventTypeResponse>>(
      `${EVENT_TYPE_PREFIX}/${eventTypeId}`,
      payload
    );
  },

  remove(eventTypeId: string): Promise<void> {
    return http.delete<void>(`${EVENT_TYPE_PREFIX}/${eventTypeId}`);
  },
};

export const eventApi = {
  list(params?: EventListParams): Promise<ApiResponse<EventResponse[]>> {
    return http.get<ApiResponse<EventResponse[]>>(
      `${EVENT_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(eventId: string): Promise<ApiResponse<EventResponse>> {
    return http.get<ApiResponse<EventResponse>>(`${EVENT_PREFIX}/${eventId}`);
  },

  create(payload: EventCreateRequest): Promise<ApiResponse<EventResponse>> {
    return http.post<ApiResponse<EventResponse>>(EVENT_PREFIX, payload);
  },

  update(
    eventId: string,
    payload: EventUpdateRequest
  ): Promise<ApiResponse<EventResponse>> {
    return http.patch<ApiResponse<EventResponse>>(`${EVENT_PREFIX}/${eventId}`, payload);
  },

  remove(eventId: string): Promise<void> {
    return http.delete<void>(`${EVENT_PREFIX}/${eventId}`);
  },
};

export const leaveTypeApi = {
  list(params?: {
    skip?: number;
    limit?: number;
    is_active?: boolean;
  }): Promise<ApiResponse<LeaveTypeResponse[]>> {
    return http.get<ApiResponse<LeaveTypeResponse[]>>(
      `${LEAVE_TYPE_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  create(payload: LeaveTypeCreateRequest): Promise<ApiResponse<LeaveTypeResponse>> {
    return http.post<ApiResponse<LeaveTypeResponse>>(LEAVE_TYPE_PREFIX, payload);
  },

  update(
    leaveTypeId: string,
    payload: LeaveTypeUpdateRequest
  ): Promise<ApiResponse<LeaveTypeResponse>> {
    return http.patch<ApiResponse<LeaveTypeResponse>>(
      `${LEAVE_TYPE_PREFIX}/${leaveTypeId}`,
      payload
    );
  },

  remove(leaveTypeId: string): Promise<void> {
    return http.delete<void>(`${LEAVE_TYPE_PREFIX}/${leaveTypeId}`);
  },
};

export const leaveRequestApi = {
  list(params?: LeaveRequestListParams): Promise<ApiResponse<LeaveRequestResponse[]>> {
    return http.get<ApiResponse<LeaveRequestResponse[]>>(
      `${LEAVE_REQUEST_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(leaveRequestId: string): Promise<ApiResponse<LeaveRequestResponse>> {
    return http.get<ApiResponse<LeaveRequestResponse>>(
      `${LEAVE_REQUEST_PREFIX}/${leaveRequestId}`
    );
  },

  create(
    payload: LeaveRequestCreateRequest
  ): Promise<ApiResponse<LeaveRequestResponse>> {
    return http.post<ApiResponse<LeaveRequestResponse>>(
      LEAVE_REQUEST_PREFIX,
      payload
    );
  },

  update(
    leaveRequestId: string,
    payload: LeaveRequestUpdateRequest
  ): Promise<ApiResponse<LeaveRequestResponse>> {
    return http.patch<ApiResponse<LeaveRequestResponse>>(
      `${LEAVE_REQUEST_PREFIX}/${leaveRequestId}`,
      payload
    );
  },

  review(
    leaveRequestId: string,
    payload: LeaveRequestReviewRequest
  ): Promise<ApiResponse<LeaveRequestResponse>> {
    return http.post<ApiResponse<LeaveRequestResponse>>(
      `${LEAVE_REQUEST_PREFIX}/${leaveRequestId}/review`,
      payload
    );
  },

  cancel(leaveRequestId: string): Promise<ApiResponse<LeaveRequestResponse>> {
    return http.post<ApiResponse<LeaveRequestResponse>>(
      `${LEAVE_REQUEST_PREFIX}/${leaveRequestId}/cancel`,
      {}
    );
  },

  remove(leaveRequestId: string): Promise<void> {
    return http.delete<void>(`${LEAVE_REQUEST_PREFIX}/${leaveRequestId}`);
  },
};

export const checkInLocationApi = {
  list(
    params?: CheckInLocationListParams
  ): Promise<ApiResponse<CheckInLocationResponse[]>> {
    return http.get<ApiResponse<CheckInLocationResponse[]>>(
      `${CHECK_IN_LOCATION_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(locationId: string): Promise<ApiResponse<CheckInLocationResponse>> {
    return http.get<ApiResponse<CheckInLocationResponse>>(
      `${CHECK_IN_LOCATION_PREFIX}/${locationId}`
    );
  },

  create(
    payload: CheckInLocationCreateRequest
  ): Promise<ApiResponse<CheckInLocationResponse>> {
    return http.post<ApiResponse<CheckInLocationResponse>>(
      CHECK_IN_LOCATION_PREFIX,
      payload
    );
  },

  update(
    locationId: string,
    payload: CheckInLocationUpdateRequest
  ): Promise<ApiResponse<CheckInLocationResponse>> {
    return http.patch<ApiResponse<CheckInLocationResponse>>(
      `${CHECK_IN_LOCATION_PREFIX}/${locationId}`,
      payload
    );
  },

  remove(locationId: string): Promise<void> {
    return http.delete<void>(`${CHECK_IN_LOCATION_PREFIX}/${locationId}`);
  },
};

export const attendanceSettingApi = {
  list(params?: {
    skip?: number;
    limit?: number;
    branch_id?: string;
    is_active?: boolean;
  }): Promise<ApiResponse<AttendanceSettingResponse[]>> {
    return http.get<ApiResponse<AttendanceSettingResponse[]>>(
      `${ATTENDANCE_SETTING_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getEffective(branchId?: string): Promise<ApiResponse<AttendanceSettingResponse>> {
    return http.get<ApiResponse<AttendanceSettingResponse>>(
      `${ATTENDANCE_SETTING_PREFIX}/effective${buildQuery({ branch_id: branchId })}`
    );
  },

  create(
    payload: AttendanceSettingCreateRequest
  ): Promise<ApiResponse<AttendanceSettingResponse>> {
    return http.post<ApiResponse<AttendanceSettingResponse>>(
      ATTENDANCE_SETTING_PREFIX,
      payload
    );
  },

  update(
    settingId: string,
    payload: AttendanceSettingUpdateRequest
  ): Promise<ApiResponse<AttendanceSettingResponse>> {
    return http.patch<ApiResponse<AttendanceSettingResponse>>(
      `${ATTENDANCE_SETTING_PREFIX}/${settingId}`,
      payload
    );
  },
};

export const overtimeRequestApi = {
  list(params?: OvertimeRequestListParams): Promise<ApiResponse<OvertimeRequestResponse[]>> {
    return http.get<ApiResponse<OvertimeRequestResponse[]>>(
      `${OVERTIME_REQUEST_PREFIX}${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    );
  },

  getById(overtimeRequestId: string): Promise<ApiResponse<OvertimeRequestResponse>> {
    return http.get<ApiResponse<OvertimeRequestResponse>>(
      `${OVERTIME_REQUEST_PREFIX}/${overtimeRequestId}`
    );
  },

  create(
    payload: OvertimeRequestCreateRequest
  ): Promise<ApiResponse<OvertimeRequestResponse>> {
    return http.post<ApiResponse<OvertimeRequestResponse>>(
      OVERTIME_REQUEST_PREFIX,
      payload
    );
  },

  update(
    overtimeRequestId: string,
    payload: OvertimeRequestUpdateRequest
  ): Promise<ApiResponse<OvertimeRequestResponse>> {
    return http.patch<ApiResponse<OvertimeRequestResponse>>(
      `${OVERTIME_REQUEST_PREFIX}/${overtimeRequestId}`,
      payload
    );
  },

  review(
    overtimeRequestId: string,
    payload: OvertimeRequestReviewRequest
  ): Promise<ApiResponse<OvertimeRequestResponse>> {
    return http.post<ApiResponse<OvertimeRequestResponse>>(
      `${OVERTIME_REQUEST_PREFIX}/${overtimeRequestId}/review`,
      payload
    );
  },

  cancel(overtimeRequestId: string): Promise<ApiResponse<OvertimeRequestResponse>> {
    return http.post<ApiResponse<OvertimeRequestResponse>>(
      `${OVERTIME_REQUEST_PREFIX}/${overtimeRequestId}/cancel`
    );
  },

  remove(overtimeRequestId: string): Promise<void> {
    return http.delete<void>(`${OVERTIME_REQUEST_PREFIX}/${overtimeRequestId}`);
  },
};
