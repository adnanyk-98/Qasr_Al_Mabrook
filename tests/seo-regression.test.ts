import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  categoryTranslations,
  productTranslations,
  products,
} from "@/db/schema";
import { PRODUCTION_SITE_URL, resolveSiteUrl } from "@/config/site";
import {
  getBaseUrl,
  buildCanonical,
  buildAlternates,
  buildCategorySeoDescription,
  buildProductSeoTitle,
  createFaqStructuredData,
  createOrganizationStructuredData,
  createPublicPageMetadata,
  createCategoryMetadata,
  createProductMetadata,
  createProductStructuredData,
  createBreadcrumbStructuredData,
  shouldNoindexFilteredView,
  shouldNoindexHost,
  shouldNoindexStateQuery,
} from "@/lib/seo";
import { getAlternateLocale, localePath } from "@/lib/locales";
import {
  getCategoryBySlug,
  listPublishedCategories,
} from "@/server/repositories/public-catalog";
import arMessages from "@/i18n/messages/ar.json";
import enMessages from "@/i18n/messages/en.json";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const baseUrl = getBaseUrl();
const databaseUrl = process.env.DATABASE_URL;
const isDisposableCiDatabase = (() => {
  if (process.env.CI !== "true" || process.env.NODE_ENV !== "test" || !databaseUrl) {
    return false;
  }
  try {
    const url = new URL(databaseUrl);
    return (
      ["127.0.0.1", "localhost"].includes(url.hostname) &&
      url.pathname.replace(/^\//u, "") === "qam_test"
    );
  } catch {
    return false;
  }
})();
const sitemapFixtureCategorySlug = `seo-sitemap-category-${randomUUID()}`;
const sitemapFixtureProductSlug = `seo-sitemap-product-${randomUUID()}`;
let sitemapFixtureCategoryId: string | null = null;
let sitemapFixtureProductId: string | null = null;

before(async () => {
  if (!isDisposableCiDatabase) return;

  const repository = await import("@/server/repositories/catalog-admin");
  const category = await repository.createCategory({
    slug: sitemapFixtureCategorySlug,
    status: "PUBLISHED",
  });
  assert.ok(category);
  sitemapFixtureCategoryId = category.id;
  const product = await repository.createProduct({
    slug: sitemapFixtureProductSlug,
    status: "PUBLISHED",
  });
  assert.ok(product);
  sitemapFixtureProductId = product.id;

  for (const locale of ["en", "ar"] as const) {
    assert.ok(
      await repository.createCategoryTranslation({
        categoryId: category.id,
        locale,
        name: locale === "en" ? "SEO Sitemap Test Category" : "فئة اختبار خريطة الموقع",
      }),
    );
    assert.ok(
      await repository.createProductTranslation({
        productId: product.id,
        locale,
        name: locale === "en" ? "SEO Sitemap Test Product" : "منتج اختبار خريطة الموقع",
      }),
    );
  }
});

test("production SEO origin stays canonical if the build-time URL is misconfigured", () => {
  assert.equal(
    resolveSiteUrl("production", "http://localhost:3000"),
    PRODUCTION_SITE_URL,
  );
  assert.equal(
    resolveSiteUrl("production", "https://preview.example.com"),
    PRODUCTION_SITE_URL,
  );
  assert.equal(
    resolveSiteUrl("development", "http://localhost:3000"),
    "http://localhost:3000",
  );
});

after(async () => {
  try {
    if (sitemapFixtureProductId) {
      await db.delete(products).where(eq(products.id, sitemapFixtureProductId));
    }
    if (sitemapFixtureCategoryId) {
      const repository = await import("@/server/repositories/catalog-admin");
      await repository.deleteCategoryById(sitemapFixtureCategoryId);
    }
  } finally {
    await (db as typeof db & { $client: { end: () => Promise<void> } }).$client.end();
  }
});

test("English homepage metadata uses the configured site origin and locale alternates", () => {
  const metadata = createPublicPageMetadata({
    locale: "en",
    path: "/",
    title: "Qasr Al Mabrook",
    description: "Catalogue and enquiry platform.",
  });

  assert.equal(metadata.title, "Qasr Al Mabrook");
  assert.equal(metadata.description, "Catalogue and enquiry platform.");
  assert.equal(metadata.alternates?.canonical, `${baseUrl}/en`);
  assert.equal(metadata.alternates?.languages?.en, `${baseUrl}/en`);
  assert.equal(metadata.alternates?.languages?.ar, `${baseUrl}/ar`);
  assert.equal(metadata.alternates?.languages?.["x-default"], `${baseUrl}/en`);
  assert.equal(metadata.openGraph?.url, `${baseUrl}/en`);
});

test("Arabic homepage metadata uses the Arabic locale path and reciprocal locale alternates", () => {
  const metadata = createPublicPageMetadata({
    locale: "ar",
    path: "/",
    title: "قصر المبارك",
    description: "منصة الكتالوج والاستفسار.",
  });

  assert.equal(metadata.title, "قصر المبارك");
  assert.equal(metadata.description, "منصة الكتالوج والاستفسار.");
  assert.equal(metadata.alternates?.canonical, `${baseUrl}/ar`);
  assert.equal(metadata.alternates?.languages?.ar, `${baseUrl}/ar`);
  assert.equal(metadata.alternates?.languages?.en, `${baseUrl}/en`);
  assert.equal(metadata.alternates?.languages?.["x-default"], `${baseUrl}/en`);
  assert.equal(metadata.openGraph?.locale, "ar_SA");
});

test("localized URLs preserve the configured locale routing format", () => {
  assert.equal(localePath("en", "/products"), "/en/products");
  assert.equal(localePath("ar", "/products"), "/ar/products");
  assert.equal(localePath("en", "/"), "/en");
  assert.equal(localePath("ar", "/"), "/ar");
  assert.equal(getAlternateLocale("en"), "ar");
  assert.equal(getAlternateLocale("ar"), "en");
});

test("product metadata keeps the product identity and omits fabricated pricing or review fields", () => {
  const metadata = createProductMetadata({
    locale: "en",
    path: "/products/sample-product",
    productName: "Sample Product",
    seoTitle: "Sample Product | Qasr Al Mabrook",
    seoDescription: "A premium product description.",
    shortDescription: "Short description.",
    fullDescription: "Long description.",
    productImage: "https://cdn.example.com/product.jpg",
    productImageAlt: "Sample Product",
    hasAlternate: true,
  });

  const ogImages = metadata.openGraph?.images;
  const firstOgImage = Array.isArray(ogImages) ? ogImages[0] : ogImages;
  const ogImageUrl =
    typeof firstOgImage === "object" && firstOgImage !== null && "url" in firstOgImage
      ? firstOgImage.url
      : undefined;

  assert.equal(metadata.title, "Sample Product | Qasr Al Mabrook");
  assert.equal(metadata.description, "A premium product description.");
  assert.equal(ogImageUrl, "https://cdn.example.com/product.jpg");
  assert.equal(metadata.alternates?.canonical, `${baseUrl}/en/products/sample-product`);
  assert.equal(
    metadata.alternates?.languages?.en,
    `${baseUrl}/en/products/sample-product`,
  );
  assert.equal(
    metadata.alternates?.languages?.ar,
    `${baseUrl}/ar/products/sample-product`,
  );

  const json = createProductStructuredData({
    id: "product-123",
    name: "Sample Product",
    description: "A premium product description.",
    image: "https://cdn.example.com/product.jpg",
    sku: "SKU-001",
    brand: "Qasr Al Mabrook",
    url: `${baseUrl}/en/products/sample-product`,
  });

  const parsed = JSON.parse(json);
  assert.equal(parsed["@type"], "Product");
  assert.equal(parsed.name, "Sample Product");
  assert.equal(parsed.url, `${baseUrl}/en/products/sample-product`);
  assert.equal(parsed.sku, "SKU-001");
  assert.equal(parsed.identifier.value, "product-123");
  assert.ok(!Object.hasOwn(parsed, "price"));
  assert.ok(!Object.hasOwn(parsed, "availability"));
  assert.ok(!Object.hasOwn(parsed, "aggregateRating"));
});

test("Open Graph image dimensions are emitted only when the source dimensions are known", () => {
  const withDimensions = createPublicPageMetadata({
    locale: "en",
    path: "/products/sample-product",
    title: "Sample Product",
    ogImage: "https://cdn.example.com/product.jpg",
    ogImageWidth: 2500,
    ogImageHeight: 2500,
  });
  const withoutDimensions = createPublicPageMetadata({
    locale: "en",
    path: "/categories/sample-category",
    title: "Sample Category",
    ogImage: "https://cdn.example.com/category.jpg",
  });
  const withImage = Array.isArray(withDimensions.openGraph?.images)
    ? withDimensions.openGraph.images[0]
    : withDimensions.openGraph?.images;
  const withoutImage = Array.isArray(withoutDimensions.openGraph?.images)
    ? withoutDimensions.openGraph.images[0]
    : withoutDimensions.openGraph?.images;
  const getDimensions = (image: typeof withImage) => {
    if (
      typeof image !== "object" ||
      image === null ||
      !("width" in image) ||
      !("height" in image)
    )
      return undefined;
    return { width: image.width, height: image.height };
  };

  assert.deepEqual(getDimensions(withImage), { width: 2500, height: 2500 });
  assert.equal(getDimensions(withoutImage), undefined);
});

test("breadcrumb structured data points to the canonical localized paths", () => {
  const json = createBreadcrumbStructuredData("en", [
    { name: "Categories", path: "/categories" },
    { name: "Homeware", path: "/categories/homeware" },
  ]);

  const parsed = JSON.parse(json);
  assert.equal(parsed["@type"], "BreadcrumbList");
  assert.equal(parsed.itemListElement[0].item, `${baseUrl}/en`);
  assert.equal(parsed.itemListElement[1].item, `${baseUrl}/en/categories`);
  assert.equal(parsed.itemListElement[2].item, `${baseUrl}/en/categories/homeware`);
});

test("robots.txt allows public catalogue pages and blocks admin and API paths", () => {
  const rules = robots();

  assert.ok(Array.isArray(rules.rules));
  const rule = rules.rules[0];
  const allow = rule.allow ?? [];
  const disallow = rule.disallow ?? [];

  assert.ok(allow.includes("/"));
  assert.ok(allow.includes("/en/"));
  assert.ok(allow.includes("/ar/"));
  assert.ok(disallow.includes("/admin"));
  assert.ok(disallow.includes("/api"));
  assert.ok(disallow.includes("/search"));
  assert.equal(rules.sitemap, `${baseUrl}/sitemap.xml`);
});

test(
  "sitemap contains public canonical URLs and localized product/category alternates",
  { skip: !isDisposableCiDatabase },
  async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    assert.ok(urls.every((url) => url.startsWith(baseUrl)));
    assert.equal(new Set(urls).size, urls.length);
    assert.ok(urls.every((url) => new URL(url).origin === new URL(baseUrl).origin));
    assert.ok(urls.some((url) => url === `${baseUrl}/en`));
    assert.ok(urls.some((url) => url === `${baseUrl}/ar`));
    assert.ok(urls.some((url) => url === `${baseUrl}/en/store-locator`));
    assert.ok(urls.some((url) => url === `${baseUrl}/ar/store-locator`));
    assert.ok(urls.some((url) => url === `${baseUrl}/en/blog`));
    assert.ok(urls.some((url) => url === `${baseUrl}/ar/blog`));
    assert.ok(!urls.some((url) => url.endsWith("/sitemap")));
    assert.ok(!urls.some((url) => url.endsWith("/contact-us")));
    assert.ok(
      urls.some((url) => url.includes("/en/products/")) ||
        urls.some((url) => url.includes("/ar/products/")),
    );
    assert.ok(
      urls.some((url) => url.includes("/en/categories/")) ||
        urls.some((url) => url.includes("/ar/categories/")),
    );
    assert.ok(!urls.some((url) => url.includes("/admin")));
    assert.ok(!urls.some((url) => url.includes("/api")));
    assert.ok(!urls.some((url) => url.includes("/search")));
    assert.ok(!urls.some((url) => url.includes("/request-quote")));
    assert.ok(!urls.some((url) => url.includes("?")));

    const translatedCategories = await db
      .select({ slug: categories.slug, locale: categoryTranslations.locale })
      .from(categories)
      .innerJoin(
        categoryTranslations,
        eq(categoryTranslations.categoryId, categories.id),
      )
      .where(eq(categories.status, "PUBLISHED"));
    const translatedProducts = await db
      .select({ slug: products.slug, locale: productTranslations.locale })
      .from(products)
      .innerJoin(productTranslations, eq(productTranslations.productId, products.id))
      .where(eq(products.status, "PUBLISHED"));
    const actualCategoryPaths = urls
      .filter((url) => /\/categories\/[^/]+$/.test(new URL(url).pathname))
      .sort();
    const expectedCategoryPaths = translatedCategories
      .map(({ slug, locale }) => `${baseUrl}/${locale}/categories/${slug}`)
      .sort();
    const actualProductPaths = urls
      .filter((url) => /\/products\/[^/]+$/.test(new URL(url).pathname))
      .sort();
    const expectedProductPaths = translatedProducts
      .map(({ slug, locale }) => `${baseUrl}/${locale}/products/${slug}`)
      .sort();

    assert.deepEqual(actualCategoryPaths, expectedCategoryPaths);
    assert.deepEqual(actualProductPaths, expectedProductPaths);
    const homepageEn = entries.find((entry) => entry.url === `${baseUrl}/en`);
    assert.equal(homepageEn?.alternates?.languages?.en, `${baseUrl}/en`);
    assert.equal(homepageEn?.alternates?.languages?.ar, `${baseUrl}/ar`);
    assert.equal(homepageEn?.alternates?.languages?.["x-default"], `${baseUrl}/en`);

    for (const [type, slug] of [
      ["categories", sitemapFixtureCategorySlug],
      ["products", sitemapFixtureProductSlug],
    ] as const) {
      const englishUrl = `${baseUrl}/en/${type}/${slug}`;
      const arabicUrl = `${baseUrl}/ar/${type}/${slug}`;
      const localizedEntries = entries.filter(
        (entry) => entry.url === englishUrl || entry.url === arabicUrl,
      );
      assert.deepEqual(
        localizedEntries.map((entry) => entry.url).sort(),
        [arabicUrl, englishUrl].sort(),
      );
      for (const entry of localizedEntries) {
        assert.deepEqual(entry.alternates?.languages, {
          en: englishUrl,
          ar: arabicUrl,
          "x-default": englishUrl,
        });
      }
    }

    assert.ok(
      entries
        .filter((entry) =>
          /\/(products|categories)\/[^/]+$/.test(new URL(entry.url).pathname),
        )
        .every((entry) => entry.lastModified instanceof Date),
    );
    assert.ok(
      entries
        .filter((entry) => /\/blog\/[^/]+$/.test(new URL(entry.url).pathname))
        .every(
          (entry) =>
            entry.lastModified instanceof Date ||
            (typeof entry.lastModified === "string" &&
              !Number.isNaN(Date.parse(entry.lastModified))),
        ),
    );
  },
);

