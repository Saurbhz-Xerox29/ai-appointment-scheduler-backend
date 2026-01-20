import { normalizeText } from "../utils/textCleanup.util.js";

const extractDepartment = (cleanedText) => {
  const text = typeof cleanedText === "string" ? cleanedText : "";
  const noSpaces = text.replace(/\s+/g, "");

  // Keep this minimal and robust to OCR typos.
  if (/(\bdentist\b|\bdentst\b|\bdent\s*ist\b)/i.test(text)) return "dentist";
  // Extra OCR-tolerant checks (e.g., "dentsit", "dent1st", "dent5t")
  if (/dent[il1]st|dentst|dentsit|dentist|dent[is5]t/i.test(noSpaces)) return "dentist";

  if (/(\bdoctor\b|\bdr\b)/i.test(text)) return "doctor";
  if (/(\bcardio\b|\bcardiology\b|\bcardiologist\b)/i.test(text)) return "cardio";
  if (/(\beye\b|\bophthalmology\b|\boptometrist\b|\bvision\b)/i.test(text)) return "eye";
  return null;
};

const extractTimePhrase = (cleanedText) => {
  const text = typeof cleanedText === "string" ? cleanedText : "";
  // OCR often inserts spaces between letters: "p m", "a m"
  const compact = text
    .replace(/\b([ap])\s*m\b/gi, "$1m")
    .replace(/\b(\d{1,2})\s*([ap])\s*m\b/gi, "$1$2m")
    .replace(/\s+/g, " ")
    .trim();

  const compactNoSpaces = compact.replace(/\s+/g, "");

  // 24h time like 15:00
  const time24h = compact.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
  if (time24h) return time24h[0];

  // 12h time like 3pm or 3:30pm
  const time12h = compact.match(/\b\d{1,2}(:\d{2})?\s?(am|pm)\b/i);
  if (time12h) return time12h[0].replace(/\s+/g, "");

  // No-space time like 3pm, 330pm, 3:30pm
  const timeNoSpace = compactNoSpaces.match(/\b\d{1,2}(:\d{2})?(am|pm)\b/i);
  if (timeNoSpace) return timeNoSpace[0];

  // OCR sometimes drops the trailing 'm' and leaves "3 p" / "3 a"
  const looseMeridiem = compact.match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\b/i);
  if (looseMeridiem) {
    const hour = Number(looseMeridiem[1]);
    if (Number.isFinite(hour) && hour >= 1 && hour <= 12) {
      const minutes = looseMeridiem[2] ? `:${looseMeridiem[2]}` : "";
      const mer = String(looseMeridiem[3]).toLowerCase() === "a" ? "am" : "pm";
      return `${hour}${minutes}${mer}`;
    }
  }

  // Heuristic for OCR like "@ 3" or "at 3" (assume pm for typical appointments)
  const atHour = compact.match(/(?:\bat\b|@)\s*(\d{1,2})\b/);
  if (atHour) {
    const hour = Number(atHour[1]);
    if (Number.isFinite(hour) && hour >= 1 && hour <= 12) {
      // Most appointments are daytime; assume pm for 1-8, else leave ambiguous.
      if (hour >= 1 && hour <= 8) return `${hour}pm`;
      return null;
    }
  }

  // Fallback: if there is a lone hour (1-12) and we also have a "next <weekday>" signal,
  // interpret it as a daytime appointment time.
  const hasNextWeekday = /\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(compact);
  if (hasNextWeekday) {
    const hours = compact.match(/\b(\d{1,2})\b/g);
    if (hours && hours.length > 0) {
      const lastHour = Number(hours[hours.length - 1]);
      if (Number.isFinite(lastHour) && lastHour >= 1 && lastHour <= 8) {
        return `${lastHour}pm`;
      }
    }
  }

  return null;
};

const extractDatePhrase = (cleanedText) => {
  const text = typeof cleanedText === "string" ? cleanedText : "";
  const noSpaces = text.replace(/\s+/g, "");

  // Relative phrases
  const rel = text.match(/\b(today|tomorrow)\b/i);
  if (rel) return rel[0];

  // next <weekday>
  const nextDow = text.match(/\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  if (nextDow) return nextDow[0];

  // no-space OCR: nextfriday
  const nextDowNoSpace = noSpaces.match(/\bnext(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  if (nextDowNoSpace) return `next ${nextDowNoSpace[1]}`;

  // broader relative phrases
  const rel2 = text.match(/\b(next\s+week|next\s+month|this\s+week|this\s+month)\b/i);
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
