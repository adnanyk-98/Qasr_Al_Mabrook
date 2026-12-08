import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PublicImageSlot } from "@/components/public/public-image-slot";
import {
  getDefaultCustomJacketItems,
  getLocalizedCustomJacketItem,
  type CustomJacketItem,
} from "@/lib/custom-jackets";
import { getCustomJacketActionHrefs } from "@/lib/homepage-contact";
import { siteConfig } from "@/config/site";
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
  const actionHrefs = getCustomJacketActionHrefs(locale, siteConfig.contact.phone);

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

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={actionHrefs.quote}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-6 py-3 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--brand-primary-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
              <path
                d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-2 2v-6a7.5 7.5 0 1 1 16-3.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8 11h8M8 14h5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            {t("cta")}
          </Link>
          <a
            href={actionHrefs.bulkOrder}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--brand-primary-light)] px-6 py-3 text-sm font-semibold text-[var(--brand-primary)] transition-colors hover:bg-[var(--brand-primary-light)]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
              <path
                d="M6.6 3.8 9 3.2l2 4.8-2.1 1.5a15.1 15.1 0 0 0 5.6 5.6L16 13l4.8 2-.6 2.4a3 3 0 0 1-3.3 2.2A17.8 17.8 0 0 1 4.4 7.1a3 3 0 0 1 2.2-3.3Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {t("bulkCta")}
          </a>
        </div>
      </div>
    </section>
  );
}
