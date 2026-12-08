import { getTranslations } from "next-intl/server";

import { PublicImageSlot } from "@/components/public/public-image-slot";
import { SalesActions } from "@/components/public/sales-actions";
import {
  getDefaultCustomJacketItems,
  getLocalizedCustomJacketItem,
  type CustomJacketItem,
} from "@/lib/custom-jackets";
import type { Locale } from "@/lib/locales";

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
      aria-label={t("sectionLabel")}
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

        <div className="mb-8">
          <div className="relative aspect-[5/4] overflow-hidden rounded-[var(--radius-xl)] md:aspect-[600/257]">
            <picture className="absolute inset-0 block">
              <source
                media="(max-width: 767px)"
                srcSet="/images/custom-vest-poster-mobile.webp 1200w"
                sizes="(max-width: 639px) calc(100vw - 2rem), calc(100vw - 3rem)"
                width={1200}
                height={960}
              />
              <img
                src="/images/custom-vest-poster-desktop.webp"
                srcSet="/images/custom-vest-poster-desktop.webp 2400w"
                alt={t("posterAlt")}
                width={2400}
                height={1028}
                sizes="(max-width: 639px) calc(100vw - 2rem), (max-width: 1023px) calc(100vw - 3rem), min(calc(100vw - 4rem), 80rem)"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-contain"
              />
            </picture>
          </div>
          <div className="mt-5 flex flex-col items-center gap-4 text-center md:items-stretch md:text-start xl:flex-row xl:items-center xl:justify-between xl:gap-8">
            <p className="text-base leading-7 text-[var(--text-muted)] xl:flex-1">
              {t("posterCopy")}
            </p>
            <div className="w-full xl:w-auto [&_>div]:flex-col [&_>div]:items-stretch [&_>div>a]:min-h-[44px] [&_>div>a]:w-full [&_>div>a:last-child>button]:min-h-[44px] [&_>div>a:last-child>button]:w-full md:[&_>div]:flex-row md:[&_>div]:items-center md:[&_>div]:flex-nowrap md:[&_>div>a]:w-auto md:[&_>div>a:last-child>button]:w-auto">
              <SalesActions locale={locale} />
            </div>
          </div>
        </div>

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
      </div>
    </section>
  );
}
