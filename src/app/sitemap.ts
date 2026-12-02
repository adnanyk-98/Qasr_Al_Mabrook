import { type MetadataRoute } from "next";
import { db } from "@/db";
import {
  categories,
  categoryTranslations,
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
} from "@/lib/sitemap";

function latestDate(values: Array<Date | string | null | undefined>): Date | undefined {
  const timestamps = values
    .map((value) =>
      value instanceof Date
        ? value.getTime()
        : value
          ? new Date(value).getTime()
          : Number.NaN,
    )
    .filter(Number.isFinite);
  return timestamps.length ? new Date(Math.max(...timestamps)) : undefined;
}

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
      })
      .from(categoryTranslations);

    for (const category of publishedCategories) {
      const translatedLocales = categoryTranslationRows
        .filter((translation) => translation.categoryId === category.id)
        .map((translation) => translation.locale);
      sitemapEntries.push(
        ...buildLocalizedSitemapEntries(
          baseUrl,
          `/categories/${category.slug}`,
          getCategorySitemapLocales(category.slug, translatedLocales),
          {
            lastModified: category.updatedAt,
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
      })
      .from(productTranslations);

    for (const product of publishedProducts) {
      const availableLocales = new Set(
        productTranslationRows
          .filter((translation) => translation.productId === product.id)
          .map((translation) => translation.locale),
      );
      sitemapEntries.push(
        ...buildLocalizedSitemapEntries(
          baseUrl,
          `/products/${product.slug}`,
          locales.filter((candidate) => availableLocales.has(candidate)),
          {
            lastModified: product.updatedAt,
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
    const blogLastModified = latestDate(blogArticles.map(getBlogArticleLastModified));
    const categoriesLastModified = latestDate(
      publishedCategories.map((category) => category.updatedAt),
    );
    const productsLastModified = latestDate(
      publishedProducts.map((product) => product.updatedAt),
    );
    const homepageLastModified = latestDate([
      ...publishedCategories.map((category) => category.updatedAt),
      ...publishedProducts.map((product) => product.updatedAt),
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
          lastModified,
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
        changeFrequency: "weekly",
        priority: 1.0,
      }),
    );
  }

  return sitemapEntries;
}
