import { normalizeText } from "../utils/textCleanup.util.js";

const extractDepartment = (cleanedText) => {
  // Keep this minimal and robust to OCR typos.
  if (/(\bdentist\b|\bdentst\b|\bdent\s*ist\b)/i.test(cleanedText)) return "dentist";
  if (/(\bdoctor\b|\bdr\b)/i.test(cleanedText)) return "doctor";
  if (/(\bcardio\b|\bcardiology\b|\bcardiologist\b)/i.test(cleanedText)) return "cardio";
  if (/(\beye\b|\bophthalmology\b|\boptometrist\b|\bvision\b)/i.test(cleanedText)) return "eye";
  return null;
};

const extractTimePhrase = (cleanedText) => {
  // 24h time like 15:00
  const time24h = cleanedText.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
  if (time24h) return time24h[0];

  // 12h time like 3pm or 3:30pm
  const time12h = cleanedText.match(/\b\d{1,2}(:\d{2})?\s?(am|pm)\b/i);
  if (time12h) return time12h[0].replace(/\s+/g, "");

  // Heuristic for OCR like "@ 3" or "at 3" (assume pm for typical appointments)
  const atHour = cleanedText.match(/(?:\bat\b|@)\s*(\d{1,2})\b/);
  if (atHour) {
    const hour = Number(atHour[1]);
    if (Number.isFinite(hour) && hour >= 1 && hour <= 12) {
      // Most appointments are daytime; assume pm for 1-8, else leave ambiguous.
      if (hour >= 1 && hour <= 8) return `${hour}pm`;
      return null;
    }
  }

  return null;
};

const extractDatePhrase = (cleanedText) => {
  // Relative phrases
  const rel = cleanedText.match(/\b(today|tomorrow)\b/i);
  if (rel) return rel[0];

  // next <weekday>
  const nextDow = cleanedText.match(/\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  if (nextDow) return nextDow[0];

  // broader relative phrases
  const rel2 = cleanedText.match(/\b(next\s+week|next\s+month|this\s+week|this\s+month)\b/i);
  if (rel2) return rel2[0];

  return null;
};

export default (text) => {
  const cleaned = normalizeText(text);

  const department = extractDepartment(cleaned);
  const timePhrase = extractTimePhrase(cleaned);
  const datePhrase = extractDatePhrase(cleaned);

  return {
    department,
    time_phrase: timePhrase,
    date_phrase: datePhrase,
    cleaned_text: cleaned
  };
};
