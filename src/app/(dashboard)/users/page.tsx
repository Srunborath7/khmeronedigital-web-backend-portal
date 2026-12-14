import ComingSoon from '@/components/ui/ComingSoon';

export default function UsersPage() {
  return (
    <ComingSoon
      title="Team & Users"
      section="Workspace Modules"
      description="Invite members, manage user status, and assign workspace roles."
      icon="users"
      requiredPermission="users:read"
    />
  );
}
