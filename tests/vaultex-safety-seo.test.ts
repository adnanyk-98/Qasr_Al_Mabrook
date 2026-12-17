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
  getHomepageCatalogueLinks,
} from "@/lib/catalogue-landing-content";
import {
  buildLocalizedSitemapEntries,
  getBlogArticleLastModified,
  getCategorySitemapLocales,
  getProductSitemapLocales,
  getStaticSitemapLastModified,
} from "@/lib/sitemap";
import {
  createBlogPostingStructuredData,
  createBreadcrumbStructuredData,
  createProductMetadata,
  createProductStructuredData,
  createPublicPageMetadata,
  applyProductIndexingMetadata,
  getBaseUrl,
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
  assert.equal(product?.seoTitle, "VAULTEX Safety Shoes for Work | Qasr Al Mabrook");
  assert.match(
    product?.seoDescription ?? "",
    /workplace and industrial procurement in the UAE/u,
  );
  assert.equal(product?.imageAlt, "VAULTEX safety shoes for work");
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

test("curated DPL and Vaultex product locales are included in sitemap alternates", () => {
  for (const slug of ["dpl-gloves", "vaultex-safety-shoes"] as const) {
    const availableLocales = getProductSitemapLocales(slug, []);
    assert.deepEqual(availableLocales, ["en", "ar"]);

    const entries = buildLocalizedSitemapEntries(
      getBaseUrl(),
      `/products/${slug}`,
      availableLocales,
    );
    assert.deepEqual(
      entries.map((entry) => entry.url),
      [`${getBaseUrl()}/en/products/${slug}`, `${getBaseUrl()}/ar/products/${slug}`],
    );
    assert.deepEqual(entries[0].alternates?.languages, {
      en: `${getBaseUrl()}/en/products/${slug}`,
      ar: `${getBaseUrl()}/ar/products/${slug}`,
      "x-default": `${getBaseUrl()}/en/products/${slug}`,
    });
  }
  assert.deepEqual(getProductSitemapLocales("untranslated-product", []), []);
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

test("DPL gloves and Vaultex shoes have indexable bilingual metadata and matching product schema", () => {
  const products = [
    { slug: "dpl-gloves", brand: "DPL" },
    { slug: "vaultex-safety-shoes", brand: "VAULTEX" },
  ] as const;

  for (const { slug, brand } of products) {
    for (const locale of ["en", "ar"] as const) {
      const content = getProductLandingContent(locale, slug);
      assert.ok(content, `${slug} should have curated ${locale} content`);
      assert.ok(content.brandName);
      assert.ok(content.intro && content.intro.length > 0);
      assert.ok(content.sections?.length);
      assert.ok(content.sections?.every((section) => section.items.length > 0));

      const path = `/products/${slug}`;
      const canonical = `${getBaseUrl()}/${locale}${path}`;
      const image = `https://media.qasralmabrook.com/${slug}.webp`;
      const metadata = applyProductIndexingMetadata(
        createProductMetadata({
          locale,
          path,
          productName: content.heading,
          seoTitle: content.seoTitle,
          seoDescription: content.seoDescription,
          productImage: image,
          productImageAlt: content.imageAlt,
          hasAlternate: true,
        }),
        false,
        true,
      );
      const title = String(metadata.title);
      const description = metadata.description ?? "";

      assert.equal(metadata.robots, undefined);
      assert.ok(title.length <= 60, `${locale} ${slug} title is too long: ${title}`);
      assert.ok(
        description.length >= 120 && description.length <= 155,
        `${locale} ${slug} description length ${description.length}: ${description}`,
      );
      assert.equal(metadata.alternates?.canonical, canonical);
      assert.deepEqual(metadata.alternates?.languages, {
        [locale]: canonical,
        [locale === "en" ? "ar" : "en"]:
          `${getBaseUrl()}/${locale === "en" ? "ar" : "en"}${path}`,
        "x-default": `${getBaseUrl()}/en${path}`,
      });
      assert.equal(metadata.openGraph?.title, metadata.title);
      assert.equal(metadata.openGraph?.description, description);
      assert.equal(metadata.openGraph?.url, canonical);
      assert.deepEqual(metadata.openGraph?.images, [
        { url: image, alt: content.imageAlt },
      ]);

      const productSchema = JSON.parse(
        createProductStructuredData({
          id: slug,
          name: content.heading,
          description: content.description,
          image,
          brand,
          url: canonical,
        }),
      );
      assert.equal(productSchema["@type"], "Product");
      assert.equal(productSchema.name, content.heading);
      assert.equal(productSchema.description, content.description);
      assert.equal(productSchema.image, image);
      assert.deepEqual(productSchema.brand, { "@type": "Brand", name: brand });
      assert.equal(productSchema.url, canonical);

      const breadcrumbSchema = JSON.parse(
        createBreadcrumbStructuredData(locale, [{ name: content.heading, path }]),
      );
      assert.equal(breadcrumbSchema.itemListElement.at(-1)?.name, content.heading);
      assert.equal(breadcrumbSchema.itemListElement.at(-1)?.item, canonical);
    }
  }

  const productPage = readFileSync(
    join(process.cwd(), "src/app/[locale]/(with-loading)/products/[slug]/page.tsx"),
    "utf8",
  );
  assert.equal([...productPage.matchAll(/<h1\b/gu)].length, 1);
  assert.match(productPage, /<h2\b/u);
  assert.match(productPage, /<h3\b/u);
  assert.match(
    productPage,
    /alternateProduct\?\.hasExactLocaleTranslation \|\| alternateLandingContent/u,
  );
  assert.match(productPage, /landingContent\?\.intro \?\? product\.shortDescription/u);
  assert.match(productPage, /landingContent\.sections\.map/u);
  assert.match(productPage, /name: landingContent\?\.heading \?\? product\.name/u);
  assert.match(productPage, /brand: productBrandName/u);
  assert.match(productPage, /landingContent\?\.heading \?\? product\.name/u);
});

test("homepage and category links point to both products with bilingual intent-rich anchors", () => {
  const expected = {
    en: [
      {
        slug: "dpl-gloves",
        anchor: "DPL Grandeur 70 Industrial Rubber Gloves",
      },
      {
        slug: "vaultex-safety-shoes",
        anchor: "VAULTEX Safety Shoes for Work",
      },
    ],
    ar: [
      {
        slug: "dpl-gloves",
        anchor: "قفازات DPL Grandeur 70 المطاطية الصناعية",
      },
      {
        slug: "vaultex-safety-shoes",
        anchor: "أحذية سلامة VAULTEX للعمل",
      },
    ],
  } as const;

  for (const locale of ["en", "ar"] as const) {
    const homepageLinks = getHomepageCatalogueLinks(locale);
    for (const { slug, anchor } of expected[locale]) {
      const href = `/products/${slug}`;
      assert.ok(
        homepageLinks.some((link) => link.href === href && link.label === anchor),
        `${locale} homepage should link to ${slug} with contextual anchor text`,
      );
      const categorySlug = slug === "dpl-gloves" ? "gloves" : "safety-shoes";
      const category = getCategoryLandingContent(locale, categorySlug);
      assert.ok(category?.seoDescription.length);
      assert.ok(
        category?.links.some((link) => link.href === href && link.label === anchor),
        `${locale} ${categorySlug} category should link to ${slug}`,
      );
    }
  }

  const vaultexEnglishCategory = getCategoryLandingContent("en", "safety-shoes");
  const vaultexArabicCategory = getCategoryLandingContent("ar", "safety-shoes");
  assert.match(
    vaultexEnglishCategory?.seoDescription ?? "",
    /workplace and industrial procurement in the UAE/u,
  );
  assert.match(
    vaultexArabicCategory?.seoDescription ?? "",
    /المشتريات الصناعية في الإمارات/u,
  );
});

test("curated Arabic products remain indexable without exact database translations", () => {
  for (const slug of ["dpl-gloves", "vaultex-safety-shoes"] as const) {
    const content = getProductLandingContent("ar", slug);
    assert.ok(content);
    const metadata = applyProductIndexingMetadata(
      createProductMetadata({
        locale: "ar",
        path: `/products/${slug}`,
        productName: content.heading,
        seoTitle: content.seoTitle,
        seoDescription: content.seoDescription,
      }),
      false,
      true,
    );
    assert.equal(metadata.robots, undefined);
    assert.equal(metadata.alternates?.canonical, `${getBaseUrl()}/ar/products/${slug}`);
  }

  const untranslatedProductMetadata = applyProductIndexingMetadata(
    createProductMetadata({
      locale: "ar",
      path: "/products/untranslated-product",
      productName: "منتج غير مترجم",
    }),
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
