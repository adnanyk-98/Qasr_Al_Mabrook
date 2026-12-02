import { z } from "zod";

const enquiryIdSchema = z.string().uuid();
const quoteRequestStatusSchema = z.enum([
  "NEW",
  "IN_PROGRESS",
  "RESPONDED",
  "CLOSED",
  "SPAM",
]);

export type QuoteRequestStatus = z.infer<typeof quoteRequestStatusSchema>;

type UpdateQuoteRequestStatusDependencies = {
  requireAdminSession: () => Promise<unknown>;
  updateStatus: (id: string, status: QuoteRequestStatus) => Promise<unknown>;
};

export function createQuoteRequestStatusUpdater({
  requireAdminSession,
  updateStatus,
}: UpdateQuoteRequestStatusDependencies) {
  return async function updateQuoteRequestStatus(id: unknown, status: unknown) {
    await requireAdminSession();

    const parsedId = enquiryIdSchema.safeParse(id);
    if (!parsedId.success) {
      return { ok: false as const, error: "Invalid enquiry ID" };
    }

    const parsedStatus = quoteRequestStatusSchema.safeParse(status);
    if (!parsedStatus.success) {
      return { ok: false as const, error: "Invalid enquiry status" };
    }

    await updateStatus(parsedId.data, parsedStatus.data);
    return { ok: true as const };
  };
}