test("category directory lists only localized categories with an available detail route", async () => {
  for (const locale of ["en", "ar"] as const) {
    const listedCategories = await listPublishedCategories(locale);
    const routes = await Promise.all(
      listedCategories.map(({ slug }) => getCategoryBySlug(locale, slug)),
    );

    assert.ok(routes.every((category) => category?.hasExactLocaleTranslation));
    assert.ok(!listedCategories.some(({ slug }) => slug === "shoes"));
    assert.equal(await getCategoryBySlug(locale, "shoes"), null);
  }
});

test("localized homepage metadata and destination link labels are specific", () => {
  assert.equal(
    enMessages.metadata.siteTitle,
    "Gloves, Measuring Tools, Fabrics & More | Qasr Al Mabrook",
  );
  assert.equal(
    enMessages.metadata.siteDescription,
    "Explore occupational gloves, measuring tapes, fabrics, sleepwear and personal-care products in the Qasr Al Mabrook catalogue. Request a quote for product enquiries.",
  );
  assert.equal(
    arMessages.metadata.siteTitle,
    "قفازات وأدوات قياس وأقمشة ومنتجات متنوعة | قصر المبارك",
  );
  assert.equal(
    arMessages.metadata.siteDescription,
    "استكشف القفازات المهنية وأشرطة القياس والأقمشة وملابس النوم ومنتجات العناية الشخصية في كتالوج قصر المبارك، واطلب عرض سعر للاستفسار عن المنتجات.",
  );
  assert.equal(enMessages.home.browse, "Browse Catalogue");
  assert.equal(arMessages.home.browse, "تصفح الكتالوج");
  assert.equal(enMessages.common.viewDetails, "View details");
  assert.equal(arMessages.common.viewDetails, "عرض التفاصيل");
});

