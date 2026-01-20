import Tesseract, { createWorker } from "tesseract.js";

const scoreText = (text = "") => {
  const t = String(text || "").toLowerCase();
  let score = 0;
  if (t.includes("dent")) score += 2;
  if (t.includes("nxt") || t.includes("next")) score += 2;
  if (t.includes("fri") || t.includes("friday")) score += 2;
  if (t.includes("pm") || t.includes("am")) score += 2;
  if (/@\s*\d/.test(t)) score += 1;
  return score;
};

const normalizeOcrText = (text = "") => String(text || "").replace(/\u00a0/g, " ").trim();

const recognizeWithWorker = async (imagePath, params = {}) => {
  const worker = await createWorker("eng", 1, {
    // Use local traineddata if present in Backend/ (eng.traineddata)
    langPath: process.cwd()
  });

  try {
    await worker.setParameters({
      preserve_interword_spaces: "1",
      // Helps avoid spurious punctuation
      tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@: ",
      ...params
    });

    const result = await worker.recognize(imagePath);
    return {
      raw_text: normalizeOcrText(result?.data?.text),
      confidence: (result?.data?.confidence ?? 0) / 100
    };
  } finally {
    await worker.terminate();
  }
};

export const extractText = async (imagePath) => {
  // First try: worker-based OCR with tuned params.
  // If output looks incomplete (e.g., missing 'pm' and picking up background calendar numbers), retry with different PSM.
  try {
    const pass1 = await recognizeWithWorker(imagePath, {
      // 6 = single uniform block of text
      tessedit_pageseg_mode: "6"
    });

    const pass2 = await recognizeWithWorker(imagePath, {
      // 11 = sparse text
      tessedit_pageseg_mode: "11"
    });

    const best = scoreText(pass2.raw_text) > scoreText(pass1.raw_text) ? pass2 : pass1;
    return best;
  } catch {
    // Fallback: original recognize API
    const result = await Tesseract.recognize(imagePath, "eng");
    return {
      raw_text: normalizeOcrText(result?.data?.text),
      confidence: (result?.data?.confidence ?? 0) / 100
    };
  }
};
