import { Suspense } from "react";
import { redirect } from "next/navigation";

import { AdminLoadingShell } from "@/components/admin/admin-loading-shell";
import { getCurrentAdmin } from "@/server/services/admin-auth";

async function AuthenticatedAdminContent({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <>{children}</>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AdminLoadingShell />}>
      <AuthenticatedAdminContent>{children}</AuthenticatedAdminContent>
    </Suspense>
  );
}