test("product and category metadata builders use real names and concise descriptions", () => {
  assert.equal(
    buildProductSeoTitle("Sample Product", "Tools"),
    "Sample Product | Tools | Qasr Al Mabrook",
  );
  assert.equal(
    buildProductSeoTitle("DPL Gloves", "Gloves"),
    "DPL Gloves | Qasr Al Mabrook",
  );
  assert.equal(
    buildProductSeoTitle("قفازات DPL", "قفازات", "ar"),
    "قفازات DPL | قصر المبارك",
  );
  assert.match(
    buildCategorySeoDescription("Tools", null, ["Hammer", "Tape"]),
    /Hammer and Tape/,
  );
});

test("product metadata honors a populated SEO title and otherwise adds its localized category", () => {
  const explicitTitle = createProductMetadata({
    locale: "en",
    path: "/products/sample-product",
    productName: "Sample Product",
    categoryName: "Tools",
    seoTitle: "Owner-approved product title",
  });
  const generatedTitle = createProductMetadata({
    locale: "ar",
    path: "/products/sample-product",
    productName: "منتج تجريبي",
    categoryName: "الأدوات والقياس",
  });

  assert.equal(explicitTitle.title, "Owner-approved product title | Qasr Al Mabrook");
  assert.equal(generatedTitle.title, "منتج تجريبي | الأدوات والقياس | قصر المبارك");
});

