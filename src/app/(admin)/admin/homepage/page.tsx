import { HeroImageField } from "@/components/admin/hero-image-field";
import CustomJacketsPosterManager from "@/components/admin/custom-jackets-poster-manager";
import { Button } from "@/components/ui/button";
import { AdminBackButton } from "@/components/admin/admin-back-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form";
import {
  getHomepageSectionById,
  getHomepageSectionByType,
  listHomepageSectionsPaginated,
} from "@/server/repositories/catalog-admin";
import ClientHomepageList from "@/components/admin/homepage-list";
import ClientAdminPagination from "@/components/admin/admin-pagination";
import AdminPageSizeSelect from "@/components/admin/admin-page-size-select";
import { requireAdminSession } from "@/server/services/admin-auth";
import { CUSTOM_JACKET_SECTION_TYPE } from "@/lib/custom-jackets";
import { getCustomJacketsPosterSettings } from "@/lib/custom-jackets-poster";
import enMessages from "@/i18n/messages/en.json";
import arMessages from "@/i18n/messages/ar.json";

type PageProps = {
  searchParams: Promise<{
    edit?: string;
    error?: string;
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
};

export default async function HomepagePage({ searchParams }: PageProps) {
  await requireAdminSession();
  const params = await searchParams;
  const pageNum = params.page ? Number(params.page) || 1 : 1;
  const pageSize = [10, 20, 30, 50].includes(Number(params.pageSize))
    ? Number(params.pageSize)
    : 10;
  const searchQ = typeof params.search === "string" ? params.search : "";
  const homepageSectionsPaginated = await listHomepageSectionsPaginated({
    page: pageNum,
    pageSize,
    search: searchQ,
  });
  const homepageSections = homepageSectionsPaginated.items;
  const editingSection = params.edit ? await getHomepageSectionById(params.edit) : null;
  const customJacketSection = await getHomepageSectionByType(
    CUSTOM_JACKET_SECTION_TYPE,
  );
  const customJacketPoster = getCustomJacketsPosterSettings(
    customJacketSection?.configurationJson,
  );
  const config = (editingSection?.configurationJson ?? {}) as Record<
    string,
    string | boolean | undefined
  >;
  const currentDesktopImageUrl =
    typeof config.desktopImageUrl === "string" && config.desktopImageUrl.trim()
      ? config.desktopImageUrl
      : typeof config.imageUrl === "string" && config.imageUrl.trim()
        ? config.imageUrl
        : undefined;
  const currentMobileImageUrl =
    typeof config.mobileImageUrl === "string" && config.mobileImageUrl.trim()
      ? config.mobileImageUrl
      : undefined;
  const formError = params.error ? decodeURIComponent(params.error) : null;

  return (
    <main className="min-h-screen bg-[var(--brand-surface)] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--brand-primary)]">
              Admin
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-[var(--foreground)]">
              Homepage
            </h1>
          </div>
          <AdminBackButton />
        </div>

        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold text-[var(--foreground)]">
              Custom Jackets Poster
            </h2>
          </CardHeader>
          <CardBody>
            <CustomJacketsPosterManager
              initialSettings={customJacketPoster}
              defaultTexts={{
                altEn: enMessages.home.customJackets.posterAlt,
                altAr: arMessages.home.customJackets.posterAlt,
                headingEn: enMessages.home.customJackets.title,
                headingAr: arMessages.home.customJackets.title,
                introEn: enMessages.home.customJackets.subtitle,
                introAr: arMessages.home.customJackets.subtitle,
                copyEn: enMessages.home.customJackets.posterCopy,
                copyAr: arMessages.home.customJackets.posterCopy,
              }}
            />
          </CardBody>
        </Card>

        <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold text-[var(--foreground)]">
                {editingSection
                  ? `Edit ${editingSection.sectionType}`
                  : "Add homepage section"}
              </h2>
            </CardHeader>
            <CardBody>
              {formError ? (
                <div className="mb-4 rounded-[var(--radius-md)] border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </div>
              ) : null}

              <form
                action="/api/admin/homepage"
                method="POST"
                encType="multipart/form-data"
                className="space-y-4"
              >
                {editingSection ? (
                  <input type="hidden" name="sectionId" value={editingSection.id} />
                ) : null}

                <div>
                  <Label htmlFor="sectionType">Section type</Label>
                  <Input
                    id="sectionType"
                    name="sectionType"
                    placeholder="hero"
                    required
                    defaultValue={editingSection?.sectionType ?? "hero"}
                  />
                </div>

                <div>
                  <Label htmlFor="status">Status</Label>
                  <Select
                    id="status"
                    name="status"
                    defaultValue={editingSection?.status ?? "DRAFT"}
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    name="title"
                    placeholder="Homepage hero"
                    defaultValue={String(config.title ?? "")}
                  />
                </div>

                <div>
                  <Label htmlFor="subtitle">Subtitle</Label>
                  <Input
                    id="subtitle"
                    name="subtitle"
                    placeholder="Optional subtitle"
                    defaultValue={String(config.subtitle ?? "")}
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Input
                    id="description"
                    name="description"
                    placeholder="Supporting copy"
                    defaultValue={String(config.description ?? "")}
                  />
                </div>

                <div className="grid gap-4">
                  <HeroImageField
                    fieldName="desktopImageUrl"
                    uploadRole="desktop"
                    label="Desktop Hero Image"
                    currentImageUrl={currentDesktopImageUrl}
                    currentAlt={String(
                      config.imageAlt ?? "Desktop hero banner preview",
                    )}
                  />
                  <HeroImageField
                    fieldName="mobileImageUrl"
                    uploadRole="mobile"
                    label="Mobile Hero Image"
                    currentImageUrl={currentMobileImageUrl}
                    currentAlt={String(config.imageAlt ?? "Mobile hero banner preview")}
                  />
                </div>

                <div>
                  <Label htmlFor="imageAlt">Image alt text</Label>
                  <Input
                    id="imageAlt"
                    name="imageAlt"
                    placeholder="Hero banner alt text"
                    defaultValue={String(config.imageAlt ?? "")}
                  />
                </div>

                <div>
                  <Label htmlFor="ctaLabel">CTA label</Label>
                  <Input
                    id="ctaLabel"
                    name="ctaLabel"
                    placeholder="Shop now"
                    defaultValue={String(config.ctaLabel ?? "")}
                  />
                </div>

                <div>
                  <Label htmlFor="ctaHref">CTA link</Label>
                  <Input
                    id="ctaHref"
                    name="ctaHref"
                    placeholder="/store-locator"
                    defaultValue={String(config.ctaHref ?? "")}
                  />
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    For internal pages, enter the path without the locale, e.g.
                    /store-locator.
                  </p>
                </div>

                <div>
                  <Label htmlFor="sortOrder">Sort order</Label>
                  <Input
                    id="sortOrder"
                    name="sortOrder"
                    type="number"
                    defaultValue={Number(editingSection?.sortOrder ?? 0)}
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-[var(--foreground)]">
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={Boolean(config.enabled)}
                  />
                  Enabled
                </label>

                <Button type="submit" className="w-full">
                  Save section
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold text-[var(--foreground)]">
                Configured sections
              </h2>
            </CardHeader>
            <CardBody className="space-y-3 min-w-0 max-w-full break-words">
              {homepageSections.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">
                  No homepage sections found.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-4 flex-wrap w-full">
                    <form
                      method="get"
                      action="/admin/homepage"
                      className="flex gap-2 min-w-0 flex-1"
                    >
                      <input
                        name="search"
                        defaultValue={searchQ}
                        placeholder="Search sections..."
                        className="rounded border px-3 py-2 text-sm flex-1 min-w-0"
                      />
                      <button
                        type="submit"
                        className="rounded bg-[var(--brand-primary)] text-white px-3 py-2 text-sm"
                      >
                        Search
                      </button>
                    </form>
                    <div className="flex-shrink-0">
                      <AdminPageSizeSelect value={homepageSectionsPaginated.pageSize} />
                    </div>
                  </div>

                  <ClientHomepageList
                    initialItems={homepageSections}
                    total={homepageSectionsPaginated.total}
                    page={homepageSectionsPaginated.page}
                    pageSize={homepageSectionsPaginated.pageSize}
                    basePath="/admin/homepage"
                    search={searchQ}
                  />

                  <div className="mt-4">
                    <ClientAdminPagination
                      total={homepageSectionsPaginated.total}
                      page={homepageSectionsPaginated.page}
                      pageSize={homepageSectionsPaginated.pageSize}
                      basePath="/admin/homepage"
                      search={searchQ}
                    />
                  </div>
                </>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </main>
  );
}
