/**
 * Normalizes user/OCR text to improve downstream extraction.
 * Keeps it lightweight: common OCR abbreviations, punctuation spacing, and casing.
 */
export const normalizeText = (input = "") => {
  if (typeof input !== "string") return "";

  let text = input.toLowerCase();

  // Common OCR-ish abbreviations/typos
  // nxt -> next
  text = text.replace(/\bnxt\b/g, "next");

  // day-of-week abbreviations
  text = text
    .replace(/\bmon\b/g, "monday")
    .replace(/\btue\b/g, "tuesday")
    .replace(/\bwed\b/g, "wednesday")
    .replace(/\bthu\b/g, "thursday")
    .replace(/\bfri\b/g, "friday")
    .replace(/\bsat\b/g, "saturday")
    .replace(/\bsun\b/g, "sunday");

  // Remove stray punctuation but keep ':' for times (15:00) and '@' for "@ 3" patterns.
  text = text.replace(/[^a-z0-9:@\s]/g, " ");

  // Normalize whitespace
  text = text.replace(/\s+/g, " ").trim();

  return text;
};
