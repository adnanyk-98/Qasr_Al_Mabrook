import { NextResponse } from "next/server";

import { deleteQuoteRequestById } from "@/server/repositories/enquiries";
import { getCurrentAdmin } from "@/server/services/admin-auth";
import { createDeleteEnquiryHandler } from "@/server/services/delete-enquiry";

const handleDeleteEnquiry = createDeleteEnquiryHandler({
  getCurrentAdmin,
  deleteQuoteRequestById,
});

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await handleDeleteEnquiry(id);
  return NextResponse.json(result.body, { status: result.status });
}
