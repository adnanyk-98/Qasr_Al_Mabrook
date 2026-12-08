import assert from "node:assert/strict";
import test from "node:test";

import arMessages from "@/i18n/messages/ar.json";
import enMessages from "@/i18n/messages/en.json";
import { siteConfig } from "@/config/site";
import { getCustomJacketActionHrefs } from "@/lib/homepage-contact";
import { buildTelephoneHref } from "@/lib/phone-display";
import {
  addCustomJacketItem,
  CUSTOM_JACKET_SECTION_TYPE,
  deleteCustomJacketItem,
  getCustomJacketItems,
  getDefaultCustomJacketItems,
  getHomepageHeroSections,
  getLocalizedCustomJacketItem,
  getPublishedCustomJacketItems,
  getCustomJacketSection,
  updateCustomJacketItem,
  validateCustomJacketUpload,
} from "@/lib/custom-jackets";

test("custom jacket configuration is normalized in sort order", () => {
  const defaults = getDefaultCustomJacketItems();
  const items = getCustomJacketItems({
    items: [
      { ...defaults[1], sortOrder: 3 },
      { ...defaults[0], sortOrder: 1 },
    ],
  });

  assert.deepEqual(
    items.map((item) => item.sortOrder),
    [1, 3],
  );
  assert.equal(getCustomJacketItems({ items: [] }).length, 0);
  assert.equal(getCustomJacketItems({}).length, defaults.length);
});

test("starter items have empty photo slots and published records take precedence", () => {
  const defaults = getDefaultCustomJacketItems();
  assert.equal(defaults.length, 3);
  assert.ok(defaults.every((item) => item.imageUrl === ""));
  assert.ok(defaults.every((item) => item.isPublished));

  const saved = {
    sectionType: CUSTOM_JACKET_SECTION_TYPE,
    status: "PUBLISHED",
    configurationJson: { items: [{ ...defaults[0], isPublished: false }, defaults[1]] },
  };
  assert.deepEqual(
    getPublishedCustomJacketItems(saved).map((item) => item.id),
    [defaults[1].id],
  );
  assert.deepEqual(
    getPublishedCustomJacketItems({ ...saved, status: "DRAFT" }).map((item) => item.id),
    defaults.map((item) => item.id),
  );
  assert.deepEqual(getPublishedCustomJacketItems(undefined), defaults);
});

test("custom jacket copy resolves in English and Arabic", () => {
  const item = getDefaultCustomJacketItems()[0];

  assert.equal(
    getLocalizedCustomJacketItem(item, "en").title,
    "Safety Jackets with Custom Company Branding",
  );
  assert.equal(
    getLocalizedCustomJacketItem(item, "ar").title,
    "سترات سلامة بهوية مخصصة للشركة",
  );
  assert.match(getLocalizedCustomJacketItem(item, "ar").description, /التطريز/u);
});

test("custom jacket action labels and destinations are localized", () => {
  assert.equal(enMessages.home.customJackets.cta, "Request a custom jacket quote");
  assert.equal(enMessages.home.customJackets.bulkCta, "Call us about bulk orders");
  assert.equal(arMessages.home.customJackets.cta, "اطلب عرض سعر لسترات مخصصة");
  assert.equal(
    arMessages.home.customJackets.bulkCta,
    "اتصل بنا لطلبات الكميات الكبيرة",
  );

  assert.deepEqual(getCustomJacketActionHrefs("en", siteConfig.contact.phone), {
    quote: "/en/contact-us",
    bulkOrder: buildTelephoneHref(siteConfig.contact.phone),
  });
  assert.deepEqual(getCustomJacketActionHrefs("ar", ""), {
    quote: "/ar/contact-us",
    bulkOrder: "/ar/contact-us?type=bulk",
  });
});

test("custom jacket item helpers add, update, and delete items", () => {
  const [first, second] = getDefaultCustomJacketItems();
  const added = { ...first, id: "added", sortOrder: 3 };
  const withAdded = addCustomJacketItem([first, second], added);
  assert.equal(withAdded.length, 3);
  assert.equal(withAdded[2].id, "added");

  const updated = { ...second, titleEn: "Updated jacket" };
  assert.equal(updateCustomJacketItem(withAdded, updated)[1].titleEn, "Updated jacket");
  assert.deepEqual(
    deleteCustomJacketItem(withAdded, first.id).map((item) => item.id),
    [second.id, added.id],
  );
});

test("custom jacket upload validation checks MIME, size, dimensions, and aspect ratio", () => {
  const valid = validateCustomJacketUpload({
    mimeType: "image/webp",
    size: 1024,
    width: 800,
    height: 1000,
  });
  assert.equal(valid.ok, true);

  assert.equal(
    validateCustomJacketUpload({
      mimeType: "image/gif",
      size: 1024,
      width: 800,
      height: 1000,
    }).ok,
    false,
  );
  assert.equal(
    validateCustomJacketUpload({
      mimeType: "image/jpeg",
      size: 8 * 1024 * 1024 + 1,
      width: 800,
      height: 1000,
    }).ok,
    false,
  );
  assert.equal(
    validateCustomJacketUpload({
      mimeType: "image/png",
      size: 1024,
      width: 399,
      height: 800,
    }).ok,
    false,
  );
  assert.equal(
    validateCustomJacketUpload({
      mimeType: "image/png",
      size: 1024,
      width: 400,
      height: 1200,
    }).ok,
    false,
  );
  assert.equal(
    validateCustomJacketUpload({
      mimeType: "image/png",
      size: 1024,
      width: 12_001,
      height: 800,
    }).ok,
    false,
  );
});

test("custom jacket section stays separate from hero carousel sections", () => {
  const sections = [
    { sectionType: "HERO", id: "hero" },
    { sectionType: CUSTOM_JACKET_SECTION_TYPE, id: "jackets" },
    { sectionType: "BRANDS", id: "brands" },
  ];

  assert.deepEqual(
    getHomepageHeroSections(sections).map((section) => section.id),
    ["hero"],
  );
  assert.equal(getCustomJacketSection(sections)?.id, "jackets");
});
