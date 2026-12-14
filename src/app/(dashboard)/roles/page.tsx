import ComingSoon from '@/components/ui/ComingSoon';

export default function RolesPage() {
  return (
    <ComingSoon
      title="Roles & Permissions"
      section="Workspace Modules"
      description="Configure fine-grained RBAC policies and permission matrices."
      icon="shield"
      requiredPermission="roles:read"
    />
  );
}
