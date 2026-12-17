import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import {
  buildLoopedCategorySequence,
  readLocalizedConfigString,
  resolveHomepageHighlightsHeadingLevel,
  resolvePageDirection,
} from "@/lib/homepage-content";
import { localizedHref } from "@/lib/locales";

const heroConfig = {
  title: { en: "Classic Collection", ar: "مجموعة كلاسيكية" },
  subtitle: { en: "Handpicked for gifting" },
  desktopImageUrl: { en: "https://cdn.example.com/en-banner.jpg" },
};

test("uses English values as a fallback when Arabic content is missing", () => {
  assert.equal(readLocalizedConfigString(heroConfig, "title", "ar"), "مجموعة كلاسيكية");
  assert.equal(
    readLocalizedConfigString(heroConfig, "subtitle", "ar"),
    "Handpicked for gifting",
  );
  assert.equal(
    readLocalizedConfigString(heroConfig, "desktopImageUrl", "ar"),
    "https://cdn.example.com/en-banner.jpg",
  );
});

test("resolves RTL and LTR direction from the active locale", () => {
  assert.equal(resolvePageDirection("ar"), "rtl");
  assert.equal(resolvePageDirection("en"), "ltr");
});

test("selects the homepage primary heading level based on hero presence", () => {
  assert.equal(resolveHomepageHighlightsHeadingLevel(true), "h1");
  assert.equal(resolveHomepageHighlightsHeadingLevel(false), "h2");
});

test("renders the homepage primary heading before the custom jackets section", () => {
  const homepage = readFileSync(
    join(process.cwd(), "src/app/[locale]/(with-loading)/page.tsx"),
    "utf8",
  );
  const primaryHeadingIndex = homepage.indexOf(
    "resolveHomepageHighlightsHeadingLevel(heroSections.length > 0)",
  );
  const jacketsSectionIndex = homepage.indexOf("<CustomDesignJacketsSection");
  assert.notEqual(primaryHeadingIndex, -1);
  assert.notEqual(jacketsSectionIndex, -1);
  assert.ok(primaryHeadingIndex < jacketsSectionIndex);
});

test("product listing card names use section-level headings", () => {
  const productCard = readFileSync(
    join(process.cwd(), "src/components/public/product-card.tsx"),
    "utf8",
  );
  const productPage = readFileSync(
    join(process.cwd(), "src/app/[locale]/(with-loading)/products/[slug]/page.tsx"),
    "utf8",
  );
  assert.match(productCard, /headingLevel = "h2"/u);
  assert.match(productCard, /const Heading = headingLevel/u);
  assert.match(
    productCard,
    /<Heading\b[^>]*>\s*\{product\.name\}\s*<\/Heading>/u,
  );
  assert.match(productPage, /headingLevel="h3"/u);
});

test("duplicates category sequences to keep the marquee seamless", () => {
  const looped = buildLoopedCategorySequence(["A", "B", "C"]);
  assert.deepEqual(looped, ["A", "B", "C", "A", "B", "C"]);
  assert.equal(looped.length, 6);
});

test("resolves locale-neutral and legacy localized CTA paths", () => {
  assert.equal(localizedHref("en", "/store-locator"), "/en/store-locator");
  assert.equal(localizedHref("ar", "/store-locator"), "/ar/store-locator");
  assert.equal(localizedHref("en", "/en/store-locator"), "/en/store-locator");
  assert.equal(localizedHref("ar", "/ar/store-locator"), "/ar/store-locator");
  assert.equal(
    localizedHref("ar", "https://example.com/foo"),
    "https://example.com/foo",
  );
  assert.equal(
    localizedHref("en", "/store-locator?city=Dubai#map"),
    "/en/store-locator?city=Dubai#map",
  );
});
