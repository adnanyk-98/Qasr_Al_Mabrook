import assert from "node:assert/strict";
import test from "node:test";

import arMessages from "@/i18n/messages/ar.json";
import enMessages from "@/i18n/messages/en.json";
import {
  DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE,
  DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE,
  MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES,
  getCustomJacketsPosterSettings,
  resolveCustomJacketsPoster,
  shouldRenderCustomJacketsPoster,
  validateCustomJacketsPosterSettings,
  validateCustomJacketsPosterUpload,
} from "@/lib/custom-jackets-poster";

test("poster settings fall back to static files and existing locale translations", () => {
  const settings = getCustomJacketsPosterSettings(undefined);
  const english = resolveCustomJacketsPoster(settings, "en", {
    alt: enMessages.home.customJackets.posterAlt,
    heading: enMessages.home.customJackets.title,
    intro: enMessages.home.customJackets.subtitle,
    copy: enMessages.home.customJackets.posterCopy,
  });
  const arabic = resolveCustomJacketsPoster(settings, "ar", {
    alt: arMessages.home.customJackets.posterAlt,
    heading: arMessages.home.customJackets.title,
    intro: arMessages.home.customJackets.subtitle,
    copy: arMessages.home.customJackets.posterCopy,
  });

  assert.equal(english.desktopImageUrl, DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE);
  assert.equal(english.mobileImageUrl, DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE);
  assert.equal(english.heading, enMessages.home.customJackets.title);
  assert.equal(english.intro, enMessages.home.customJackets.subtitle);
  assert.equal(english.copy, enMessages.home.customJackets.posterCopy);
  assert.equal(english.alt, enMessages.home.customJackets.posterAlt);
  assert.equal(arabic.heading, arMessages.home.customJackets.title);
  assert.equal(arabic.intro, arMessages.home.customJackets.subtitle);
  assert.equal(arabic.copy, arMessages.home.customJackets.posterCopy);
  assert.equal(arabic.alt, arMessages.home.customJackets.posterAlt);
  assert.equal(settings.isPublished, true);
});

test("empty poster fields fall back independently and unpublished settings stay unpublished", () => {
  const settings = getCustomJacketsPosterSettings({
    customJacketsPoster: {
      headingEn: "Managed heading",
      isPublished: false,
    },
  });
  const resolved = resolveCustomJacketsPoster(settings, "en", {
    alt: "Default alt",
    heading: "Default heading",
    intro: "Default intro",
    copy: "Default copy",
  });

  assert.equal(resolved.heading, "Managed heading");
  assert.equal(resolved.intro, "Default intro");
  assert.equal(resolved.copy, "Default copy");
  assert.equal(settings.isPublished, false);
  assert.equal(shouldRenderCustomJacketsPoster(settings), false);
  assert.equal(
    shouldRenderCustomJacketsPoster(getCustomJacketsPosterSettings({})),
    true,
  );
});

test("poster upload validation accepts supported image types and exact ratio boundaries", () => {
  for (const mimeType of ["image/webp", "image/png", "image/jpeg"]) {
    assert.equal(
      validateCustomJacketsPosterUpload({
        role: "desktop",
        mimeType,
        size: MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES,
        width: 2400,
        height: 1028,
      }).ok,
      true,
    );
  }

  assert.equal(
    validateCustomJacketsPosterUpload({
      role: "desktop",
      mimeType: "image/webp",
      size: 100,
      width: 2200,
      height: 1000,
    }).ok,
    true,
  );
  assert.equal(
    validateCustomJacketsPosterUpload({
      role: "desktop",
      mimeType: "image/webp",
      size: 100,
      width: 2450,
      height: 1000,
    }).ok,
    true,
  );
  assert.equal(
    validateCustomJacketsPosterUpload({
      role: "mobile",
      mimeType: "image/png",
      size: 100,
      width: 1200,
      height: 960,
    }).ok,
    true,
  );
});

test("poster upload validation rejects unsupported type, oversize, narrow and invalid-ratio images", () => {
  const invalidCases = [
    {
      role: "desktop" as const,
      mimeType: "image/gif",
      size: 100,
      width: 2400,
      height: 1028,
    },
    {
      role: "desktop" as const,
      mimeType: "image/webp",
      size: MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES + 1,
      width: 2400,
      height: 1028,
    },
    {
      role: "desktop" as const,
      mimeType: "image/webp",
      size: 100,
      width: 1599,
      height: 700,
    },
    {
      role: "desktop" as const,
      mimeType: "image/webp",
      size: 100,
      width: 2400,
      height: 1200,
    },
    {
      role: "mobile" as const,
      mimeType: "image/png",
      size: 100,
      width: 800,
      height: 600,
    },
  ];

  for (const input of invalidCases) {
    assert.equal(validateCustomJacketsPosterUpload(input).ok, false);
  }
});

test("poster setting validation enforces text lengths and allowed image origins", () => {
  const validSettings = getCustomJacketsPosterSettings({});
  assert.equal(validateCustomJacketsPosterSettings(validSettings).ok, true);
  assert.equal(
    validateCustomJacketsPosterSettings({
      ...validSettings,
      copyEn: "x".repeat(201),
    }).ok,
    false,
  );
  assert.equal(
    validateCustomJacketsPosterSettings({
      ...validSettings,
      desktopImageUrl: "https://example.invalid/banner.webp",
    }).ok,
    false,
  );
  assert.equal(
    validateCustomJacketsPosterSettings(
      {
        ...validSettings,
        desktopImageUrl:
          "https://media.qasralmabrook.com/homepage/custom-jackets-poster/banner.webp",
      },
      "https://media.qasralmabrook.com",
    ).ok,
    true,
  );
});
