"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/form";
import {
  DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE,
  DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE,
  MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES,
  type CustomJacketsPosterSettings,
} from "@/lib/custom-jackets-poster";

type BannerRole = "desktop" | "mobile";
type TextFieldKey = Exclude<
  keyof CustomJacketsPosterSettings,
  "desktopImageUrl" | "mobileImageUrl" | "isPublished"
>;

type ApiResponse = {
  success?: boolean;
  error?: string;
  url?: string;
  settings?: CustomJacketsPosterSettings;
};

const textFields: {
  key: TextFieldKey;
  label: string;
  maxLength: number;
  multiline: boolean;
}[] = [
  { key: "altEn", label: "English alt text", maxLength: 300, multiline: true },
  { key: "altAr", label: "Arabic alt text", maxLength: 300, multiline: true },
  { key: "headingEn", label: "English heading", maxLength: 120, multiline: false },
  { key: "headingAr", label: "Arabic heading", maxLength: 120, multiline: false },
  { key: "introEn", label: "English introduction", maxLength: 300, multiline: true },
  { key: "introAr", label: "Arabic introduction", maxLength: 300, multiline: true },
  {
    key: "copyEn",
    label: "English copy above buttons",
    maxLength: 200,
    multiline: true,
  },
  {
    key: "copyAr",
    label: "Arabic copy above buttons",
    maxLength: 200,
    multiline: true,
  },
];

