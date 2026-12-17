import { UpcomingAttendanceFeature } from '@/features/attendance/components/UpcomingAttendanceFeature';

export default function CheckInLocationsPage() {
  return (
    <UpcomingAttendanceFeature
      title="Check-in Locations"
      description="Configure office GPS geofences and allowed coordinates for check-ins."
      highlights={[
        'Define office/branch latitude, longitude, and allowed radius (meters).',
        'Validate employee check-in and check-out GPS coordinates.',
        'Support remote or multi-branch attendance policies.',
      ]}
    />
  );
}
