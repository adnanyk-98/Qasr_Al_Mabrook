export function formatSmtpDataPayload(payload: string): string {
  const normalizedPayload = payload.replace(/\r\n|\r|\n/g, "\r\n");
  const dotStuffedPayload = normalizedPayload.replace(/(^|\r\n)\./g, "$1..");

  return `${dotStuffedPayload}\r\n.\r\n`;
}
