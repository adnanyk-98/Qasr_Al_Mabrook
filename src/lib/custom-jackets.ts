import type { Locale } from "@/lib/locales";

export const CUSTOM_JACKET_SECTION_TYPE = "CUSTOM_DESIGN_JACKET";
// Deprecated card-item helpers are retained so existing configuration can be recovered.
export const MAX_CUSTOM_JACKET_ITEMS = 12;
export const MAX_CUSTOM_JACKET_IMAGE_SIZE_BYTES = 8 * 1024 * 1024;
export const CUSTOM_JACKET_IMAGE_PREFIX = "homepage/custom-jackets/";

const allowedImageMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export type CustomJacketItem = {
  id: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  badgeEn?: string;
  badgeAr?: string;
  imageUrl: string;
  imageObjectKey?: string;
  altEn?: string;
  altAr?: string;
  sortOrder: number;
  isPublished: boolean;
};

export type CustomJacketSectionRecord = {
  sectionType: string;
  status: string;
  configurationJson: unknown;
};

export type CustomJacketUploadValidationInput = {
  mimeType?: string | null;
  size?: number | null;
  width?: number | null;
  height?: number | null;
};

export type CustomJacketUploadValidationResult =
  | { ok: true; width: number; height: number; mimeType: string }
  | { ok: false; error: string };

