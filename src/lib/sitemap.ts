import type { MetadataRoute } from "next";

import type { BlogArticle } from "@/lib/blog";
import {
  getCategoryLandingContent,
  getProductLandingContent,
} from "@/lib/catalogue-landing-content";
import { locales, localePath, type Locale } from "@/lib/locales";

const staticSitemapLastModified: Record<string, string> = {
  // Used only when no database or content timestamp is available.
  "/": "2026-11-05T09:29:49.000Z",
  "/categories": "2026-12-02T17:54:13.000Z",
  "/products": "2026-12-02T17:54:13.000Z",
  "/store-locator": "2026-10-18T16:42:23.000Z",
  "/blog": "2026-11-23T00:00:00.000Z",
};

export function getStaticSitemapLastModified(path: string): Date | undefined {
  const timestamp = staticSitemapLastModified[path];
  return timestamp ? new Date(timestamp) : undefined;
}

export function getLatestSitemapDate(
  values: Array<Date | string | null | undefined>,
): Date | undefined {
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

export function getCategorySitemapLocales(
  slug: string,
  translatedLocales: readonly Locale[],
): Locale[] {
  const availableLocales = new Set(translatedLocales);
  for (const locale of locales) {
    if (getCategoryLandingContent(locale, slug)) {
      availableLocales.add(locale);
    }
  }
  return locales.filter((locale) => availableLocales.has(locale));
}

export function getProductSitemapLocales(
  slug: string,
  translatedLocales: readonly Locale[],
): Locale[] {
  const availableLocales = new Set(translatedLocales);
  for (const locale of locales) {
    if (getProductLandingContent(locale, slug)) {
      availableLocales.add(locale);
    }
  }
  return locales.filter((locale) => availableLocales.has(locale));
}

export function buildLocalizedSitemapEntries(
  baseUrl: string,
  path: string,
  availableLocales: readonly Locale[],
  options: {
    lastModified?: Date | string;
    lastModifiedByLocale?: Partial<Record<Locale, Date | string>>;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {},
): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    availableLocales.map((locale) => [locale, `${baseUrl}${localePath(locale, path)}`]),
  );
  if (availableLocales.includes("en")) languages["x-default"] = languages.en;

  return availableLocales.map((locale) => ({
    url: `${baseUrl}${localePath(locale, path)}`,
    ...((options.lastModifiedByLocale?.[locale] ?? options.lastModified)
      ? {
          lastModified: options.lastModifiedByLocale?.[locale] ?? options.lastModified,
        }
      : {}),
    ...(options.changeFrequency ? { changeFrequency: options.changeFrequency } : {}),
    ...(options.priority !== undefined ? { priority: options.priority } : {}),
    alternates: { languages },
  }));
}

export function getBlogArticleLastModified(
  article: Pick<BlogArticle, "publishedAt" | "updatedAt">,
): string {
  return article.updatedAt ?? article.publishedAt;
}
