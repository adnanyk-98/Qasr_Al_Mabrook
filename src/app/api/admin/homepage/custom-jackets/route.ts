import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";

import { serverEnv } from "@/config/env";
import { generateR2PublicUrl } from "@/lib/catalogue-import";
import {
  addCustomJacketItem,
  CUSTOM_JACKET_IMAGE_PREFIX,
  CUSTOM_JACKET_SECTION_TYPE,
  deleteCustomJacketItem,
  getCustomJacketItems,
  isCustomJacketObjectKey,
  MAX_CUSTOM_JACKET_ITEMS,
  type CustomJacketItem,
  validateCustomJacketItems,
} from "@/lib/custom-jackets";
import { invalidateHomepagePublicCache } from "@/lib/public-cache";
import {
  createHomepageSection,
  getHomepageSectionByType,
  updateHomepageSection,
} from "@/server/repositories/catalog-admin";
import { getCurrentAdmin } from "@/server/services/admin-auth";

function jsonError(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

async function readJson(request: Request) {
  try {
    return { ok: true as const, body: (await request.json()) as unknown };
  } catch {
    return { ok: false as const };
  }
}

async function authorizeAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) return jsonError("Authentication required.", 401);
  if (admin.role !== "ADMIN" && admin.role !== "SUPER_ADMIN") {
    return jsonError("Administrator access required.", 403);
  }
  return null;
}

function hasValidImageReference(item: CustomJacketItem): boolean {
  if (!item.imageUrl) return !item.imageObjectKey;
  const publicBase = serverEnv.R2_PUBLIC_BASE_URL;
  return Boolean(
    publicBase &&
    item.imageObjectKey &&
    isCustomJacketObjectKey(item.imageObjectKey) &&
    item.imageUrl === generateR2PublicUrl(publicBase, item.imageObjectKey),
  );
}

async function saveItems(items: CustomJacketItem[]) {
  const existing = await getHomepageSectionByType(CUSTOM_JACKET_SECTION_TYPE);
  if (existing) {
    const updated = await updateHomepageSection({
      id: existing.id,
      status: "PUBLISHED",
      configurationJson: { items },
    });
    if (!updated) throw new Error("Custom jacket section could not be updated.");
    return;
  }

  await createHomepageSection({
    sectionType: CUSTOM_JACKET_SECTION_TYPE,
    status: "PUBLISHED",
    sortOrder: "0",
    configurationJson: { items },
  });
}

function getRemovedObjectKeys(
  previousItems: readonly CustomJacketItem[],
  nextItems: readonly CustomJacketItem[],
): string[] {
  const retainedKeys = new Set(
    nextItems.flatMap((item) => (item.imageObjectKey ? [item.imageObjectKey] : [])),
  );
  return [
    ...new Set(
      previousItems.flatMap((item) =>
        item.imageObjectKey && !retainedKeys.has(item.imageObjectKey)
          ? [item.imageObjectKey]
          : [],
      ),
    ),
  ].filter(
    (key) => key.startsWith(CUSTOM_JACKET_IMAGE_PREFIX) && isCustomJacketObjectKey(key),
  );
}

async function cleanRemovedObjects(objectKeys: readonly string[]) {
  if (objectKeys.length === 0) return;
  const {
    R2_ACCOUNT_ID: accountId,
    R2_BUCKET_NAME: bucket,
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
  } = serverEnv;
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) {
    console.error(
      "Custom jacket photos could not be cleaned up because image storage is not configured.",
    );
    return;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  await Promise.all(
    objectKeys.map(async (Key) => {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key }));
      } catch (error) {
        console.error("Failed to remove replaced custom jacket image", error);
      }
    }),
  );
}

async function persistAndInvalidate(
  previousItems: readonly CustomJacketItem[],
  nextItems: CustomJacketItem[],
) {
  await saveItems(nextItems);
  await invalidateHomepagePublicCache();
  await cleanRemovedObjects(getRemovedObjectKeys(previousItems, nextItems));
}

