"use client";

// Deprecated: the homepage now uses the Custom Jackets Poster editor.

import { useRouter } from "next/navigation";
import { useState } from "react";

import AdminConfirmModal from "@/components/admin/admin-confirm-modal";
import { PublicImageSlot } from "@/components/public/public-image-slot";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/form";
import {
  addCustomJacketItem,
  deleteCustomJacketItem,
  getDefaultCustomJacketItems,
  MAX_CUSTOM_JACKET_ITEMS,
  updateCustomJacketItem,
  type CustomJacketItem,
} from "@/lib/custom-jackets";

type ApiResponse = {
  success?: boolean;
  error?: string;
  items?: CustomJacketItem[];
  url?: string;
  objectKey?: string;
};

async function readResponse(response: Response): Promise<ApiResponse> {
  const body = (await response.json().catch(() => ({}))) as ApiResponse;
  if (!response.ok) {
    throw new Error(body.error || "The request could not be completed.");
  }
  return body;
}

function createNewItem(sortOrder: number): CustomJacketItem {
  return {
    id: crypto.randomUUID(),
    titleEn: "New custom safety jacket",
    titleAr: "سترة سلامة مخصصة جديدة",
    descriptionEn: "",
    descriptionAr: "",
    imageUrl: "",
    altEn: "",
    altAr: "",
    sortOrder,
    isPublished: true,
  };
}

