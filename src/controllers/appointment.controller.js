import { extractText } from "../services/ocr.service.js";
import extractEntities from "../services/entityExtraction.service.js";
import normalize from "../services/normalization.service.js";
import guardrail from "../services/guardrail.service.js";
import { calculateConfidence } from "../utils/confidence.util.js";

const computeTextQuality = (cleanedText = "") => {
  // Heuristic: penalize obvious typos/garbage tokens while keeping clear text at 1.0.
  const known = new Set([
    "book",
    "appointment",
    "dentist",
    "doctor",
    "dr",
    "cardio",
    "cardiology",
    "eye",
    "today",
    "tomorrow",
    "next",
    "this",
    "week",
    "month",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
    "at",
    "am",
    "pm"
  ]);

  const tokens = String(cleanedText)
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const considered = tokens.filter((t) => /^[a-z]{3,}$/.test(t));
  if (considered.length === 0) return 0;

  const unknownCount = considered.filter((t) => !known.has(t)).length;
  const quality = 1 - unknownCount / considered.length;
  return Math.max(0, Math.min(1, Number(quality.toFixed(2))));
};

export const parseAppointment = async (req, res) => {
  try {
    let rawText = "";
    let isImage = false;

    // 1️⃣ Handle text input
    if (req.body.type === "text") {
      rawText = req.body.content;
    }
    // 2️⃣ Handle image input
    else if (req.file) {
      const ocrResult = await extractText(req.file.path);
      rawText = ocrResult.raw_text;
      isImage = true;

      // Case: image uploaded but OCR couldn't read any usable text
      if (!rawText || !rawText.trim()) {
        return res.json({
          status: "needs_clarification",
          message: "No valid text or image input provided"
        });
      }
    }
    // 3️⃣ Invalid input
    else {
      return res.status(400).json({
        status: "error",
        message: "No valid text or image input provided"
      });
    }

    if (typeof rawText !== "string" || !rawText.trim()) {
      return res.status(400).json({
        status: "error",
        message: "No valid text or image input provided"
      });
    }

    // 4️⃣ Entity extraction
    const entities = extractEntities(rawText);

    // 5️⃣ Normalization
    const normalized = normalize(entities, rawText);

    // 6️⃣ Guardrails (ambiguity check)
    const guardrailResult = guardrail(entities, normalized);
    if (guardrailResult) {
      return res.json(guardrailResult);
    }

    // 7️⃣ Confidence calculation
    const fieldConfidence = calculateConfidence([
      entities.department,
      normalized.date,
      normalized.time
    ]);

    // Confidence rules to satisfy edge cases:
    // - Text: purely field-presence based (1 / 0.66 / 0.33 / 0)
    // - Image: same, but if ALL fields present, apply a noise penalty based on obvious typos.
    let confidence = fieldConfidence;
    if (isImage && fieldConfidence === 1) {
      const quality = computeTextQuality(entities.cleaned_text || "");
      // Map quality -> [0.33..1.0]; noisy text stays < 1, clean text reaches 1.
      confidence = Number((0.33 + 0.67 * quality).toFixed(2));
    }

    // 8️⃣ Final response
    return res.json({
      appointment: {
        department: entities.department || null,
        date: normalized.date || null,
        time: normalized.time ?? null,
        tz: normalized.tz || "Asia/Kolkata"
      },
      confidence,
      status: "ok"
    });

  } catch (err) {
    return res.status(500).json({
      status: "error",
      message: err.message
    });
  }
};
