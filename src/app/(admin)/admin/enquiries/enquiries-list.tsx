"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import AdminConfirmModal from "@/components/admin/admin-confirm-modal";
import { Select } from "@/components/ui/form";
import type { listQuoteRequestsWithItems } from "@/server/repositories/enquiries";
import { updateQuoteRequestStatusAction } from "@/server/services/enquiries";

export const ENQUIRY_DELETE_CONFIRMATION_MESSAGE =
  "Deleting this enquiry is permanent and cannot be undone. Its associated quote-request items and notification delivery history will also be deleted.";

type QuoteRequest = Awaited<ReturnType<typeof listQuoteRequestsWithItems>>[number];

type Props = {
  requests: QuoteRequest[];
  canDelete: boolean;
};

export function EnquiriesList({ requests: initialRequests, canDelete }: Props) {
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());
  const [confirm, setConfirm] = useState<QuoteRequest | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const router = useRouter();
  const requests = initialRequests.filter((request) => !deletedIds.has(request.id));

  async function deleteEnquiry() {
    if (!confirm || deletingId) return;

    const request = confirm;
    setDeletingId(request.id);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/admin/enquiries/${encodeURIComponent(request.id)}`,
        { method: "DELETE" },
      );
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(body.error || "Failed to delete enquiry.");
      }

      setDeletedIds((current) => new Set(current).add(request.id));
      setNotice({
        type: "success",
        message: `${request.referenceNumber} was deleted successfully.`,
      });
      setConfirm(null);
      router.refresh();
    } catch (error: unknown) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to delete enquiry.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      {notice ? (
        <p
          role={notice.type === "success" ? "status" : "alert"}
          className={`rounded-[var(--radius-md)] p-3 text-sm ${notice.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
        >
          {notice.message}
        </p>
      ) : null}
      {requests.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No quote requests yet.</p>
      ) : (
        requests.map((request) => (
          <div
            key={request.id}
            className="rounded-[var(--radius-md)] border border-[var(--brand-border)] p-4"
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-medium text-[var(--foreground)]">
                  {request.referenceNumber} · {request.customerName}
                </p>
                <p className="text-sm text-[var(--text-muted)]">
                  {request.customerEmail} · {request.customerPhone}
                </p>
                {request.items.length > 0 ? (
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {request.items
                      .map(
                        (item) =>
                          `${item.productNameSnapshot}${item.skuSnapshot ? ` (${item.skuSnapshot})` : ""}`,
                      )
                      .join(", ")}
                  </p>
                ) : null}
                {request.message ? (
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {request.message}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <form
                  action={updateQuoteRequestStatusAction}
                  className="flex items-center gap-2"
                >
                  <input type="hidden" name="id" value={request.id} />
                  <Select
                    name="status"
                    defaultValue={request.status}
                    aria-label={`Status for ${request.referenceNumber}`}
                    className="w-auto"
                  >
                    {["NEW", "IN_PROGRESS", "RESPONDED", "CLOSED", "SPAM"].map(
                      (status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ),
                    )}
                  </Select>
                  <button
                    type="submit"
                    className="rounded-[var(--radius-md)] bg-[var(--brand-primary)] px-3 py-2 text-xs font-medium text-white"
                  >
                    Update
                  </button>
                </form>
                {canDelete ? (
                  <button
                    type="button"
                    className="rounded-[var(--radius-md)] border border-red-600 px-3 py-2 text-xs font-medium text-red-600 disabled:opacity-50"
                    onClick={() => setConfirm(request)}
                    disabled={deletingId !== null}
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ))
      )}
      <AdminConfirmModal
        open={Boolean(confirm)}
        title={confirm ? `Delete ${confirm.referenceNumber}?` : undefined}
        message={ENQUIRY_DELETE_CONFIRMATION_MESSAGE}
        confirmLabel="Delete enquiry"
        loading={deletingId !== null}
        onCancel={() => {
          if (!deletingId) setConfirm(null);
        }}
        onConfirm={deleteEnquiry}
      />
    </>
  );
}
