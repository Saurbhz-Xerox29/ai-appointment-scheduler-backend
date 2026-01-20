import { extractText } from "../services/ocr.service.js";
import extractEntities from "../services/entityExtraction.service.js";
import normalize from "../services/normalization.service.js";
import guardrail from "../services/guardrail.service.js";
import { calculateConfidence } from "../utils/confidence.util.js";

export const parseAppointment = async (req, res) => {
  try {
    let rawText = "";
    let isImage = false;
    const debug = String(req.query?.debug || "") === "1";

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

    // 6️⃣ Guardrails (missing/ambiguous check)
    const guardrailResult = guardrail(entities, normalized);
    if (guardrailResult) {
      return res.json({
        ...guardrailResult,
        ...(debug
          ? {
              debug: {
                isImage,
                rawText,
                entities,
                normalized
              }
            }
          : {})
      });
    }

    // 7️⃣ Confidence calculation
    const fieldConfidence = calculateConfidence([
      entities.department,
      normalized.date,
      normalized.time
    ]);

    // Confidence: when response is "ok" (all required fields present), it should be 1.
    // Missing fields are handled via guardrails and return needs_clarification.
    const confidence = fieldConfidence;

    // 8️⃣ Final response
    return res.json({
      appointment: {
        department: entities.department || null,
        date: normalized.date || null,
        time: normalized.time ?? null,
        tz: normalized.tz || "Asia/Kolkata"
      },
      confidence,
      status: "ok",
      ...(debug
        ? {
            debug: {
              isImage,
              rawText,
              entities,
              normalized
            }
          }
        : {})
    });

  } catch (err) {
    return res.status(500).json({
      status: "error",
      message: err.message
    });
  }
};
