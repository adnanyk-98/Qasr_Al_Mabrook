import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/server/services/admin-auth";
import {
  deleteHomepageSectionById,
  getHomepageSectionById,
} from "@/server/repositories/catalog-admin";
import { invalidateHomepagePublicCache } from "@/lib/public-cache";
import { CUSTOM_JACKET_SECTION_TYPE } from "@/lib/custom-jackets";

type DeleteRequestBody = {
  sectionId?: string;
};

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });

  let body: DeleteRequestBody;
  try {
    body = (await request.json()) as DeleteRequestBody;
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const sectionId = String(body?.sectionId ?? "").trim();
  if (!sectionId) return NextResponse.json({ success: false, error: "sectionId required" }, { status: 400 });

  try {
    const section = await getHomepageSectionById(sectionId);
    if (section?.sectionType === CUSTOM_JACKET_SECTION_TYPE) {
      return NextResponse.json(
        { success: false, error: "Manage this section in the jacket showcase panel." },
        { status: 400 },
      );
    }
    const deleted = await deleteHomepageSectionById(sectionId);
    if (!deleted) return NextResponse.json({ success: false, error: "Section not found" }, { status: 404 });
    await invalidateHomepagePublicCache();
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Failed to delete homepage section", error);
    return NextResponse.json({ success: false, error: "Unexpected server error" }, { status: 500 });
  }
}
