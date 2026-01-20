export default (entities, normalized) => {
  const hasDepartment = Boolean(entities?.department);
  const hasDate = Boolean(normalized?.date);
  const hasTime = Boolean(normalized?.time);

  // Only block when we couldn't extract anything useful at all.
  if (!hasDepartment && !hasDate && !hasTime) {
    return {
      status: "needs_clarification",
      message: "Ambiguous date, time or department"
    };
  }
  return null;
};
