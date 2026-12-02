import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { AdminBackButton } from "@/components/admin/admin-back-button";
import { requireAdminSession } from "@/server/services/admin-auth";
import { listQuoteRequestsWithItems } from "@/server/repositories/enquiries";
import { EnquiriesList } from "./enquiries-list";

export default async function EnquiriesPage() {
  const admin = await requireAdminSession();
  const quoteRequests = await listQuoteRequestsWithItems();
  const canDelete = admin.role === "ADMIN" || admin.role === "SUPER_ADMIN";

  return (
    <main className="min-h-screen bg-[var(--brand-surface)] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--brand-primary)]">Admin</p>
            <h1 className="mt-1 text-3xl font-semibold text-[var(--foreground)]">Enquiries</h1>
          </div>
          <AdminBackButton />
        </div>

        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold text-[var(--foreground)]">Quote requests</h2>
          </CardHeader>
          <CardBody className="space-y-3">
            <EnquiriesList requests={quoteRequests} canDelete={canDelete} />
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