export default function CustomJacketsManager({
  initialItems,
}: {
  initialItems: CustomJacketItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const updateItem = (item: CustomJacketItem) => {
    setItems((current) => updateCustomJacketItem(current, item));
  };

  const saveItems = async (nextItems: CustomJacketItem[]) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/homepage/custom-jackets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: nextItems }),
      });
      const body = await readResponse(response);
      setItems(body.items ?? nextItems);
      setMessage("Custom jacket showcase saved.");
      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save jacket changes.",
      );
    } finally {
      setSaving(false);
    }
  };

  const addItem = async () => {
    if (items.length >= MAX_CUSTOM_JACKET_ITEMS) {
      setError(`A maximum of ${MAX_CUSTOM_JACKET_ITEMS} jacket items is allowed.`);
      return;
    }
    const newItem = createNewItem(
      items.reduce((largest, item) => Math.max(largest, item.sortOrder), -1) + 1,
    );
    await saveItems(addCustomJacketItem(items, newItem));
  };

  const uploadPhoto = async (item: CustomJacketItem, file: File) => {
    setUploadingId(item.id);
    setError("");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("imageFile", file);
      const uploadResponse = await fetch("/api/admin/homepage/custom-jacket-upload", {
        method: "POST",
        body: formData,
      });
      const uploaded = await readResponse(uploadResponse);
      if (!uploaded.url || !uploaded.objectKey) {
        throw new Error("The image upload response was incomplete.");
      }

      const updatedItem = {
        ...item,
        imageUrl: uploaded.url,
        imageObjectKey: uploaded.objectKey,
        altEn: item.altEn || item.titleEn,
        altAr: item.altAr || item.titleAr,
      };
      const nextItems = updateCustomJacketItem(items, updatedItem);
      const saveResponse = await fetch("/api/admin/homepage/custom-jackets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: nextItems }),
      });
      const saved = await readResponse(saveResponse);
      setItems(saved.items ?? nextItems);
      setMessage("Photo uploaded and jacket showcase saved.");
      router.refresh();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not upload the jacket photo.",
      );
    } finally {
      setUploadingId(null);
    }
  };

  const clearPhoto = async (item: CustomJacketItem) => {
    const nextItems = updateCustomJacketItem(items, {
      ...item,
      imageUrl: "",
      imageObjectKey: undefined,
    });
    await saveItems(nextItems);
  };

  const deleteItem = async () => {
    if (!confirmingId) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/homepage/custom-jackets", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: confirmingId }),
      });
      const body = await readResponse(response);
      setItems(body.items ?? deleteCustomJacketItem(items, confirmingId));
      setMessage("Jacket item deleted.");
      router.refresh();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete jacket item.",
      );
    } finally {
      setSaving(false);
      setConfirmingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-sm leading-6 text-[var(--text-muted)]">
        Upload JPEG, PNG, or WebP photos up to 8 MB. Recommended minimum is 400 × 400
        px; aspect ratios between 1:2 and 2:1 are accepted.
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

      <div className="space-y-5">
        {items.map((item) => {
          const fieldId = (field: string) => `jacket-${item.id}-${field}`;
          return (
            <article
              key={item.id}
              className="grid gap-5 rounded-lg border border-[var(--brand-border)] bg-white p-4 lg:grid-cols-[260px_minmax(0,1fr)]"
            >
              <div className="space-y-3">
                <PublicImageSlot
                  src={item.imageUrl}
                  alt={item.altEn || item.titleEn}
                  variant="custom-jacket"
                  sizes="260px"
                  fallbackLabel="No photo uploaded yet"
                />
                <Label htmlFor={fieldId("photo")}>Jacket photo</Label>
                <Input
                  id={fieldId("photo")}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={saving || uploadingId !== null}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) void uploadPhoto(item, file);
                    event.currentTarget.value = "";
                  }}
                />
                {item.imageUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving || uploadingId !== null}
                    onClick={() => void clearPhoto(item)}
                  >
                    Clear photo
                  </Button>
                ) : null}
                {uploadingId === item.id ? (
                  <p role="status" className="text-sm text-[var(--text-muted)]">
                    Uploading photo…
                  </p>
                ) : null}
              </div>

              <div className="grid content-start gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor={fieldId("title-en")}>Title (English)</Label>
                  <Input
                    id={fieldId("title-en")}
                    value={item.titleEn}
                    maxLength={160}
                    required
                    onChange={(event) =>
                      updateItem({ ...item, titleEn: event.currentTarget.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("title-ar")}>Title (Arabic)</Label>
                  <Input
                    id={fieldId("title-ar")}
                    dir="rtl"
                    value={item.titleAr}
                    maxLength={160}
                    required
                    onChange={(event) =>
                      updateItem({ ...item, titleAr: event.currentTarget.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("description-en")}>
                    Description (English)
                  </Label>
                  <Textarea
                    id={fieldId("description-en")}
                    value={item.descriptionEn}
                    maxLength={1200}
                    rows={4}
                    onChange={(event) =>
                      updateItem({
                        ...item,
                        descriptionEn: event.currentTarget.value,
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("description-ar")}>
                    Description (Arabic)
                  </Label>
                  <Textarea
                    id={fieldId("description-ar")}
                    dir="rtl"
                    value={item.descriptionAr}
                    maxLength={1200}
                    rows={4}
                    onChange={(event) =>
                      updateItem({
                        ...item,
                        descriptionAr: event.currentTarget.value,
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("badge-en")}>Badge (English)</Label>
                  <Input
                    id={fieldId("badge-en")}
                    value={item.badgeEn ?? ""}
                    maxLength={80}
                    onChange={(event) =>
                      updateItem({ ...item, badgeEn: event.currentTarget.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("badge-ar")}>Badge (Arabic)</Label>
                  <Input
                    id={fieldId("badge-ar")}
                    dir="rtl"
                    value={item.badgeAr ?? ""}
                    maxLength={80}
                    onChange={(event) =>
                      updateItem({ ...item, badgeAr: event.currentTarget.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("alt-en")}>Photo alt text (English)</Label>
                  <Input
                    id={fieldId("alt-en")}
                    value={item.altEn ?? ""}
                    maxLength={300}
                    onChange={(event) =>
                      updateItem({ ...item, altEn: event.currentTarget.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("alt-ar")}>Photo alt text (Arabic)</Label>
                  <Input
                    id={fieldId("alt-ar")}
                    dir="rtl"
                    value={item.altAr ?? ""}
                    maxLength={300}
                    onChange={(event) =>
                      updateItem({ ...item, altAr: event.currentTarget.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={fieldId("sort")}>Sort order</Label>
                  <Input
                    id={fieldId("sort")}
                    type="number"
                    min={0}
                    step={1}
                    value={item.sortOrder}
                    onChange={(event) =>
                      updateItem({
                        ...item,
                        sortOrder: Number(event.currentTarget.value),
                      })
                    }
                  />
                </div>
                <label className="flex items-center gap-2 self-end pb-3 text-sm">
                  <input
                    type="checkbox"
                    checked={item.isPublished}
                    onChange={(event) =>
                      updateItem({
                        ...item,
                        isPublished: event.currentTarget.checked,
                      })
                    }
                  />
                  Published on homepage
                </label>
                <div className="flex flex-wrap gap-3 sm:col-span-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving || uploadingId !== null}
                    onClick={() => void saveItems(items)}
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving || uploadingId !== null}
                    onClick={() => setConfirmingId(item.id)}
                  >
                    Delete item
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={
            saving || uploadingId !== null || items.length >= MAX_CUSTOM_JACKET_ITEMS
          }
          onClick={() => void addItem()}
        >
          Add jacket item
        </Button>
        {items.length === 0 ? (
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => void saveItems(getDefaultCustomJacketItems())}
          >
            Restore starter items
          </Button>
        ) : null}
      </div>

      <AdminConfirmModal
        open={confirmingId !== null}
        title="Delete this jacket item?"
        message="The item and its uploaded photo will be removed from the showcase."
        confirmLabel="Delete jacket item"
        loading={saving}
        onCancel={() => setConfirmingId(null)}
        onConfirm={() => void deleteItem()}
      />
    </div>
  );
}