test("SEO landing titles and descriptions are localized and retain public canonicals", () => {
  const aboutEn = createPublicPageMetadata({
    locale: "en",
    path: "/about-us",
    title: "About Us",
  });
  const aboutAr = createPublicPageMetadata({
    locale: "ar",
    path: "/about-us",
    title: "من نحن",
  });
  const fancySuitCategory = createCategoryMetadata({
    locale: "en",
    path: "/categories/fancy-suit",
    categoryName: "Fancy Suit",
    seoTitle: "Fancy Suit | Qasr Al Mabrook",
  });
  const mensBottomWearCategory = createCategoryMetadata({
    locale: "ar",
    path: "/categories/mens-bottom-wear",
    categoryName: "بيجاما",
    seoTitle: "عنوان منتج البيجاما | قصر المبارك",
  });
  const dplProductEn = createProductMetadata({
    locale: "en",
    path: "/products/dpl-gloves",
    productName: "DPL Gloves",
    seoTitle: "DPL Grandeur 70 Industrial Gloves",
    seoDescription:
      "DPL Grandeur 70 industrial gloves with flock lining, textured grip and 28 mil (0.70 mm) thickness. Qasr Al Mabrook is based in Sharjah, UAE.",
  });
  const dplProductAr = createProductMetadata({
    locale: "ar",
    path: "/products/dpl-gloves",
    productName: "قفازات DPL",
    seoTitle: "قفازات DPL Grandeur 70",
    seoDescription:
      "قفازات DPL Grandeur 70 المهنية ببطانة فلوك وأسطح منقوشة وسمك 28 ميل أو 0.70 مم. يقع قصر المبارك في الشارقة، الإمارات.",
    shortDescription: "DPL Grandeur 70 occupational gloves.",
  });

  assert.equal(aboutEn.title, "About Us | Qasr Al Mabrook");
  assert.equal(aboutAr.title, "من نحن | قصر المبارك");
  assert.equal(fancySuitCategory.title, "Fancy Suit | Qasr Al Mabrook");
  assert.equal(mensBottomWearCategory.title, "عنوان منتج البيجاما | قصر المبارك");
  assert.equal(
    dplProductEn.title,
    "DPL Grandeur 70 Industrial Gloves | Qasr Al Mabrook",
  );
  assert.equal(dplProductAr.title, "قفازات DPL Grandeur 70 | قصر المبارك");
  assert.equal(
    dplProductAr.description,
    "قفازات DPL Grandeur 70 المهنية ببطانة فلوك وأسطح منقوشة وسمك 28 ميل أو 0.70 مم. يقع قصر المبارك في الشارقة، الإمارات.",
  );
  assert.equal(dplProductEn.alternates?.canonical, `${baseUrl}/en/products/dpl-gloves`);
  assert.equal(dplProductAr.alternates?.canonical, `${baseUrl}/ar/products/dpl-gloves`);
});

