import type { MetadataRoute } from "next";

import type { BlogArticle } from "@/lib/blog";
import { getCategoryLandingContent } from "@/lib/catalogue-landing-content";
import { locales, localePath, type Locale } from "@/lib/locales";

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

export function buildLocalizedSitemapEntries(
  baseUrl: string,
  path: string,
  availableLocales: readonly Locale[],
  options: {
    lastModified?: Date | string;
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
    ...(options.lastModified ? { lastModified: options.lastModified } : {}),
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
