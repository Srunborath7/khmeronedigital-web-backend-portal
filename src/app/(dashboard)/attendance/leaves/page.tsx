import { UpcomingAttendanceFeature } from '@/features/attendance/components/UpcomingAttendanceFeature';

export default function LeaveRequestsPage() {
  return (
    <UpcomingAttendanceFeature
      title="Leave Requests"
      description="Manage employee leave types, annual leave balances, and approval workflows."
      highlights={[
        'Configure leave types (Annual, Sick, Maternity, Unpaid).',
        'Track remaining leave balances per employee.',
        'Submit, approve, or reject leave requests with automatic attendance integration.',
      ]}
    />
  );
}