test("category descriptions use the standard metadata limit while flagged products stay shortened", () => {
  const longDescription =
    "This category includes occupational products made from neoprene and natural rubber with flock lining and textured grip surfaces for work environments where durable hand coverage and grip are important.";
  const categoryGloves = createCategoryMetadata({
    locale: "en",
    path: "/categories/gloves",
    categoryName: "Gloves",
    seoDescription: longDescription,
  });
  const categoryMensBottomWear = createCategoryMetadata({
    locale: "en",
    path: "/categories/mens-bottom-wear",
    categoryName: "Men's Bottom Wear",
    description:
      "This category groups pajama sleepwear products for personal use. Products currently listed include the Pajama product in the catalogue.",
  });
  const product5m = createProductMetadata({
    locale: "en",
    path: "/products/5m-measuring-tape-green",
    productName: "5M Measuring Tape Green",
    shortDescription:
      "The Yokohama 5M/18FT measuring tape keeps the focus on the range most often needed for everyday measurement jobs. Its compact format is identified on the product packaging.",
  });
  const product75m = createProductMetadata({
    locale: "en",
    path: "/products/7-5m-measuring-tape-green",
    productName: "7.5M Measuring Tape Green",
    shortDescription:
      "The Yokohama 7.5M/25FT measuring tape is the longest-range option in this collection, built around a 25-foot reach for measurements that move beyond the shorter tape.",
  });

  for (const metadata of [categoryGloves, categoryMensBottomWear]) {
    assert.ok((metadata.description?.length ?? 0) <= 155);
    assert.ok(metadata.description?.endsWith("…"));
  }
  for (const metadata of [product5m, product75m]) {
    assert.ok((metadata.description?.length ?? 0) <= 140);
    assert.ok(metadata.description?.endsWith("…"));
  }
});

