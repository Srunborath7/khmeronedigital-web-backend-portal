import { UpcomingAttendanceFeature } from '@/features/attendance/components/UpcomingAttendanceFeature';

export default function AttendanceReportsPage() {
  return (
    <UpcomingAttendanceFeature
      title="Monthly Reports"
      description="Monthly attendance summaries, late/OT totals, and payroll-ready exports."
      highlights={[
        'Monthly breakdown per employee (present, late, early leave, absent, holiday).',
        'Total worked hours and overtime calculations.',
        'Filter by department or branch and export CSV/Excel.',
      ]}
    />
  );
}