export async function POST(request: Request) {
  try {
    const authorizationError = await authorizeAdmin();
    if (authorizationError) return authorizationError;

    const parsedBody = await readJson(request);
    if (!parsedBody.ok) return jsonError("Invalid JSON body.", 400);
    const body = parsedBody.body;
    const itemValue =
      typeof body === "object" && body !== null && "item" in body
        ? (body as { item?: unknown }).item
        : undefined;
    const validation = validateCustomJacketItems([itemValue]);
    if (!validation.ok) return jsonError(validation.error, 400);

    const existing = await getHomepageSectionByType(CUSTOM_JACKET_SECTION_TYPE);
    const currentItems = getCustomJacketItems(existing?.configurationJson);
    if (currentItems.some((item) => item.id === validation.items[0].id)) {
      return jsonError("A jacket item with that ID already exists.", 409);
    }
    const nextItems = addCustomJacketItem(currentItems, validation.items[0]);
    if (nextItems.length > MAX_CUSTOM_JACKET_ITEMS) {
      return jsonError(
        `A maximum of ${MAX_CUSTOM_JACKET_ITEMS} items is allowed.`,
        400,
      );
    }
    if (!nextItems.every(hasValidImageReference)) {
      return jsonError(
        "Jacket photos must be uploaded through the image upload form.",
        400,
      );
    }

    await persistAndInvalidate(currentItems, nextItems);
    return NextResponse.json({ success: true, items: nextItems });
  } catch (error) {
    console.error("Failed to add custom jacket item", error);
    return jsonError("Could not save the jacket item. Please try again.", 500);
  }
}

export async function PUT(request: Request) {
  try {
    const authorizationError = await authorizeAdmin();
    if (authorizationError) return authorizationError;

    const parsedBody = await readJson(request);
    if (!parsedBody.ok) return jsonError("Invalid JSON body.", 400);
    const body = parsedBody.body;
    const itemsValue =
      typeof body === "object" && body !== null && "items" in body
        ? (body as { items?: unknown }).items
        : undefined;
    const validation = validateCustomJacketItems(itemsValue);
    if (!validation.ok) return jsonError(validation.error, 400);
    if (!validation.items.every(hasValidImageReference)) {
      return jsonError(
        "Jacket photos must be uploaded through the image upload form.",
        400,
      );
    }

    const existing = await getHomepageSectionByType(CUSTOM_JACKET_SECTION_TYPE);
    const currentItems = getCustomJacketItems(existing?.configurationJson);
    await persistAndInvalidate(currentItems, validation.items);
    return NextResponse.json({ success: true, items: validation.items });
  } catch (error) {
    console.error("Failed to update custom jacket items", error);
    return jsonError("Could not save jacket changes. Please try again.", 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const authorizationError = await authorizeAdmin();
    if (authorizationError) return authorizationError;

    const parsedBody = await readJson(request);
    if (!parsedBody.ok) return jsonError("Invalid JSON body.", 400);
    const body = parsedBody.body;
    const rawItemId =
      typeof body === "object" && body !== null && "itemId" in body
        ? (body as { itemId?: unknown }).itemId
        : undefined;
    if (typeof rawItemId !== "string" || !rawItemId.trim()) {
      return jsonError("A jacket item ID is required.", 400);
    }
    const itemId = rawItemId.trim();

    const existing = await getHomepageSectionByType(CUSTOM_JACKET_SECTION_TYPE);
    const currentItems = getCustomJacketItems(existing?.configurationJson);
    if (!currentItems.some((item) => item.id === itemId)) {
      return jsonError("Jacket item not found.", 404);
    }
    const nextItems = deleteCustomJacketItem(currentItems, itemId);
    await persistAndInvalidate(currentItems, nextItems);
    return NextResponse.json({ success: true, items: nextItems });
  } catch (error) {
    console.error("Failed to delete custom jacket item", error);
    return jsonError("Could not delete the jacket item. Please try again.", 500);
  }
}
