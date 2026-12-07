import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PublicImageSlot } from "@/components/public/public-image-slot";
import {
  getDefaultCustomJacketItems,
  getLocalizedCustomJacketItem,
  type CustomJacketItem,
} from "@/lib/custom-jackets";
import { localePath, type Locale } from "@/lib/locales";

export async function CustomDesignJacketsSection({
  locale,
  items,
}: {
  locale: Locale;
  items: CustomJacketItem[];
}) {
  if (items.length === 0) return null;
  const t = await getTranslations({
    locale,
    namespace: "home.customJackets",
  });
  const defaultItems = getDefaultCustomJacketItems();

  return (
    <section
      className="bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      <div className="mx-auto w-full max-w-7xl">
        <header className="mx-auto mb-8 max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--brand-primary)]">
            {t("eyebrow")}
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-[var(--foreground)] sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-3 text-base leading-7 text-[var(--text-muted)]">
            {t("subtitle")}
          </p>
        </header>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const copy = getLocalizedCustomJacketItem(item, locale);
            const starter = defaultItems.find(
              (defaultItem) => defaultItem.id === item.id,
            );
            const usesStarterCopy =
              starter?.titleEn === item.titleEn &&
              starter.titleAr === item.titleAr &&
              starter.descriptionEn === item.descriptionEn &&
              starter.descriptionAr === item.descriptionAr;
            const title = usesStarterCopy
              ? t(
                  item.id === "custom-jacket-logo-embroidery"
                    ? "defaultLogoTitle"
                    : item.id === "custom-jacket-high-visibility"
                      ? "defaultVisibilityTitle"
                      : "defaultTeamTitle",
                )
              : copy.title;
            const description = usesStarterCopy
              ? t(
                  item.id === "custom-jacket-logo-embroidery"
                    ? "defaultLogoDescription"
                    : item.id === "custom-jacket-high-visibility"
                      ? "defaultVisibilityDescription"
                      : "defaultTeamDescription",
                )
              : copy.description;
            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--brand-border)] bg-white shadow-[var(--shadow-sm)]"
              >
                <PublicImageSlot
                  src={item.imageUrl}
                  alt={copy.alt || title}
                  variant="custom-jacket"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  fallbackLabel={t("emptyPhoto")}
                />
                <div className="p-5">
                  {copy.badge ? (
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--brand-primary)]">
                      {copy.badge}
                    </p>
                  ) : null}
                  <h3 className="mt-2 text-xl font-semibold text-[var(--foreground)]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                    {description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <Link
            href={localePath(locale, "/contact-us")}
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--brand-primary)] px-5 py-3 text-sm font-medium text-white shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--brand-primary-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2"
          >
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}