export default function CustomJacketsPosterManager({
  initialSettings,
  defaultTexts,
}: {
  initialSettings: CustomJacketsPosterSettings;
  defaultTexts: Pick<CustomJacketsPosterSettings, TextFieldKey>;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [previews, setPreviews] = useState<Record<BannerRole, string>>({
    desktop: initialSettings.desktopImageUrl || DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE,
    mobile: initialSettings.mobileImageUrl || DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE,
  });
  const [files, setFiles] = useState<Record<BannerRole, File | null>>({
    desktop: null,
    mobile: null,
  });
  const [uploading, setUploading] = useState<BannerRole | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploadStatus, setUploadStatus] = useState<Record<BannerRole, string>>({
    desktop: "",
    mobile: "",
  });
  const router = useRouter();

  const updateSettings = <Key extends keyof CustomJacketsPosterSettings>(
    key: Key,
    value: CustomJacketsPosterSettings[Key],
  ) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const storedImage = (role: BannerRole) =>
    role === "desktop"
      ? settings.desktopImageUrl || DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE
      : settings.mobileImageUrl || DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE;

  const selectImage = (role: BannerRole, file: File | null) => {
    setError("");
    setMessage("");
    if (!file) {
      setFiles((current) => ({ ...current, [role]: null }));
      setUploadStatus((current) => ({ ...current, [role]: "" }));
      setPreviews((current) => ({
        ...current,
        [role]: storedImage(role),
      }));
      return;
    }

    if (!["image/webp", "image/png", "image/jpeg"].includes(file.type)) {
      setFiles((current) => ({ ...current, [role]: null }));
      setPreviews((current) => ({ ...current, [role]: storedImage(role) }));
      setUploadStatus((current) => ({ ...current, [role]: "" }));
      setError("Use a WebP, PNG, or JPEG image.");
      return;
    }
    if (file.size <= 0 || file.size > MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES) {
      setFiles((current) => ({ ...current, [role]: null }));
      setPreviews((current) => ({ ...current, [role]: storedImage(role) }));
      setUploadStatus((current) => ({ ...current, [role]: "" }));
      setError("The image must be greater than 0 bytes and no larger than 2 MB.");
      return;
    }

    setFiles((current) => ({ ...current, [role]: file }));
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl === "string") {
        setPreviews((current) => ({ ...current, [role]: dataUrl }));
        const image = new Image();
        image.onload = () =>
          setUploadStatus((current) => ({
            ...current,
            [role]: `Selected image: ${image.width} × ${image.height}px`,
          }));
        image.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
  };

  const uploadImage = async (role: BannerRole) => {
    const file = files[role];
    if (!file) {
      setError(`Choose a ${role} banner image before uploading.`);
      return;
    }
    if (file.size > MAX_CUSTOM_JACKETS_POSTER_IMAGE_SIZE_BYTES) {
      setError("Each image must be no larger than 2 MB.");
      return;
    }

    setUploading(role);
    setError("");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("imageFile", file, file.name);
      formData.append("role", role);
      const response = await fetch("/api/admin/homepage/custom-jackets-poster-upload", {
        method: "POST",
        body: formData,
      });
      const body = (await response.json().catch(() => ({}))) as ApiResponse;
      if (!response.ok || !body.url) {
        throw new Error(body.error || "The image could not be uploaded.");
      }

      const uploadedUrl = body.url;
      updateSettings(
        role === "desktop" ? "desktopImageUrl" : "mobileImageUrl",
        uploadedUrl,
      );
      setPreviews((current) => ({ ...current, [role]: uploadedUrl }));
      setFiles((current) => ({ ...current, [role]: null }));
      setUploadStatus((current) => ({ ...current, [role]: "Image uploaded." }));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The image could not be uploaded. Please try again.",
      );
    } finally {
      setUploading(null);
    }
  };

  const resetImage = (role: BannerRole) => {
    const key = role === "desktop" ? "desktopImageUrl" : "mobileImageUrl";
    const defaultImage =
      role === "desktop"
        ? DEFAULT_CUSTOM_JACKETS_DESKTOP_IMAGE
        : DEFAULT_CUSTOM_JACKETS_MOBILE_IMAGE;
    updateSettings(key, "");
    setPreviews((current) => ({ ...current, [role]: defaultImage }));
    setFiles((current) => ({ ...current, [role]: null }));
    setUploadStatus((current) => ({ ...current, [role]: "Using default image." }));
  };

  const save = async () => {
    if (files.desktop || files.mobile) {
      setError("Upload or clear the selected banner files before saving.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/homepage/custom-jackets-poster", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = (await response.json().catch(() => ({}))) as ApiResponse;
      if (!response.ok || !body.settings) {
        throw new Error(body.error || "The poster could not be saved.");
      }
      setSettings(body.settings);
      setMessage("Custom Jackets Poster saved.");
      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "The poster could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const useDefaultText = () => {
    setSettings((current) => ({
      ...current,
      altEn: "",
      altAr: "",
      headingEn: "",
      headingAr: "",
      introEn: "",
      introAr: "",
      copyEn: "",
      copyAr: "",
    }));
  };

  const busy = saving || uploading !== null;

  return (
    <div className="space-y-6">
      <p className="text-sm leading-6 text-[var(--text-muted)]">
        Empty text fields use the current English and Arabic homepage translations. The
        Arabic fields support right-to-left text.
      </p>

      {message ? (
        <p
          role="status"
          className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {message}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}
      {files.desktop || files.mobile ? (
        <p className="text-sm text-[var(--text-muted)]">
          Upload or clear selected banner files before saving the poster.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {(
          [
            {
              role: "desktop",
              label: "Desktop banner",
              recommended: "2400 × 1028px",
              ratio: "2.2:1–2.45:1",
              minimumWidth: 1600,
            },
            {
              role: "mobile",
              label: "Mobile banner",
              recommended: "1200 × 960px",
              ratio: "1.2:1–1.3:1",
              minimumWidth: 800,
            },
          ] as const
        ).map(({ role, label, recommended, ratio, minimumWidth }) => (
          <section
            key={role}
            className="space-y-3 rounded-lg border border-[var(--brand-border)] bg-white p-4"
          >
            <div>
              <h3 className="font-semibold text-[var(--foreground)]">{label}</h3>
              <p className="text-sm text-[var(--text-muted)]">
                Recommended {recommended}; ratio {ratio}; minimum width {minimumWidth}
                px. WebP, PNG, or JPEG, up to 2 MB.
              </p>
            </div>
            <div
              className="overflow-hidden rounded bg-[var(--brand-surface-alt)]"
              style={{ aspectRatio: role === "desktop" ? "2400 / 1028" : "5 / 4" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previews[role]}
                alt={`${label} preview`}
                className="h-full w-full object-contain"
              />
            </div>
            <Label htmlFor={`${role}-poster-file`}>Choose {label.toLowerCase()}</Label>
            <Input
              id={`${role}-poster-file`}
              type="file"
              accept="image/webp,image/png,image/jpeg"
              disabled={busy}
              onChange={(event) =>
                selectImage(role, event.currentTarget.files?.[0] ?? null)
              }
            />
            {uploadStatus[role] ? (
              <p className="text-sm text-[var(--text-muted)]">{uploadStatus[role]}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy || !files[role]}
                onClick={() => void uploadImage(role)}
              >
                {uploading === role ? "Uploading…" : "Upload image"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => resetImage(role)}
              >
                Reset to default
              </Button>
            </div>
          </section>
        ))}
      </div>

      <section className="space-y-4 rounded-lg border border-[var(--brand-border)] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-[var(--foreground)]">Poster text</h3>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={useDefaultText}
          >
            Use default text
          </Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {textFields.map(({ key, label, maxLength, multiline }) => {
            const arabic = key.endsWith("Ar");
            const value = settings[key];
            const fieldId = `poster-${key}`;
            return (
              <div key={key} className="space-y-1">
                <Label htmlFor={fieldId}>{label}</Label>
                {multiline ? (
                  <Textarea
                    id={fieldId}
                    dir={arabic ? "rtl" : "ltr"}
                    lang={arabic ? "ar" : "en"}
                    maxLength={maxLength}
                    value={value}
                    placeholder={defaultTexts[key]}
                    disabled={busy}
                    onChange={(event) => updateSettings(key, event.currentTarget.value)}
                  />
                ) : (
                  <Input
                    id={fieldId}
                    dir={arabic ? "rtl" : "ltr"}
                    lang={arabic ? "ar" : "en"}
                    maxLength={maxLength}
                    value={value}
                    placeholder={defaultTexts[key]}
                    disabled={busy}
                    onChange={(event) => updateSettings(key, event.currentTarget.value)}
                  />
                )}
                <p className="text-xs text-[var(--text-muted)]">
                  {value.length}/{maxLength} characters
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <label className="flex items-center gap-2 text-sm text-[var(--foreground)]">
        <input
          type="checkbox"
          checked={settings.isPublished}
          disabled={busy}
          onChange={(event) =>
            updateSettings("isPublished", event.currentTarget.checked)
          }
        />
        Published
      </label>

      <Button
        type="button"
        disabled={busy || files.desktop !== null || files.mobile !== null}
        onClick={() => void save()}
      >
        {saving ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}
