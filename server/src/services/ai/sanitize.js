const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Phone-like runs: optional +, 9-15 digits with common separators.
const PHONE = /(?<![\w.])\+?\d[\d\s().-]{7,}\d(?![\w])/g;

export function stripContactDetails(text) {
  return String(text ?? "")
    .replace(EMAIL, "[email removed]")
    .replace(PHONE, (match) => {
      const digits = match.replace(/\D/g, "").length;
      return digits >= 9 && digits <= 15 ? "[phone removed]" : match;
    });
}

export function sanitizeText(text, maxLength) {
  const cleaned = stripContactDetails(text)
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}
