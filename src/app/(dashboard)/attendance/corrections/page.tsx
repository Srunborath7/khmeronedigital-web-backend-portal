import { UpcomingAttendanceFeature } from '@/features/attendance/components/UpcomingAttendanceFeature';

export default function AttendanceCorrectionsPage() {
  return (
    <UpcomingAttendanceFeature
      title="Attendance Corrections"
      description="Request and review missed check-in or check-out adjustments."
      highlights={[
        'Employees can submit correction requests for missed punches.',
        'Managers review original vs requested timestamps with reason.',
        'Approved corrections automatically update attendance logs.',
      ]}
    />
  );
}
