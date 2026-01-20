import * as chrono from "chrono-node";

const hasExplicitTime = (text = "") => {
  // 15:00, 3pm, 3 pm, 3:30pm
  return /\b([01]?\d|2[0-3]):[0-5]\d\b|\b\d{1,2}(:\d{2})?\s?(am|pm)\b/i.test(text);
};

export default (entities, rawText = "") => {
  const cleanedText =
    (entities && typeof entities.cleaned_text === "string" && entities.cleaned_text) ||
    (typeof rawText === "string" ? rawText : "");

  const combined = `${entities?.date_phrase || ""} ${entities?.time_phrase || ""}`.trim();
  const candidateText = combined || cleanedText;

  if (!candidateText) return {};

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
    date: parsedDate.toISOString().split("T")[0],
    time: timePresent ? parsedDate.toTimeString().slice(0, 5) : undefined,
    tz: process.env.TIMEZONE || "Asia/Kolkata"
  };
};
