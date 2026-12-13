import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import ProductGallery from "@/components/public/product-gallery";
import { blogArticles, getBlogArticleBySlug } from "@/lib/blog";
import {
  getCategoryLandingFallback,
  getCategoryLandingContent,
  getProductLandingContent,
} from "@/lib/catalogue-landing-content";
import {
  buildLocalizedSitemapEntries,
  getBlogArticleLastModified,
  getCategorySitemapLocales,
  getStaticSitemapLastModified,
} from "@/lib/sitemap";
import {
  createBlogPostingStructuredData,
  createProductMetadata,
  createPublicPageMetadata,
  applyProductIndexingMetadata,
} from "@/lib/seo";

test("Vaultex category and product landing content are localized", () => {
  for (const locale of ["en", "ar"] as const) {
    const category = getCategoryLandingContent(locale, "safety-shoes");
    const product = getProductLandingContent(locale, "vaultex-safety-shoes");
    assert.ok(category);
    assert.ok(product);
    assert.ok(
      category.links.some((link) => link.href === "/products/vaultex-safety-shoes"),
    );
    assert.ok(product.imageAlt);
  }
});

test("Vaultex product metadata uses the suggested title and description", () => {
  const product = getProductLandingContent("en", "vaultex-safety-shoes");
  assert.equal(product?.heading, "VAULTEX SAFETY SHOES");
  assert.equal(product?.seoTitle, "VAULTEX Safety Shoes | Qasr Al Mabrook");
  assert.match(
    product?.seoDescription ?? "",
    /listed in the Qasr Al Mabrook catalogue/,
  );
  assert.equal(product?.imageAlt, "VAULTEX safety shoes");
  assert.doesNotMatch(
    product?.description ?? "",
    /steel toe|anti-slip|puncture|electrical hazard|EN \d|brown|packaging/i,
  );
});

test("curated gallery alt overrides stored image alts; other products keep stored alts", () => {
  const image = {
    id: "fixture",
    publicUrl: "https://example.com/fixture.jpg",
    altTextEn: "Stored English image alt",
    altTextAr: "النص البديل المخزن",
  };
  const vaultexAlt = "VAULTEX safety shoes";
  const curatedMarkup = renderToStaticMarkup(
    createElement(ProductGallery, {
      images: [image],
      locale: "ar",
      productName: "VAULTEX SAFETY SHOES",
      imageAlt: vaultexAlt,
    }),
  );
  assert.match(curatedMarkup, new RegExp(`alt="${vaultexAlt}"`, "u"));
  assert.doesNotMatch(curatedMarkup, /Stored English image alt|النص البديل المخزن/u);

  const ordinaryMarkup = renderToStaticMarkup(
    createElement(ProductGallery, {
      images: [image],
      locale: "ar",
      productName: "Ordinary product",
    }),
  );
  assert.match(ordinaryMarkup, /alt="النص البديل المخزن"/u);
  assert.doesNotMatch(ordinaryMarkup, /Stored English image alt/u);
});

test("category fallback requires matching localized curated landing content", () => {
  const repository = readFileSync(
    join(process.cwd(), "src/server/repositories/public-catalog.ts"),
    "utf8",
  );
  const sourceCategory = {
    id: "fixture",
    slug: "safety-shoes",
    status: "PUBLISHED",
  };
  const category = getCategoryLandingFallback(sourceCategory, "ar");
  assert.ok(category);
  assert.equal(category.id, sourceCategory.id);
  assert.equal(category.name, "أحذية سلامة VAULTEX");
  assert.equal(category.hasExactLocaleTranslation, true);
  assert.match(
    repository,
    /return getCategoryLandingFallback\(fallback\[0\]\?\.category, locale\)/u,
  );

  assert.equal(
    getCategoryLandingFallback(
      { id: "untranslated", slug: "untranslated-category" },
      "ar",
    ),
    null,
  );
  assert.equal(getCategoryLandingFallback(undefined, "en"), null);
});

