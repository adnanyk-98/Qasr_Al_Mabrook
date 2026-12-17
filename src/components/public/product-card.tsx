import Link from "next/link";

import { Button } from "@/components/ui/button";
import { FeaturedProductCard } from "@/components/public/featured-product-card";
import { PublicImageSlot } from "@/components/public/public-image-slot";
import { localePath } from "@/lib/locales";
import { getTranslations } from "next-intl/server";

export type PublicProductCardProps = {
  locale: "en" | "ar";
  product: {
    id: string;
    slug: string;
    name: string;
    shortDescription?: string | null;
    primaryImageId?: string | null;
    primaryImageUrl?: string | null;
    primaryImageAlt?: string | null;
  };
  imageUrl?: string | null;
  categoryName?: string | null;
  showCategory?: boolean;
  compact?: boolean;
  headingLevel?: "h2" | "h3";
};

export async function ProductCard({
  locale,
  product,
  imageUrl,
  categoryName,
  showCategory = false,
  compact = false,
  headingLevel = "h2",
}: PublicProductCardProps) {
  const t = await getTranslations({ locale, namespace: "common" });

  if (compact) {
    return (
      <FeaturedProductCard
        locale={locale}
        product={{ ...product, primaryImageUrl: imageUrl ?? product.primaryImageUrl }}
        viewDetailsLabel={t("viewDetails")}
        requestQuoteLabel={t("requestQuote")}
      />
    );
  }

  const href = `/${locale}/products/${product.slug}`;
  const resolvedImageUrl = imageUrl ?? product.primaryImageUrl ?? null;
  const Heading = headingLevel;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--brand-border)] bg-white shadow-[var(--shadow-sm)]">
      <div className="px-2 pb-0 pt-2">
        <PublicImageSlot
          src={resolvedImageUrl}
          alt={product.primaryImageAlt ?? product.name}
          variant="product-card"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col space-y-4 p-5 pt-4">
        {showCategory && categoryName ? (
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--brand-primary)]">{categoryName}</p>
        ) : null}

        <div className="space-y-2">
          <Heading className="text-xl font-semibold text-[var(--foreground)]">
            {product.name}
          </Heading>
          {product.shortDescription ? (
            <p className="text-sm leading-6 text-[var(--text-muted)]">{product.shortDescription}</p>
          ) : null}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <Link href={href} className="text-sm font-medium text-[var(--brand-primary)] hover:text-[var(--brand-primary-dark)]">
            {t("viewDetails")}
          </Link>
          <Link href={localePath(locale, `/request-quote?source=PRODUCT&product=${encodeURIComponent(product.slug)}`)}>
            <Button type="button" variant="primary" size="sm">{t("requestQuote")}</Button>
          </Link>
        </div>
      </div>
    </article>
  );
}
