import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import sharp from "sharp";

import { serverEnv } from "@/config/env";
import {
  generateR2PublicUrl,
  PUBLIC_MEDIA_CACHE_CONTROL,
  versionR2Filename,
} from "@/lib/catalogue-import";
import {
  CUSTOM_JACKETS_POSTER_IMAGE_PREFIX,
  MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES,
  validateCustomJacketsPosterUpload,
} from "@/lib/custom-jackets-poster";
import { getCurrentAdmin } from "@/server/services/admin-auth";

export async function POST(request: Request) {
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

    const formData = await request.formData();
    const file = formData.get("imageFile");
    const roleValue = formData.get("role");
    if (
      !(file instanceof File) ||
      (roleValue !== "desktop" && roleValue !== "mobile")
    ) {
      return NextResponse.json(
        { success: false, error: "Choose an image and banner type." },
        { status: 400 },
      );
    }
    if (file.size <= 0 || file.size > MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "The image must be greater than 0 bytes and no larger than 2 MB.",
        },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const metadataResult = await sharp(buffer)
      .metadata()
      .then(
        (metadata: { format?: string; width?: number; height?: number }) => ({
          ok: true as const,
          metadata,
        }),
        () => ({ ok: false as const }),
      );
    if (!metadataResult.ok) {
      return NextResponse.json(
        { success: false, error: "The uploaded file is not a readable image." },
        { status: 400 },
      );
    }

    const expectedFormat = {
      "image/jpeg": "jpeg",
      "image/png": "png",
      "image/webp": "webp",
    }[file.type.trim().toLowerCase()];
    if (metadataResult.metadata.format !== expectedFormat) {
      return NextResponse.json(
        {
          success: false,
          error: "The image contents do not match the selected file type.",
        },
        { status: 400 },
      );
    }

    const validation = validateCustomJacketsPosterUpload({
      role: roleValue,
      mimeType: file.type,
      size: file.size,
      width: metadataResult.metadata.width,
      height: metadataResult.metadata.height,
    });
    if (!validation.ok) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 },
      );
    }

    const {
      R2_ACCOUNT_ID: accountId,
      R2_BUCKET_NAME: bucket,
      R2_PUBLIC_BASE_URL: publicBase,
      R2_ACCESS_KEY_ID: accessKeyId,
      R2_SECRET_ACCESS_KEY: secretAccessKey,
    } = serverEnv;
    if (!accountId || !bucket || !publicBase || !accessKeyId || !secretAccessKey) {
      return NextResponse.json(
        { success: false, error: "Image storage is not configured." },
        { status: 500 },
      );
    }

    const filename = versionR2Filename(file.name || "custom-jackets-poster.webp");
    const objectKey = `${CUSTOM_JACKETS_POSTER_IMAGE_PREFIX}${filename}`;
    const client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Body: buffer,
        ContentType: validation.mimeType,
        CacheControl: PUBLIC_MEDIA_CACHE_CONTROL,
      }),
    );

    return NextResponse.json({
      success: true,
      url: generateR2PublicUrl(publicBase, objectKey),
      width: validation.width,
      height: validation.height,
    });
  } catch (error) {
    console.error("Failed to upload custom jackets poster", error);
    return NextResponse.json(
      { success: false, error: "Image upload failed. Please try again." },
      { status: 500 },
    );
  }
}