test("only the public www host remains indexable", () => {
  assert.equal(shouldNoindexHost("www.qasralmabrook.com"), false);
  assert.equal(shouldNoindexHost("www.qasralmabrook.com:443"), false);
  assert.equal(shouldNoindexHost("qasralmabrook.com"), true);
  assert.equal(shouldNoindexHost("qasr-al-mabrook.vercel.app"), true);
  assert.equal(shouldNoindexHost("preview-project.vercel.app"), true);
  assert.equal(shouldNoindexHost("localhost:3000"), true);
});

test("FAQ and Organization structured data contain only specified actual information", () => {
  const faq = JSON.parse(
    createFaqStructuredData([{ question: "Question?", answer: "Answer." }]),
  );
  assert.equal(faq["@type"], "FAQPage");
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, "Answer.");

  const organization = JSON.parse(createOrganizationStructuredData());
  assert.equal(organization["@type"], "Organization");
  assert.equal(organization.telephone, "+971503093800");
  assert.equal(organization.address.addressLocality, "Sharjah");
  assert.equal(organization.address.addressCountry, "AE");
});

test("filtered product listing views are flagged for noindex while clean listing pages remain indexable", () => {
  assert.equal(shouldNoindexFilteredView({ category: "chairs" }), true);
  assert.equal(shouldNoindexFilteredView({ q: "lamp" }), true);
  assert.equal(shouldNoindexFilteredView({}), false);
});

test("success and error query states are noindexed even when their values are empty", () => {
  assert.equal(shouldNoindexStateQuery({ success: "" }), true);
  assert.equal(shouldNoindexStateQuery({ error: [""] }), true);
  assert.equal(shouldNoindexStateQuery({ source: "CONTACT" }), false);
});

test("JSON-LD escapes script-closing characters while preserving parseable data", () => {
  const name = "</script><script>alert(1)</script>";
  const json = createProductStructuredData({
    id: "product-456",
    name,
    url: `${baseUrl}/en/products/sample-product`,
  });

  assert.ok(!json.includes("</script>"));
  assert.equal(JSON.parse(json).name, name);
});

test("helper builders do not accidentally fabricate invalid locale URLs", () => {
  const canonical = buildCanonical("en", "/products/sample-product");
  const alternates = buildAlternates("en", "/products/sample-product");

  assert.equal(canonical, `${baseUrl}/en/products/sample-product`);
  assert.equal(alternates?.languages?.en, `${baseUrl}/en/products/sample-product`);
  assert.equal(alternates?.languages?.ar, `${baseUrl}/ar/products/sample-product`);
  assert.ok(canonical.startsWith(`${baseUrl}/`));
  assert.ok(!canonical.includes("?"));
  assert.ok(!alternates?.languages?.ar.includes("?"));
  assert.ok(canonical === buildCanonical("en", "/products/sample-product"));
});
