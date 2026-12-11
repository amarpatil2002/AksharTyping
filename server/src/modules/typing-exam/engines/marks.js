function round(value, places = 2) {
  const rounded =
    Math.round((value + Number.EPSILON) * 10 ** places) / 10 ** places;
  return Number.isFinite(rounded) ? rounded : 0;
}

function unavailable(
  reason = "Official marks calculation formula is not verified.",
) {
  return {
    marksObtained: null,
    maximumMarks: null,
    percentage: null,
    officialCalculationAvailable: false,
    officialCalculationReason: reason,
  };
}

function calculatePolicyMarks(policy, calculateFormula) {
  if (policy?.formula?.officialEnabled !== true) return unavailable();

  const maximumMarks = Number(policy?.marks?.maximum);
  if (
    policy?.marks?.enabled !== true ||
    !Number.isFinite(maximumMarks) ||
    maximumMarks <= 0
  ) {
    return unavailable("Official marks policy has no valid maximum marks.");
  }

  if (typeof calculateFormula !== "function") {
    return unavailable("Official marks calculation formula is not configured.");
  }

  let calculatedMarks;
  try {
    calculatedMarks = calculateFormula();
  } catch {
    return unavailable("Official marks calculation formula failed.");
  }

  if (!Number.isFinite(Number(calculatedMarks))) {
    return unavailable(
      "Official marks calculation formula returned an invalid result.",
    );
  }

  const marksObtained = round(
    Math.min(maximumMarks, Math.max(0, Number(calculatedMarks))),
  );
  return {
    marksObtained,
    maximumMarks,
    percentage: round(
      Math.min(100, Math.max(0, (marksObtained / maximumMarks) * 100)),
    ),
    officialCalculationAvailable: true,
    officialCalculationReason: null,
  };
}

export { calculatePolicyMarks };
