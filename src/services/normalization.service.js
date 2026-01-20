import * as chrono from "chrono-node";

const DEFAULT_TZ = "Asia/Kolkata";

const getTimeZone = () => process.env.TIMEZONE || DEFAULT_TZ;

const getZonedParts = (date, timeZone) => {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long"
  });

  const parts = formatter.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;

  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday: String(get("weekday") || "").toLowerCase()
  };
};

// Anchor at noon UTC to avoid DST / midnight edge issues.
const utcNoonFromYmd = ({ year, month, day }) => new Date(Date.UTC(year, month - 1, day, 12, 0, 0));

const addDaysUtc = (date, days) => new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

const weekdayIndexMonday0 = (weekdayLower) => {
  const map = {
    monday: 0,
    tuesday: 1,
    wednesday: 2,
    thursday: 3,
    friday: 4,
    saturday: 5,
    sunday: 6
  };
  return typeof map[weekdayLower] === "number" ? map[weekdayLower] : null;
};

const parseRelativeDatePhrase = (phrase, referenceDate, timeZone) => {
  if (typeof phrase !== "string" || !phrase.trim()) return null;
  const normalized = phrase.trim().toLowerCase();

  const refParts = getZonedParts(referenceDate, timeZone);
  const refUtc = utcNoonFromYmd(refParts);

  if (normalized === "today") {
    return getZonedParts(refUtc, timeZone);
  }

  if (normalized === "tomorrow") {
    return getZonedParts(addDaysUtc(refUtc, 1), timeZone);
  }

  const nextDow = normalized.match(/^next\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i);
  if (nextDow) {
    // Interpret “next Friday” as the Friday of the following week (Mon–Sun).
    const targetDow = String(nextDow[1]).toLowerCase();
    const targetIndex = weekdayIndexMonday0(targetDow);
    const currentIndex = weekdayIndexMonday0(refParts.weekday);
    if (targetIndex === null || currentIndex === null) return null;

    const startOfWeekUtc = addDaysUtc(refUtc, -currentIndex);
    const targetUtc = addDaysUtc(startOfWeekUtc, 7 + targetIndex);
    return getZonedParts(targetUtc, timeZone);
  }

  return null;
};

const parseTimePhraseTo24h = (phrase) => {
  if (typeof phrase !== "string") return null;
  const text = phrase.trim().toLowerCase();
  if (!text) return null;

  const m24 = text.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (m24) {
    return { hour: Number(m24[1]), minute: Number(m24[2]) };
  }

  const m12 = text.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/i);
  if (m12) {
    let hour = Number(m12[1]);
    const minute = m12[2] ? Number(m12[2]) : 0;
    const meridiem = String(m12[3]).toLowerCase();

    if (!Number.isFinite(hour) || hour < 1 || hour > 12) return null;
    if (!Number.isFinite(minute) || minute < 0 || minute > 59) return null;

    if (meridiem === "am") {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }

    return { hour, minute };
  }

  return null;
};

const toIsoDateInTz = (date, timeZone) => {
  const { year, month, day } = getZonedParts(date, timeZone);
  const pad2 = (n) => String(n).padStart(2, "0");
  return `${year}-${pad2(month)}-${pad2(day)}`;
};

const toHHmmInTz = (date, timeZone) => {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  return formatter.format(date);
};

const hasExplicitTime = (text = "") => {
  // 15:00, 3pm, 3 pm, 3:30pm
  return /\b([01]?\d|2[0-3]):[0-5]\d\b|\b\d{1,2}(:\d{2})?\s?(am|pm)\b/i.test(text);
};

export default (entities, rawText = "") => {
  const timeZone = getTimeZone();
  const cleanedText =
    (entities && typeof entities.cleaned_text === "string" && entities.cleaned_text) ||
    (typeof rawText === "string" ? rawText : "");

  const combined = `${entities?.date_phrase || ""} ${entities?.time_phrase || ""}`.trim();
  const candidateText = combined || cleanedText;

  if (!candidateText) return {};

  // Prefer deterministic handling for common relative phrases to match expected demo output.
  const relativeParts = parseRelativeDatePhrase(entities?.date_phrase, new Date(), timeZone);
  const parsedTime = parseTimePhraseTo24h(entities?.time_phrase);
  if (relativeParts) {
    const pad2 = (n) => String(n).padStart(2, "0");
    const date = `${relativeParts.year}-${pad2(relativeParts.month)}-${pad2(relativeParts.day)}`;

    return {
      date,
      time: parsedTime ? `${pad2(parsedTime.hour)}:${pad2(parsedTime.minute)}` : undefined,
      tz: timeZone
    };
  }

  const results = chrono.parse(candidateText, new Date(), { forwardDate: true });
  if (!results || results.length === 0) return {};

  const start = results[0].start;
  const parsedDate = typeof start?.date === "function" ? start.date() : chrono.parseDate(candidateText);
  if (!parsedDate) return {};

  const timePresent =
    Boolean(entities?.time_phrase) ||
    (typeof start?.isCertain === "function"
      ? start.isCertain("hour") || start.isCertain("minute")
      : hasExplicitTime(candidateText));

  return {
    date: toIsoDateInTz(parsedDate, timeZone),
    time: timePresent
      ? (parsedTime ? `${String(parsedTime.hour).padStart(2, "0")}:${String(parsedTime.minute).padStart(2, "0")}` : toHHmmInTz(parsedDate, timeZone))
      : undefined,
    tz: timeZone
  };
};