export function getDefaultCustomJacketItems(): CustomJacketItem[] {
  return [
    {
      id: "custom-jacket-logo-embroidery",
      titleEn: "Safety Jackets with Custom Company Branding",
      titleAr: "سترات سلامة بهوية مخصصة للشركة",
      descriptionEn:
        "Explore options for adding your company logo through printing or embroidery. Final placement and finish can be discussed for your order.",
      descriptionAr:
        "استكشف خيارات إضافة شعار شركتك بالطباعة أو التطريز. يمكن مناقشة موضع الشعار والتشطيب النهائي لطلبك.",
      badgeEn: "Logo & Embroidery",
      badgeAr: "الشعار والتطريز",
      imageUrl: "",
      altEn: "Custom company logo options for a safety jacket",
      altAr: "خيارات شعار الشركة على سترة السلامة",
      sortOrder: 0,
      isPublished: true,
    },
    {
      id: "custom-jacket-high-visibility",
      titleEn: "High-Visibility Colours and Reflective Details",
      titleAr: "ألوان عالية الوضوح وتفاصيل عاكسة",
      descriptionEn:
        "Discuss jacket colour choices and reflective-strip layouts for your team. Options depend on the design you request.",
      descriptionAr:
        "ناقش ألوان السترات وتوزيع الشرائط العاكسة لفريقك. تعتمد الخيارات على التصميم الذي تطلبه.",
      badgeEn: "Colour & Reflective Details",
      badgeAr: "الألوان والتفاصيل العاكسة",
      imageUrl: "",
      altEn: "High-visibility colour and reflective detail options",
      altAr: "خيارات الألوان عالية الوضوح والتفاصيل العاكسة",
      sortOrder: 1,
      isPublished: true,
    },
    {
      id: "custom-jacket-team-identification",
      titleEn: "Department and Role Identification",
      titleAr: "تمييز الأقسام والمهام",
      descriptionEn:
        "Add department names, team identifiers, or role labels to help tailor the jacket design to your organization.",
      descriptionAr:
        "أضف أسماء الأقسام أو تعريفات الفرق أو مسميات المهام لتخصيص تصميم السترة بما يناسب مؤسستك.",
      badgeEn: "Team & Role ID",
      badgeAr: "تعريف الفريق والمهام",
      imageUrl: "",
      altEn: "Department and role identification options for safety jackets",
      altAr: "خيارات تمييز الأقسام والمهام على سترات السلامة",
      sortOrder: 2,
      isPublished: true,
    },
  ];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function parseItem(value: unknown): CustomJacketItem | null {
  if (!isRecord(value)) return null;
  const {
    id,
    titleEn,
    titleAr,
    descriptionEn,
    descriptionAr,
    imageUrl,
    sortOrder,
    isPublished,
  } = value;

  if (
    typeof id !== "string" ||
    !id.trim() ||
    typeof titleEn !== "string" ||
    typeof titleAr !== "string" ||
    typeof descriptionEn !== "string" ||
    typeof descriptionAr !== "string" ||
    typeof imageUrl !== "string" ||
    typeof sortOrder !== "number" ||
    !Number.isFinite(sortOrder) ||
    typeof isPublished !== "boolean"
  ) {
    return null;
  }

  return {
    id: id.trim(),
    titleEn,
    titleAr,
    descriptionEn,
    descriptionAr,
    badgeEn: optionalString(value.badgeEn),
    badgeAr: optionalString(value.badgeAr),
    imageUrl,
    imageObjectKey: optionalString(value.imageObjectKey),
    altEn: optionalString(value.altEn),
    altAr: optionalString(value.altAr),
    sortOrder,
    isPublished,
  };
}

export function getCustomJacketItems(configurationJson: unknown): CustomJacketItem[] {
  if (!isRecord(configurationJson) || !Array.isArray(configurationJson.items)) {
    return getDefaultCustomJacketItems();
  }

  return configurationJson.items
    .map(parseItem)
    .filter((item): item is CustomJacketItem => item !== null)
    .sort((left, right) => left.sortOrder - right.sortOrder);
}

export function getPublishedCustomJacketItems(
  section: CustomJacketSectionRecord | null | undefined,
): CustomJacketItem[] {
  if (
    !section ||
    section.sectionType !== CUSTOM_JACKET_SECTION_TYPE ||
    section.status !== "PUBLISHED"
  ) {
    return getDefaultCustomJacketItems();
  }

  return getCustomJacketItems(section.configurationJson).filter(
    (item) => item.isPublished,
  );
}

export function getLocalizedCustomJacketItem(item: CustomJacketItem, locale: Locale) {
  return {
    title: locale === "ar" ? item.titleAr : item.titleEn,
    description: locale === "ar" ? item.descriptionAr : item.descriptionEn,
    badge: locale === "ar" ? item.badgeAr : item.badgeEn,
    alt: locale === "ar" ? item.altAr : item.altEn,
  };
}

export function getHomepageHeroSections<T extends { sectionType: string }>(
  sections: readonly T[],
): T[] {
  return sections.filter((section) => section.sectionType.toUpperCase() === "HERO");
}

export function getCustomJacketSection<T extends { sectionType: string }>(
  sections: readonly T[],
): T | undefined {
  return sections.find((section) => section.sectionType === CUSTOM_JACKET_SECTION_TYPE);
}

export type CustomJacketItemsValidationResult =
  { ok: true; items: CustomJacketItem[] } | { ok: false; error: string };

export function validateCustomJacketItems(
  value: unknown,
): CustomJacketItemsValidationResult {
  if (!Array.isArray(value) || value.length > MAX_CUSTOM_JACKET_ITEMS) {
    return {
      ok: false,
      error: `Provide no more than ${MAX_CUSTOM_JACKET_ITEMS} jacket items.`,
    };
  }

  const items = value.map(parseItem);
  if (items.some((item) => !item)) {
    return { ok: false, error: "One or more jacket items are invalid." };
  }

  const parsedItems = items.filter((item): item is CustomJacketItem => item !== null);
  if (new Set(parsedItems.map((item) => item.id)).size !== parsedItems.length) {
    return { ok: false, error: "Jacket item IDs must be unique." };
  }

  for (const item of parsedItems) {
    if (
      item.id.length > 100 ||
      !item.titleEn.trim() ||
      !item.titleAr.trim() ||
      item.titleEn.length > 160 ||
      item.titleAr.length > 160 ||
      item.descriptionEn.length > 1200 ||
      item.descriptionAr.length > 1200 ||
      (item.badgeEn?.length ?? 0) > 80 ||
      (item.badgeAr?.length ?? 0) > 80 ||
      (item.altEn?.length ?? 0) > 300 ||
      (item.altAr?.length ?? 0) > 300 ||
      item.imageUrl.length > 2048 ||
      (item.imageObjectKey?.length ?? 0) > 512 ||
      !Number.isInteger(item.sortOrder) ||
      item.sortOrder < 0
    ) {
      return { ok: false, error: "Jacket item fields exceed allowed limits." };
    }
  }

  return { ok: true, items: parsedItems };
}

export function addCustomJacketItem(
  items: readonly CustomJacketItem[],
  item: CustomJacketItem,
): CustomJacketItem[] {
  return [...items, item].sort((left, right) => left.sortOrder - right.sortOrder);
}

export function updateCustomJacketItem(
  items: readonly CustomJacketItem[],
  updatedItem: CustomJacketItem,
): CustomJacketItem[] {
  return items
    .map((item) => (item.id === updatedItem.id ? updatedItem : item))
    .sort((left, right) => left.sortOrder - right.sortOrder);
}

export function deleteCustomJacketItem(
  items: readonly CustomJacketItem[],
  itemId: string,
): CustomJacketItem[] {
  return items.filter((item) => item.id !== itemId);
}

export function isAllowedCustomJacketImageMimeType(
  mimeType: string | null | undefined,
): boolean {
  return (
    typeof mimeType === "string" &&
    allowedImageMimeTypes.has(mimeType.trim().toLowerCase())
  );
}

export function validateCustomJacketUpload(
  input: CustomJacketUploadValidationInput,
): CustomJacketUploadValidationResult {
  const mimeType = input.mimeType?.trim().toLowerCase();
  if (!mimeType || !allowedImageMimeTypes.has(mimeType)) {
    return { ok: false, error: "Use a JPEG, PNG, or WebP image." };
  }

  const size = Number(input.size ?? 0);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: "The image file is empty or unreadable." };
  }
  if (size > MAX_CUSTOM_JACKET_IMAGE_SIZE_BYTES) {
    return { ok: false, error: "The image must be no larger than 8 MB." };
  }

  const width = Number(input.width ?? 0);
  const height = Number(input.height ?? 0);
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 400 ||
    height < 400
  ) {
    return { ok: false, error: "Images must be at least 400 × 400 pixels." };
  }

  const aspectRatio = width / height;
  if (aspectRatio < 0.5 || aspectRatio > 2) {
    return {
      ok: false,
      error: "Use an image with an aspect ratio between 1:2 and 2:1.",
    };
  }
  if (width > 12_000 || height > 12_000 || width * height > 100_000_000) {
    return {
      ok: false,
      error: "The image dimensions are too large to process safely.",
    };
  }

  return { ok: true, width, height, mimeType };
}

export function isCustomJacketObjectKey(value: string): boolean {
  if (!value.startsWith(CUSTOM_JACKET_IMAGE_PREFIX)) return false;
  const filename = value.slice(CUSTOM_JACKET_IMAGE_PREFIX.length);
  return (
    filename.length > 0 &&
    !filename.includes("/") &&
    !filename.includes("\\") &&
    filename !== "." &&
    filename !== ".."
  );
}
