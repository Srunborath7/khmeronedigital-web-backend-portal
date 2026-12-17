import { UpcomingAttendanceFeature } from '@/features/attendance/components/UpcomingAttendanceFeature';

export default function OvertimeRequestsPage() {
  return (
    <UpcomingAttendanceFeature
      title="Overtime Requests"
      description="Submit and approve weekday, weekend, and holiday overtime hours."
      highlights={[
        'Request overtime hours with reason and date/time range.',
        'Apply weekday, weekend, or public holiday OT multipliers.',
        'Manager approval queue synced with payroll attendance summaries.',
      ]}
    />
  );
}
