import { getTranslations } from "next-intl/server";

import { SalesActions } from "@/components/public/sales-actions";
import type { Locale } from "@/lib/locales";
import {
  resolveCustomJacketsPoster,
  shouldRenderCustomJacketsPoster,
  type CustomJacketsPosterSettings,
} from "@/lib/custom-jackets-poster";

export async function CustomDesignJacketsSection({
  locale,
  settings,
}: {
  locale: Locale;
  settings: CustomJacketsPosterSettings;
}) {
  const t = await getTranslations({
    locale,
    namespace: "home.customJackets",
  });
  const poster = resolveCustomJacketsPoster(settings, locale, {
    alt: t("posterAlt"),
    heading: t("title"),
    intro: t("subtitle"),
    copy: t("posterCopy"),
  });

  if (!shouldRenderCustomJacketsPoster(settings)) return null;

  return (
    <section
      aria-label={t("sectionLabel")}
      className="bg-white px-4 pt-12 pb-12 sm:px-6 sm:pt-16 sm:pb-16 lg:px-8"
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      <div className="mx-auto w-full max-w-7xl">
        <header className="mx-auto mb-8 max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--brand-primary)]">
            {t("eyebrow")}
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-[var(--foreground)] sm:text-4xl">
            {poster.heading}
          </h2>
          <p className="mt-3 text-base leading-7 text-[var(--text-muted)]">
            {poster.intro}
          </p>
        </header>

        <div className="relative aspect-[5/4] overflow-hidden rounded-[var(--radius-xl)] md:aspect-[600/257]">
          <picture className="absolute inset-0 block">
            <source
              media="(max-width: 767px)"
              srcSet={`${poster.mobileImageUrl} 1200w`}
              sizes="(max-width: 639px) calc(100vw - 2rem), calc(100vw - 3rem)"
              width={1200}
              height={960}
            />
            <img
              src={poster.desktopImageUrl}
              srcSet={`${poster.desktopImageUrl} 2400w`}
              alt={poster.alt}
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
            {poster.copy}
          </p>
          <div className="w-full xl:w-auto [&_>div]:flex-col [&_>div]:items-stretch [&_>div>a]:min-h-[44px] [&_>div>a]:w-full [&_>div>a:last-child>button]:min-h-[44px] [&_>div>a:last-child>button]:w-full md:[&_>div]:flex-row md:[&_>div]:items-center md:[&_>div]:flex-nowrap md:[&_>div>a]:w-auto md:[&_>div>a:last-child>button]:w-auto">
            <SalesActions locale={locale} />
          </div>
        </div>
      </div>
    </section>
  );
}
