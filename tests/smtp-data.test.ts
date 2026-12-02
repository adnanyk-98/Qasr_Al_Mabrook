import assert from "node:assert/strict";
import test from "node:test";

import { formatSmtpDataPayload } from "@/server/services/smtp-data";

test("SMTP DATA normalizes line endings and dot-stuffs period-leading lines", () => {
  const formatted = formatSmtpDataPayload(
    "First line\rSecond line\n.\r\n.injected\r\nOrdinary text",
  );

  assert.equal(
    formatted,
    "First line\r\nSecond line\r\n..\r\n..injected\r\nOrdinary text\r\n.\r\n",
  );
});