test("curated category sitemap entries include localized URLs and alternates", () => {
  const locales = getCategorySitemapLocales("safety-shoes", []);
  assert.deepEqual(locales, ["en", "ar"]);

  const entries = buildLocalizedSitemapEntries(
    "https://www.qasralmabrook.com",
    "/categories/safety-shoes",
    locales,
  );
  assert.deepEqual(
    entries.map((entry) => entry.url),
    [
      "https://www.qasralmabrook.com/en/categories/safety-shoes",
      "https://www.qasralmabrook.com/ar/categories/safety-shoes",
    ],
  );
  assert.deepEqual(entries[0].alternates?.languages, {
    en: "https://www.qasralmabrook.com/en/categories/safety-shoes",
    ar: "https://www.qasralmabrook.com/ar/categories/safety-shoes",
    "x-default": "https://www.qasralmabrook.com/en/categories/safety-shoes",
  });
  assert.deepEqual(getCategorySitemapLocales("untranslated-category", []), []);
});

test("localized sitemap entries retain locale-specific modification dates", () => {
  const entries = buildLocalizedSitemapEntries(
    "https://www.qasralmabrook.com",
    "/products/vaultex-safety-shoes",
    ["en", "ar"],
    {
      lastModified: "2026-10-01T00:00:00.000Z",
      lastModifiedByLocale: {
        en: "2026-11-01T00:00:00.000Z",
        ar: "2026-11-02T00:00:00.000Z",
      },
    },
  );
  assert.equal(entries[0].lastModified, "2026-11-01T00:00:00.000Z");
  assert.equal(entries[1].lastModified, "2026-11-02T00:00:00.000Z");
});

test("blog sitemap last-modified date falls back to publication date", () => {
  const article = {
    publishedAt: "2026-11-23",
    updatedAt: undefined,
  };
  assert.equal(getBlogArticleLastModified(article), article.publishedAt);
  assert.equal(
    getBlogArticleLastModified({
      ...article,
      updatedAt: "2026-11-30",
    }),
    "2026-11-30",
  );
});

test("static sitemap fallbacks have stable, valid, varied timestamps", () => {
  const paths = ["/", "/categories", "/products", "/store-locator", "/blog"];
  const entries = paths.flatMap((path) => {
    const lastModified = getStaticSitemapLastModified(path);
    assert.ok(lastModified);
    return buildLocalizedSitemapEntries(
      "https://www.qasralmabrook.com",
      path,
      ["en", "ar"],
      { lastModified },
    );
  });
  const timestamps = entries.map((entry) => {
    assert.ok(entry.lastModified instanceof Date);
    const timestamp = entry.lastModified.toISOString();
    assert.ok(Number.isFinite(Date.parse(timestamp)));
    assert.ok(Date.parse(timestamp) <= Date.now());
    return timestamp;
  });

  assert.ok(new Set(timestamps).size > 1);
  assert.equal(getStaticSitemapLastModified("/unknown"), undefined);
});

test("Vaultex product metadata keeps localized canonical and alternate URLs", () => {
  for (const locale of ["en", "ar"] as const) {
    const product = getProductLandingContent(locale, "vaultex-safety-shoes");
    assert.ok(product);
    const metadata = createProductMetadata({
      locale,
      path: "/products/vaultex-safety-shoes",
      productName: product.heading,
      seoTitle: product.seoTitle,
      seoDescription: product.seoDescription,
      productImageAlt: product.imageAlt,
      hasAlternate: true,
    });
    assert.equal(
      metadata.alternates?.canonical,
      `https://www.qasralmabrook.com/${locale}/products/vaultex-safety-shoes`,
    );
    assert.equal(
      metadata.alternates?.languages?.en,
      "https://www.qasralmabrook.com/en/products/vaultex-safety-shoes",
    );
    assert.equal(
      metadata.alternates?.languages?.ar,
      "https://www.qasralmabrook.com/ar/products/vaultex-safety-shoes",
    );
  }
});

