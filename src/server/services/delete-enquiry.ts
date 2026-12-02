import { z } from "zod";

const enquiryIdSchema = z.string().uuid();

type AdminSession = {
  role?: string | null;
};

type DeleteEnquiryDependencies = {
  getCurrentAdmin: () => Promise<AdminSession | null>;
  deleteQuoteRequestById: (id: string) => Promise<boolean>;
  logError?: (error: unknown) => void;
};

export type DeleteEnquiryResult = {
  status: number;
  body: { success: boolean; error?: string };
};

export function createDeleteEnquiryHandler({
  getCurrentAdmin,
  deleteQuoteRequestById,
  logError = (error) => console.error("Failed to delete enquiry", error),
}: DeleteEnquiryDependencies) {
  return async function handleDeleteEnquiry(id: string): Promise<DeleteEnquiryResult> {
    try {
      const admin = await getCurrentAdmin();
      if (!admin) {
        return {
          status: 401,
          body: { success: false, error: "Authentication required" },
        };
      }

      if (admin.role !== "ADMIN" && admin.role !== "SUPER_ADMIN") {
        return {
          status: 403,
          body: { success: false, error: "Administrator access required" },
        };
      }

      if (!enquiryIdSchema.safeParse(id).success) {
        return { status: 400, body: { success: false, error: "Invalid enquiry ID" } };
      }

      const deleted = await deleteQuoteRequestById(id);
      if (!deleted) {
        return { status: 404, body: { success: false, error: "Enquiry not found" } };
      }

      return { status: 200, body: { success: true } };
    } catch (error: unknown) {
      logError(error);
      return {
        status: 500,
        body: { success: false, error: "Unexpected server error" },
      };
    }
  };
}
