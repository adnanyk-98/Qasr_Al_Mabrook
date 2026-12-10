export const DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE =
  "/images/custom-vest-poster-desktop.webp";
export const DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE =
  "/images/custom-vest-poster-mobile.webp";
export const CUSTOM_JACKETS_POSTER_IMAGE_PREFIX = "homepage/custom-jackets-poster/";
export const MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;

const allowedImageMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

const textLimits = {
  altEn: 300,
  altAr: 300,
  headingEn: 120,
  headingAr: 120,
  introEn: 300,
  introAr: 300,
  copyEn: 200,
  copyAr: 200,
} as const;

export type CustomJacketsPosterSettings = {
  desktopImageUrl: string;
  mobileImageUrl: string;
  altEn: string;
  altAr: string;
  headingEn: string;
  headingAr: string;
  introEn: string;
  introAr: string;
  copyEn: string;
  copyAr: string;
  isPublished: boolean;
};

export type CustomJacketsPosterDefaults = Pick<
  CustomJacketsPosterSettings,
  | "altEn"
  | "altAr"
  | "headingEn"
  | "headingAr"
  | "introEn"
  | "introAr"
  | "copyEn"
  | "copyAr"
>;

export type ResolvedCustomJacketsPoster = {
  desktopImageUrl: string;
  mobileImageUrl: string;
  alt: string;
  heading: string;
  intro: string;
  copy: string;
};

export type LocalizedCustomJacketsPosterDefaults = {
  alt: string;
  heading: string;
  intro: string;
  copy: string;
};

export type CustomJacketsPosterUploadValidationInput = {
  role: "desktop" | "mobile";
  mimeType?: string | null;
  size?: number | null;
  width?: number | null;
  height?: number | null;
};

export type CustomJacketsPosterUploadValidationResult =
  | { ok: true; width: number; height: number; mimeType: string }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getCustomJacketsPosterSettings(
  configurationJson: unknown,
): CustomJacketsPosterSettings {
  const config = isRecord(configurationJson) ? configurationJson : {};
  const poster = isRecord(config.customJacketsPoster) ? config.customJacketsPoster : {};

  const getString = (key: keyof CustomJacketsPosterSettings) => {
    const value = poster[key];
    return typeof value === "string" ? value : "";
  };

  return {
    desktopImageUrl: getString("desktopImageUrl"),
    mobileImageUrl: getString("mobileImageUrl"),
    altEn: getString("altEn"),
    altAr: getString("altAr"),
    headingEn: getString("headingEn"),
    headingAr: getString("headingAr"),
    introEn: getString("introEn"),
    introAr: getString("introAr"),
    copyEn: getString("copyEn"),
    copyAr: getString("copyAr"),
    isPublished: typeof poster.isPublished === "boolean" ? poster.isPublished : true,
  };
}

export function resolveCustomJacketsPoster(
  settings: CustomJacketsPosterSettings,
  locale: "en" | "ar",
  defaults: LocalizedCustomJacketsPosterDefaults,
): ResolvedCustomJacketsPoster {
  const localizedText = {
    alt: locale === "ar" ? settings.altAr : settings.altEn,
    heading: locale === "ar" ? settings.headingAr : settings.headingEn,
    intro: locale === "ar" ? settings.introAr : settings.introEn,
    copy: locale === "ar" ? settings.copyAr : settings.copyEn,
  };
  const localized = (field: keyof typeof localizedText) =>
    localizedText[field].trim() || defaults[field];

  return {
    desktopImageUrl:
      settings.desktopImageUrl.trim() || DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE,
    mobileImageUrl:
      settings.mobileImageUrl.trim() || DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE,
    alt: localized("alt"),
    heading: localized("heading"),
    intro: localized("intro"),
    copy: localized("copy"),
  };
}

export function shouldRenderCustomJacketsPoster(
  settings: CustomJacketsPosterSettings,
): boolean {
  return settings.isPublished;
}

export type CustomJacketsPosterSettingsValidationResult =
  { ok: true; settings: CustomJacketsPosterSettings } | { ok: false; error: string };