test("curated Arabic Vaultex metadata remains indexable without an exact database translation", () => {
  const product = getProductLandingContent("ar", "vaultex-safety-shoes");
  assert.ok(product);
  const metadata = createProductMetadata({
    locale: "ar",
    path: "/products/vaultex-safety-shoes",
    productName: product.heading,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
  });

  const curatedArabicMetadata = applyProductIndexingMetadata(metadata, false, true);
  assert.equal(curatedArabicMetadata.robots, undefined);
  assert.equal(
    curatedArabicMetadata.alternates?.canonical,
    "https://www.qasralmabrook.com/ar/products/vaultex-safety-shoes",
  );

  const untranslatedProductMetadata = applyProductIndexingMetadata(
    metadata,
    false,
    false,
  );
  assert.equal(untranslatedProductMetadata.robots, "noindex, follow");
});

test("bilingual safety article metadata and internal links are complete", () => {
  const article = getBlogArticleBySlug("en", "choose-safety-shoes-industrial-work-uae");
  assert.ok(article);
  assert.equal(
    article.title,
    "How to Choose the Right Safety Shoes for Industrial Work in the UAE",
  );
  assert.ok(article.body.join("").includes("/en/products/vaultex-safety-shoes"));
  assert.ok(article.body.join("").includes("/en/categories/safety-shoes"));

  const arabic = getBlogArticleBySlug("ar", "choose-safety-shoes-industrial-work-uae");
  assert.ok(arabic);
  assert.equal(
    arabic.title,
    "كيفية اختيار أحذية السلامة المناسبة للعمل الصناعي في الإمارات",
  );
  assert.ok(arabic.body.join("").includes("/ar/products/vaultex-safety-shoes"));
  assert.ok(arabic.body.join("").includes("/ar/categories/safety-shoes"));
});

test("bilingual safety article metadata and structured data are localized", () => {
  for (const locale of ["en", "ar"] as const) {
    const article = getBlogArticleBySlug(
      locale,
      "choose-safety-shoes-industrial-work-uae",
    );
    assert.ok(article);

    const path = `/blog/${article.slug}`;
    const url = `https://www.qasralmabrook.com/${locale}${path}`;
    const metadata = createPublicPageMetadata({
      locale,
      path,
      title: article.seoTitle,
      description: article.seoDescription,
      ogImage: article.featuredImage,
      ogImageAlt: article.title,
      hasAlternate: true,
    });
    assert.equal(metadata.alternates?.canonical, url);
    assert.equal(
      metadata.alternates?.languages?.en,
      `https://www.qasralmabrook.com/en${path}`,
    );
    assert.equal(
      metadata.alternates?.languages?.ar,
      `https://www.qasralmabrook.com/ar${path}`,
    );
    assert.equal(metadata.description, article.seoDescription);

    const json = JSON.parse(
      createBlogPostingStructuredData({
        title: article.title,
        description: article.seoDescription,
        image: article.featuredImage,
        url,
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        locale,
      }),
    );
    assert.equal(json["@type"], "BlogPosting");
    assert.equal(json.inLanguage, locale);
    assert.equal(json.url, url);
  }
});

test("blog article records have truthful stable dates and distinct values are preserved", () => {
  for (const article of blogArticles) {
    assert.match(article.publishedAt, /^\d{4}-\d{2}-\d{2}$/u);
  }
  const newArticle = blogArticles.find(
    (article) => article.slug === "choose-safety-shoes-industrial-work-uae",
  );
  assert.ok(newArticle);
  assert.equal(newArticle.publishedAt, "2026-11-23");
  assert.equal(newArticle.updatedAt, newArticle.publishedAt);
});

test("category breadcrumb and sitemap use stable static blog timestamps", () => {
  const cwd = process.cwd();
  const productPage = readFileSync(
    join(cwd, "src/app/[locale]/(with-loading)/products/[slug]/page.tsx"),
    "utf8",
  );
  const sitemap = readFileSync(join(cwd, "src/app/sitemap.ts"), "utf8");
  assert.match(productPage, /\/categories\/\$\{category\.slug\}/u);
  assert.match(productPage, /imageAlt=\{landingContent\?\.imageAlt\}/u);
  assert.match(sitemap, /getBlogArticleLastModified\(article\)/u);
});
