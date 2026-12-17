import { type MetadataRoute } from "next";
import { db } from "@/db";
import {
  categories,
  categoryTranslations,
  homepageSections,
  productTranslations,
  products,
} from "@/db/schema";
import { siteSettings } from "@/db/schema/settings";
import { eq } from "drizzle-orm";
import { blogArticles } from "@/lib/blog";
import { getBaseUrl } from "@/lib/seo";
import { locales } from "@/lib/locales";
import { reportServerError } from "@/lib/observability";
import {
  buildLocalizedSitemapEntries,
  getBlogArticleLastModified,
  getCategorySitemapLocales,
  getLatestSitemapDate,
  getProductSitemapLocales,
  getStaticSitemapLastModified,
} from "@/lib/sitemap";

/**
 * Generate XML sitemap for search engines
 * Includes published products and categories in both locales
 * Excludes admin, search, filters, and non-indexable content
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();
  const sitemapEntries: MetadataRoute.Sitemap = [];

  try {
    // Add published categories for each locale
    const publishedCategories = await db
      .select({
        id: categories.id,
        slug: categories.slug,
        updatedAt: categories.updatedAt,
      })
      .from(categories)
      .where(eq(categories.status, "PUBLISHED"));
    const categoryTranslationRows = await db
      .select({
        categoryId: categoryTranslations.categoryId,
        locale: categoryTranslations.locale,
        updatedAt: categoryTranslations.updatedAt,
      })
      .from(categoryTranslations);

    for (const category of publishedCategories) {
      const translations = categoryTranslationRows.filter(
        (translation) => translation.categoryId === category.id,
      );
      const translatedLocales = translations.map((translation) => translation.locale);
      const lastModifiedByLocale = Object.fromEntries(
        translations.map((translation) => [
          translation.locale,
          getLatestSitemapDate([category.updatedAt, translation.updatedAt]),
        ]),
      );
      sitemapEntries.push(
        ...buildLocalizedSitemapEntries(
          baseUrl,
          `/categories/${category.slug}`,
          getCategorySitemapLocales(category.slug, translatedLocales),
          {
            lastModified: category.updatedAt,
            lastModifiedByLocale,
            changeFrequency: "weekly",
            priority: 0.8,
          },
        ),
      );
    }

    // Add published products for each locale
    const publishedProducts = await db
      .select({
        id: products.id,
        slug: products.slug,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(eq(products.status, "PUBLISHED"));
    const productTranslationRows = await db
      .select({
        productId: productTranslations.productId,
        locale: productTranslations.locale,
        updatedAt: productTranslations.updatedAt,
      })
      .from(productTranslations);

    for (const product of publishedProducts) {
      const translations = productTranslationRows.filter(
        (translation) => translation.productId === product.id,
      );
      const availableLocales = new Set(
        translations.map((translation) => translation.locale),
      );
      const lastModifiedByLocale = Object.fromEntries(
        translations.map((translation) => [
          translation.locale,
          getLatestSitemapDate([product.updatedAt, translation.updatedAt]),
        ]),
      );
      sitemapEntries.push(
        ...buildLocalizedSitemapEntries(
          baseUrl,
          `/products/${product.slug}`,
          getProductSitemapLocales(product.slug, [...availableLocales]),
          {
            lastModified: product.updatedAt,
            lastModifiedByLocale,
            changeFrequency: "weekly",
            priority: 0.7,
          },
        ),
      );
    }

    const contactSettingRows = await db
      .select({ updatedAt: siteSettings.updatedAt })
      .from(siteSettings)
      .where(eq(siteSettings.key, "business_phone"));
    const homepageSectionRows = await db
      .select({ updatedAt: homepageSections.updatedAt })
      .from(homepageSections)
      .where(eq(homepageSections.status, "PUBLISHED"));
    const blogLastModified = getLatestSitemapDate(
      blogArticles.map(getBlogArticleLastModified),
    );
    const publishedCategoryIds = new Set(
      publishedCategories.map((category) => category.id),
    );
    const publishedProductIds = new Set(publishedProducts.map((product) => product.id));
    const categoriesLastModified = getLatestSitemapDate([
      ...publishedCategories.map((category) => category.updatedAt),
      ...categoryTranslationRows
        .filter((translation) => publishedCategoryIds.has(translation.categoryId))
        .map((translation) => translation.updatedAt),
    ]);
    const productsLastModified = getLatestSitemapDate([
      ...publishedProducts.map((product) => product.updatedAt),
      ...productTranslationRows
        .filter((translation) => publishedProductIds.has(translation.productId))
        .map((translation) => translation.updatedAt),
    ]);
    const homepageLastModified = getLatestSitemapDate([
      ...publishedCategories.map((category) => category.updatedAt),
      ...categoryTranslationRows
        .filter((translation) => publishedCategoryIds.has(translation.categoryId))
        .map((translation) => translation.updatedAt),
      ...publishedProducts.map((product) => product.updatedAt),
      ...productTranslationRows
        .filter((translation) => publishedProductIds.has(translation.productId))
        .map((translation) => translation.updatedAt),
      ...homepageSectionRows.map((section) => section.updatedAt),
    ]);

    const staticEntries = [
      ["/", homepageLastModified, "weekly", 1.0],
      ["/categories", categoriesLastModified, "weekly", 0.9],
      ["/products", productsLastModified, "weekly", 0.9],
      ["/store-locator", contactSettingRows[0]?.updatedAt, "monthly", 0.8],
      ["/blog", blogLastModified, "weekly", 0.8],
    ] as const;
    for (const [path, lastModified, changeFrequency, priority] of staticEntries) {
      sitemapEntries.push(
        ...buildLocalizedSitemapEntries(baseUrl, path, locales, {
          lastModified: lastModified ?? getStaticSitemapLastModified(path),
          changeFrequency,
          priority,
        }),
      );
    }

    for (const article of blogArticles) {
      sitemapEntries.push(
        ...buildLocalizedSitemapEntries(baseUrl, `/blog/${article.slug}`, locales, {
          lastModified: getBlogArticleLastModified(article),
          changeFrequency: "monthly",
          priority: 0.7,
        }),
      );
    }
  } catch (error) {
    reportServerError("sitemap", error);
    sitemapEntries.push(
      ...buildLocalizedSitemapEntries(baseUrl, "/", locales, {
        lastModified: getStaticSitemapLastModified("/"),
        changeFrequency: "weekly",
        priority: 1.0,
      }),
    );
  }

  return sitemapEntries;
}
