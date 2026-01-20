export default (entities, normalized) => {
  const hasDepartment = typeof entities?.department === "string" && entities.department.trim().length > 0;
  const hasDate = typeof normalized?.date === "string" && normalized.date.trim().length > 0;
  const hasTime = typeof normalized?.time === "string" && normalized.time.trim().length > 0;

  // Assignment expectation (Part 5): if any required field is missing, ask for clarification.
  if (!hasDepartment || !hasDate || !hasTime) {
    return {
      status: "needs_clarification",
      message: "Ambiguous date, time or department"
    };
  }

  return null;
};
