import { requireUser } from "@/lib/auth/session";
import { ROLE_LABEL, ROLE_PERMISSIONS } from "@/lib/auth/rbac";
import { Shell } from "@/components/shell";
import { ToastProvider } from "@/components/ui";
import { logout } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  return (
    <ToastProvider>
      <Shell user={u} perms={[...ROLE_PERMISSIONS[u.role]]} roleLabel={ROLE_LABEL[u.role]} logoutAction={logout}>
        {children}
      </Shell>
    </ToastProvider>
  );
}
