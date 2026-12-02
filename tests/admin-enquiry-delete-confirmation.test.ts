import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import AdminConfirmModal from "@/components/admin/admin-confirm-modal";
import { ENQUIRY_DELETE_CONFIRMATION_MESSAGE } from "@/app/(admin)/admin/enquiries/enquiries-list";

test("enquiry deletion confirmation explains permanent deletion and related records", () => {
  const markup = renderToStaticMarkup(
    createElement(AdminConfirmModal, {
      open: true,
      title: "Delete enquiry?",
      message: ENQUIRY_DELETE_CONFIRMATION_MESSAGE,
      confirmLabel: "Delete enquiry",
      cancelLabel: "Cancel",
      onCancel: () => undefined,
      onConfirm: () => undefined,
    }),
  );

  assert.match(markup, /Deleting this enquiry is permanent and cannot be undone/);
  assert.match(markup, /associated quote-request items/);
  assert.match(markup, /notification delivery history will also be deleted/);
  assert.match(markup, />Cancel</);
  assert.match(markup, />Delete enquiry</);
});
