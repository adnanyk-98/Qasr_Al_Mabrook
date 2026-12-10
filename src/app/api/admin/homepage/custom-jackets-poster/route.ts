import { NextResponse } from "next/server";

import { serverEnv } from "@/config/env";
import { CUSTOM_JACKET_SECTION_TYPE } from "@/lib/custom-jackets";
import { validateCustomJacketsPosterSettings } from "@/lib/custom-jackets-poster";
import { invalidateHomepagePublicCache } from "@/lib/public-cache";
import {
  createHomepageSection,
  getHomepageSectionByType,
  updateHomepageSection,
} from "@/server/repositories/catalog-admin";
import { getCurrentAdmin } from "@/server/services/admin-auth";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 },
      );
    }
    if (admin.role !== "ADMIN" && admin.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, error: "Administrator access required." },
        { status: 403 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid poster settings." },
        { status: 400 },
      );
    }

    const validation = validateCustomJacketsPosterSettings(
      body,
      serverEnv.R2_PUBLIC_BASE_URL,
    );
    if (!validation.ok) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 },
      );
    }

    const existing = await getHomepageSectionByType(CUSTOM_JACKET_SECTION_TYPE);
    if (existing) {
      const currentConfig = isRecord(existing.configurationJson)
        ? existing.configurationJson
        : {};
      const saved = await updateHomepageSection({
        id: existing.id,
        status: "PUBLISHED",
        configurationJson: {
          ...currentConfig,
          customJacketsPoster: validation.settings,
        },
      });
      if (!saved) throw new Error("Custom jackets poster could not be saved.");
    } else {
      await createHomepageSection({
        sectionType: CUSTOM_JACKET_SECTION_TYPE,
        status: "PUBLISHED",
        sortOrder: "0",
        configurationJson: { customJacketsPoster: validation.settings },
      });
    }

    await invalidateHomepagePublicCache();
    return NextResponse.json({ success: true, settings: validation.settings });
  } catch (error) {
    console.error("Failed to save custom jackets poster", error);
    return NextResponse.json(
      { success: false, error: "The poster could not be saved. Please try again." },
      { status: 500 },
    );
  }
}
