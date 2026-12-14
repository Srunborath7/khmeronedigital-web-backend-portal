import ComingSoon from '@/components/ui/ComingSoon';

export default function AuditPage() {
  return (
    <ComingSoon
      title="Audit & Sessions"
      section="Security & System"
      description="Track sign-in activity, token refreshes, and security events."
      icon="activity"
      requiredPermission="audit:read"
    />
  );
}