function isAllowedPosterImageUrl(
  value: string,
  role: "desktop" | "mobile",
  publicBaseUrl?: string,
): boolean {
  const defaultUrl =
    role === "desktop"
      ? DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE
      : DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE;
  if (!value || value === defaultUrl) return true;
  if (!publicBaseUrl) return false;

  const normalizedBase = publicBaseUrl.replace(/\/+$/u, "");
  const objectPrefix = `${normalizedBase}/${CUSTOM_JACKETS_POSTER_IMAGE_PREFIX}`;
  if (!value.startsWith(objectPrefix)) return false;

  const filename = value.slice(objectPrefix.length);
  if (
    !filename ||
    filename.includes("/") ||
    filename.includes("\\") ||
    filename === "." ||
    filename === ".."
  ) {
    return false;
  }

  try {
    const url = new URL(value);
    const base = new URL(normalizedBase);
    return (
      url.origin === base.origin &&
      !url.search &&
      !url.hash &&
      url.pathname.startsWith(
        `${base.pathname.replace(/\/+$/u, "")}/${CUSTOM_JACKETS_POSTER_IMAGE_PREFIX}`,
      )
    );
  } catch {
    return false;
  }
}

export function validateCustomJacketsPosterSettings(
  value: unknown,
  publicBaseUrl?: string,
): CustomJacketsPosterSettingsValidationResult {
  if (!isRecord(value)) {
    return { ok: false, error: "Poster settings must be an object." };
  }

  const fields = Object.keys(textLimits) as (keyof typeof textLimits)[];
  const textValues: Record<keyof typeof textLimits, string> = {
    altEn: "",
    altAr: "",
    headingEn: "",
    headingAr: "",
    introEn: "",
    introAr: "",
    copyEn: "",
    copyAr: "",
  };
  for (const field of fields) {
    const fieldValue = value[field];
    if (typeof fieldValue !== "string") {
      return { ok: false, error: "Complete every poster text field." };
    }
    if (fieldValue.length > textLimits[field]) {
      return {
        ok: false,
        error: `${field} must be ${textLimits[field]} characters or fewer.`,
      };
    }
    textValues[field] = fieldValue.trim();
  }

  if (
    typeof value.desktopImageUrl !== "string" ||
    typeof value.mobileImageUrl !== "string" ||
    typeof value.isPublished !== "boolean"
  ) {
    return { ok: false, error: "Poster image or publication settings are invalid." };
  }

  if (
    value.desktopImageUrl.length > 2048 ||
    value.mobileImageUrl.length > 2048 ||
    !isAllowedPosterImageUrl(value.desktopImageUrl, "desktop", publicBaseUrl) ||
    !isAllowedPosterImageUrl(value.mobileImageUrl, "mobile", publicBaseUrl)
  ) {
    return { ok: false, error: "Choose an uploaded image or reset to the default." };
  }

  const settings = {
    desktopImageUrl: value.desktopImageUrl.trim(),
    mobileImageUrl: value.mobileImageUrl.trim(),
    ...textValues,
  };

  return {
    ok: true,
    settings: { ...settings, isPublished: value.isPublished },
  };
}

export function validateCustomJacketsPosterUpload(
  input: CustomJacketsPosterUploadValidationInput,
): CustomJacketsPosterUploadValidationResult {
  const mimeType = input.mimeType?.trim().toLowerCase();
  if (!mimeType || !allowedImageMimeTypes.has(mimeType)) {
    return { ok: false, error: "Use a WebP, PNG, or JPEG image." };
  }

  const size = Number(input.size ?? 0);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: "The image file is empty or unreadable." };
  }
  if (size > MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES) {
    return { ok: false, error: "The image must be no larger than 2 MB." };
  }

  const width = Number(input.width ?? 0);
  const height = Number(input.height ?? 0);
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return { ok: false, error: "Unable to read the image dimensions." };
  }

  const minimumWidth = input.role === "desktop" ? 1600 : 800;
  if (width < minimumWidth) {
    return {
      ok: false,
      error: `${input.role === "desktop" ? "Desktop" : "Mobile"} banner must be at least ${minimumWidth}px wide.`,
    };
  }
  if (width > 12_000 || height > 12_000 || width * height > 100_000_000) {
    return {
      ok: false,
      error: "The image dimensions are too large to process safely.",
    };
  }

  const aspectRatio = width / height;
  const [minimumRatio, maximumRatio] =
    input.role === "desktop" ? [2.2, 2.45] : [1.2, 1.3];
  if (aspectRatio < minimumRatio || aspectRatio > maximumRatio) {
    return {
      ok: false,
      error: `${input.role === "desktop" ? "Desktop" : "Mobile"} banner ratio must be between ${minimumRatio}:1 and ${maximumRatio}:1.`,
    };
  }

  return { ok: true, width, height, mimeType };
}
