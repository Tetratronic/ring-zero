import { AdminUsersPage } from "@/components/admin-users-page";
import { requireAuthenticated } from "@/lib/auth";

export default async function AdminUsersServerPage() {
  const user = await requireAuthenticated();

  return (
    <AdminUsersPage
      canManage={user.role === "ADMIN"}
      currentUserId={user.id}
    />
  );
}
