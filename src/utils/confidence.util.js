
/**
 * Calculate confidence score based on presence of required fields
 * @param {Array<any>} fields - list of extracted/normalized fields
 * @returns {number} confidence score between 0 and 1
 */
export const calculateConfidence = (fields = []) => {
  if (!Array.isArray(fields) || fields.length === 0) {
    return 0;
  }

  const totalFields = fields.length;
  const presentFields = fields.filter(
    (field) => field !== null && field !== undefined && field !== ""
  ).length;

  const confidence = presentFields / totalFields;

  // round to 2 decimal places
  return Number(confidence.toFixed(2));
};
