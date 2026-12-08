import { buildTelephoneHref } from "@/lib/phone-display";
import { localePath, type Locale } from "@/lib/locales";

const HOMEPAGE_CONTACT_SESSION_KEY = "qam-homepage-contact-popup-shown";

export interface SessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function claimHomepageContactPopupSession(
  storage: SessionStorageLike | null,
): boolean {
  if (!storage) return true;

  try {
    if (storage.getItem(HOMEPAGE_CONTACT_SESSION_KEY) === "shown") return false;
    storage.setItem(HOMEPAGE_CONTACT_SESSION_KEY, "shown");
    return true;
  } catch {
    return true;
  }
}

export function buildWhatsAppUrl(number: string): string | null {
  const telephoneHref = buildTelephoneHref(number);
  if (!telephoneHref) return null;

  const digits = telephoneHref.slice("tel:+".length);
  if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) {
    return null;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent("Hi!")}`;
}

export function getCustomJacketActionHrefs(locale: Locale, phone: string) {
  return {
    quote: localePath(locale, "/contact-us"),
    bulkOrder: buildTelephoneHref(phone) ?? localePath(locale, "/contact-us?type=bulk"),
  };
}
