import Tesseract from "tesseract.js";

export const extractText = async (imagePath) => {
  const result = await Tesseract.recognize(imagePath, "eng");
  return {
    raw_text: result.data.text.trim(),
    confidence: result.data.confidence / 100
  };
};
